"""Condense Custom Transformation Framework (CTF) drop-in adapter.

Deploy this file (alongside `chargeproof_engine/`) inside Condense's built-in IDE
or via Git integration. Exposes `init()`, `transform(record)`, and `cleanup()`,
plus an optional `CONDENSE_OUTPUT_WEBHOOK` forwarder so processed decisions push
directly to the ChargeProof Live Mission Control dashboard.
"""

from __future__ import annotations

import json
import logging
import os
import sys
import urllib.request
from typing import Any

from .engine import ChargeProofEngine

logging.basicConfig(
    stream=sys.stdout,
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("chargeproof-condense-transform")

_ENGINE: ChargeProofEngine | None = None
_WEBHOOK_URL: str | None = None
_WEBHOOK_TOKEN: str | None = None


def init() -> None:
    """Called once when Condense starts the custom transform container."""
    global _ENGINE, _WEBHOOK_URL, _WEBHOOK_TOKEN
    _ENGINE = ChargeProofEngine()
    _WEBHOOK_URL = os.getenv("CHARGEPROOF_WEBHOOK_URL", "").strip() or None
    _WEBHOOK_TOKEN = os.getenv("CHARGEPROOF_WEBHOOK_TOKEN", "").strip() or None
    logger.info("ChargeProof Condense Custom Transform initialized (webhook=%s)", bool(_WEBHOOK_URL))


def _get_engine() -> ChargeProofEngine:
    global _ENGINE
    if _ENGINE is None:
        init()
    assert _ENGINE is not None
    return _ENGINE


def _forward_webhook(payload: dict[str, Any]) -> None:
    if not _WEBHOOK_URL:
        return
    try:
        body = json.dumps(payload).encode("utf-8")
        headers = {"Content-Type": "application/json"}
        if _WEBHOOK_TOKEN:
            headers["Authorization"] = f"Bearer {_WEBHOOK_TOKEN}"
        req = urllib.request.Request(_WEBHOOK_URL, data=body, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=2.0):
            pass
    except Exception as exc:
        logger.warning("Optional webhook push failed (pipeline continues): %s", exc)


def transform(record: dict[str, Any]) -> dict[str, Any] | list[dict[str, Any]] | None:
    """Condense per-message entry point.

    Accepts a Kafka record envelope `{"key": ..., "value": {...}, "timestamp": ...}`
    or a raw payload dict directly. Drops duplicates/invalid events (returns None)
    and emits structured readiness/decision/alert records downstream.
    """
    engine = _get_engine()
    if "value" in record and isinstance(record["value"], (dict, str)):
        raw_val = record["value"]
        payload = json.loads(raw_val) if isinstance(raw_val, str) else dict(raw_val)
        msg_key = record.get("key")
        if "ingest_ts" not in payload and record.get("timestamp") is not None:
            payload["ingest_ts"] = record["timestamp"]
    else:
        payload = dict(record)
        msg_key = payload.get("connector_id") or payload.get("vehicle_id") or payload.get("station_id")

    result = engine.process_event(payload)
    if result.get("status") != "processed":
        return None

    outputs: list[dict[str, Any]] = []
    for readiness in result["connector_readiness"]:
        outputs.append(
            {
                "key": readiness["connector_id"],
                "value": {"output_type": "CONNECTOR_READINESS", **readiness},
            }
        )
    for decision in result["vehicle_decisions"]:
        outputs.append(
            {
                "key": decision["vehicle_id"],
                "value": {"output_type": "VEHICLE_DECISION", **decision},
            }
        )
    for alert in result["alerts"]:
        outputs.append(
            {
                "key": alert["entity_id"],
                "value": {"output_type": "OPERATIONAL_ALERT", **alert},
            }
        )
    for prox in result.get("proximity_events", []):
        outputs.append(
            {
                "key": prox["vehicle_id"],
                "value": {"output_type": "PROXIMITY_ALERT", **prox},
            }
        )
    if result.get("event_type") == "CORRIDOR_TRAFFIC":
        outputs.append(
            {
                "key": result["corridor_conditions"].get("corridor", "corridor"),
                "value": {"output_type": "CORRIDOR_CONDITIONS", **result["corridor_conditions"]},
            }
        )

    if not outputs:
        # Preserve catalog/telemetry heartbeat audit trace
        return {
            "key": msg_key,
            "value": {
                "output_type": "EVENT_ACK",
                "event_id": result["event_id"],
                "event_type": result["event_type"],
                "processing_ms": result["processing_ms"],
            },
        }

    if _WEBHOOK_URL:
        _forward_webhook({"events": [o["value"] for o in outputs], "metrics": engine.metrics})

    return outputs[0] if len(outputs) == 1 else outputs


def cleanup() -> None:
    """Called when Condense shuts down or redeploys the custom transform."""
    logger.info("ChargeProof Condense Custom Transform shutting down.")
