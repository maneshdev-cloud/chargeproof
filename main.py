"""Root container & Condense Application entrypoint for ChargeProof.

Supports two execution modes seamlessly:
1. HTTP / Webhook / FastAPI Application mode (default): initializes the
   Condense Custom Transform (`init()`), exposes `/health` and `/transform`
   endpoints alongside all `backend.main:app` REST + WebSocket routes.
2. Kafka worker loop mode: if `CONDENSE_RUN_MODE=kafka` (or Kafka topic +
   broker env vars are supplied alongside a Kafka client library), runs a
   continuous consumer -> `transform(record)` -> producer loop and calls
   `cleanup()` on shutdown.
"""

from __future__ import annotations

import json
import logging
import os
import signal
from typing import Any

from fastapi import Body
import uvicorn

from backend.main import app as bridge_app
from chargeproof_engine.condense_transform import cleanup, init, transform

logger = logging.getLogger("chargeproof-entrypoint")
_RUNNING = True


def _handle_sig(_signum: int, _frame: Any) -> None:
    global _RUNNING
    _RUNNING = False


def _kafka_loop_if_configured() -> bool:
    """Optionally run a Kafka consumer/producer loop if Condense injects Kafka env vars."""
    brokers = (
        os.getenv("KAFKA_BOOTSTRAP_SERVERS")
        or os.getenv("BOOTSTRAP_SERVERS")
        or os.getenv("KAFKA_BROKERS")
        or ""
    ).strip()
    in_topic = (os.getenv("INPUT_TOPIC") or os.getenv("KAFKA_INPUT_TOPIC") or "").strip()
    out_topic = (os.getenv("OUTPUT_TOPIC") or os.getenv("KAFKA_OUTPUT_TOPIC") or "").strip()
    mode = os.getenv("CONDENSE_RUN_MODE", "").strip().lower()

    if mode != "kafka" and not (brokers and in_topic and out_topic):
        return False

    try:
        from confluent_kafka import Consumer, Producer  # type: ignore
    except Exception:
        logger.warning("Kafka env detected but confluent_kafka not installed; starting HTTP app server.")
        return False

    group_id = os.getenv("CONSUMER_GROUP_ID") or os.getenv("KAFKA_GROUP_ID") or "chargeproof-transform"
    consumer = Consumer(
        {
            "bootstrap.servers": brokers,
            "group.id": group_id,
            "auto.offset.reset": "latest",
        }
    )
    producer = Producer({"bootstrap.servers": brokers})
    consumer.subscribe([in_topic])
    init()
    logger.info("Condense Kafka transform loop active (%s -> %s)", in_topic, out_topic)

    signal.signal(signal.SIGTERM, _handle_sig)
    signal.signal(signal.SIGINT, _handle_sig)

    try:
        while _RUNNING:
            msg = consumer.poll(0.5)
            if msg is None or msg.error():
                continue
            raw_key = msg.key().decode("utf-8") if msg.key() else None
            raw_val = msg.value().decode("utf-8") if msg.value() else "{}"
            out = transform({"key": raw_key, "value": json.loads(raw_val)})
            if not out:
                continue
            items = out if isinstance(out, list) else [out]
            for item in items:
                k = str(item.get("key") or "").encode("utf-8")
                v = json.dumps(item.get("value", item)).encode("utf-8")
                producer.produce(out_topic, key=k, value=v)
            producer.flush(1.0)
    finally:
        consumer.close()
        cleanup()
    return True


@bridge_app.get("/health")
def container_health() -> dict[str, Any]:
    return {"status": "ok", "service": "chargeproof-condense-app"}


@bridge_app.post("/transform")
def http_transform(payload: dict[str, Any] | list[dict[str, Any]] = Body(...)) -> dict[str, Any]:
    """HTTP invocation wrapper around Condense `init()` / `transform(record)`."""
    records = payload if isinstance(payload, list) else [payload]
    results: list[Any] = []
    for rec in records:
        res = transform(rec)
        if res is not None:
            if isinstance(res, list):
                results.extend(res)
            else:
                results.append(res)
    return {"count": len(results), "outputs": results}


# Initialize CTF engine cleanly on module import for ASGI/HTTP deployments
init()
app = bridge_app


def main() -> None:
    if _kafka_loop_if_configured():
        return
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "8008"))
    uvicorn.run(app, host=host, port=port, log_level=os.getenv("LOG_LEVEL", "info").lower())


if __name__ == "__main__":
    main()
