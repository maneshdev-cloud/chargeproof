"""Simulated 200-trip evaluation comparing Legacy App Status vs. ChargeProof.

All metrics produced here are explicitly simulated benchmark results against
synthetic ground-truth fault profiles (healthy, ghost stale heartbeat, handshake
abort / 0-kW BMS fault, power derating, confirmed fault, and recovery).
"""

from __future__ import annotations

import random
import time
from datetime import datetime, timezone
from typing import Any

from .engine import ChargeProofEngine
from .schemas import ConnectorState


def _iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def run_simulated_benchmark(num_trips: int = 200, seed: int = 42) -> dict[str, Any]:
    """Run deterministic Monte Carlo evaluation over N simulated charging trips."""
    rng = random.Random(seed)
    engine = ChargeProofEngine()
    base_ts = 1_795_860_000.0

    # Setup 6 stations x 3 connectors = 18 connectors
    stations = [
        ("ST-A", "Hub Alpha", 12.910, 77.620),
        ("ST-B", "Hub Beta", 12.930, 77.625),
        ("ST-C", "Hub Gamma", 12.950, 77.638),
        ("ST-D", "Hub Delta", 12.922, 77.652),
        ("ST-E", "Hub Echo", 12.968, 77.615),
        ("ST-F", "Hub Foxtrot", 12.900, 77.645),
    ]
    all_connectors: list[tuple[str, str, float]] = []
    for st_id, name, lat, lon in stations:
        conns = []
        for idx in range(1, 4):
            cid = f"{st_id}-C{idx}"
            rated = 60.0 if idx <= 2 else 30.0
            conns.append({"connector_id": cid, "connector_type": "CCS2", "rated_kw": rated})
            all_connectors.append((st_id, cid, rated))
        engine.process_event(
            {
                "event_id": f"CAT-{st_id}",
                "event_type": "STATION_CATALOG",
                "station_id": st_id,
                "name": name,
                "lat": lat,
                "lon": lon,
                "geofence_radius_m": 250.0,
                "connectors": conns,
                "event_ts": _iso(base_ts),
                "ingest_ts": _iso(base_ts),
            }
        )

    baseline_stranded = 0
    chargeproof_stranded = 0
    failed_start_truth_total = 0
    failed_start_detected = 0
    healthy_total = 0
    healthy_false_alarms = 0
    recovery_injected = 0
    recovery_detected = 0
    correct_state_preds = 0
    total_state_checks = 0
    decision_latencies_ms: list[float] = []

    # Assign initial realistic regimes per connector (persistent until transition)
    regimes: dict[str, str] = {}
    for _, cid, _ in all_connectors:
        r = rng.random()
        if r < 0.60:
            regimes[cid] = "HEALTHY"
        elif r < 0.76:
            regimes[cid] = "ZERO_POWER"
        elif r < 0.88:
            regimes[cid] = "DERATED"
        else:
            regimes[cid] = "STALE"

    for trip_idx in range(num_trips):
        t = base_ts + (trip_idx + 1) * 45.0
        # Realistic state transitions across ~15% of connectors per step
        for _, cid, _ in all_connectors:
            if rng.random() < 0.15:
                cur = regimes[cid]
                if cur == "HEALTHY":
                    regimes[cid] = rng.choice(["ZERO_POWER", "DERATED", "STALE"])
                elif cur in {"ZERO_POWER", "DERATED"}:
                    regimes[cid] = "HEALTHY"  # repaired / recovered
                else:
                    regimes[cid] = rng.choice(["HEALTHY", "STALE"])

        ground_truth_usable: dict[str, tuple[bool, float, ConnectorState]] = {}

        for st_id, cid, rated in all_connectors:
            regime = regimes[cid]
            if regime == "HEALTHY":
                # Healthy verified connector
                ground_truth_usable[cid] = (True, rated * 0.93, ConnectorState.VERIFIED_AVAILABLE)
                engine.process_event(
                    {
                        "event_id": f"HB-{trip_idx}-{cid}",
                        "event_type": "HEARTBEAT",
                        "station_id": st_id,
                        "connector_id": cid,
                        "event_ts": _iso(t - 5),
                        "ingest_ts": _iso(t - 4),
                    }
                )
                engine.process_event(
                    {
                        "event_id": f"ST-{trip_idx}-{cid}",
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st_id,
                        "connector_id": cid,
                        "status": "AVAILABLE",
                        "clear_fault": True,
                        "event_ts": _iso(t - 4),
                        "ingest_ts": _iso(t - 3),
                    }
                )
                engine.process_event(
                    {
                        "event_id": f"BMS-{trip_idx}-{cid}",
                        "event_type": "VEHICLE_BMS_SESSION",
                        "vehicle_id": f"EV-PROBE-{trip_idx}",
                        "station_id": st_id,
                        "connector_id": cid,
                        "session_id": f"S-{trip_idx}-{cid}",
                        "bms_requested_kw": rated,
                        "bms_received_kw": round(rated * 0.93, 1),
                        "session_outcome": "NORMAL",
                        "event_ts": _iso(t - 2),
                        "ingest_ts": _iso(t - 1),
                    }
                )
            elif regime == "ZERO_POWER":
                # Ghost dead unit: app says AVAILABLE, but BMS observed 0-kW / handshake failure
                ground_truth_usable[cid] = (False, 0.0, ConnectorState.AT_RISK)
                engine.process_event(
                    {
                        "event_id": f"ST-{trip_idx}-{cid}",
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st_id,
                        "connector_id": cid,
                        "status": "AVAILABLE",
                        "event_ts": _iso(t - 3),
                        "ingest_ts": _iso(t - 2),
                    }
                )
                engine.process_event(
                    {
                        "event_id": f"BMS-{trip_idx}-{cid}",
                        "event_type": "VEHICLE_BMS_SESSION",
                        "vehicle_id": f"EV-VICTIM-{trip_idx}",
                        "station_id": st_id,
                        "connector_id": cid,
                        "session_id": f"SF-{trip_idx}-{cid}",
                        "bms_requested_kw": rated,
                        "bms_received_kw": 0.0,
                        "session_outcome": "ZERO_POWER",
                        "event_ts": _iso(t - 2),
                        "ingest_ts": _iso(t - 1),
                    }
                )
            elif regime == "DERATED":
                # Power derated unit: app says AVAILABLE, delivers only 25% power
                ground_truth_usable[cid] = (True, rated * 0.25, ConnectorState.POWER_LIMITED)
                engine.process_event(
                    {
                        "event_id": f"HB-{trip_idx}-{cid}",
                        "event_type": "HEARTBEAT",
                        "station_id": st_id,
                        "connector_id": cid,
                        "event_ts": _iso(t - 5),
                        "ingest_ts": _iso(t - 4),
                    }
                )
                engine.process_event(
                    {
                        "event_id": f"ST-{trip_idx}-{cid}",
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st_id,
                        "connector_id": cid,
                        "status": "AVAILABLE",
                        "event_ts": _iso(t - 4),
                        "ingest_ts": _iso(t - 3),
                    }
                )
                engine.process_event(
                    {
                        "event_id": f"BMS-{trip_idx}-{cid}",
                        "event_type": "VEHICLE_BMS_SESSION",
                        "vehicle_id": f"EV-DRT-{trip_idx}",
                        "station_id": st_id,
                        "connector_id": cid,
                        "session_id": f"SD-{trip_idx}-{cid}",
                        "bms_requested_kw": rated,
                        "bms_received_kw": round(rated * 0.25, 1),
                        "session_outcome": "DERATED",
                        "event_ts": _iso(t - 2),
                        "ingest_ts": _iso(t - 1),
                    }
                )
            else:
                # Stale heartbeat ghost (app says AVAILABLE, heartbeat 300s old)
                ground_truth_usable[cid] = (False, 0.0, ConnectorState.UNVERIFIED)
                engine.process_event(
                    {
                        "event_id": f"HB-{trip_idx}-{cid}",
                        "event_type": "HEARTBEAT",
                        "station_id": st_id,
                        "connector_id": cid,
                        "event_ts": _iso(t - 280),
                        "ingest_ts": _iso(t - 279),
                    }
                )
                engine.process_event(
                    {
                        "event_id": f"ST-{trip_idx}-{cid}",
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st_id,
                        "connector_id": cid,
                        "status": "AVAILABLE",
                        "event_ts": _iso(t - 3),
                        "ingest_ts": _iso(t - 2),
                    }
                )

            # Check classification metrics
            pred_state = engine.connectors[cid].truth_state
            gt_usable, _, expected_state = ground_truth_usable[cid]
            total_state_checks += 1
            if pred_state == expected_state:
                correct_state_preds += 1
            if expected_state == ConnectorState.AT_RISK:
                failed_start_truth_total += 1
                if pred_state in {ConnectorState.AT_RISK, ConnectorState.UNAVAILABLE}:
                    failed_start_detected += 1
            if expected_state == ConnectorState.VERIFIED_AVAILABLE:
                healthy_total += 1
                if pred_state in {ConnectorState.AT_RISK, ConnectorState.UNAVAILABLE}:
                    healthy_false_alarms += 1

        # Test explicit recovery every 10th trip
        if trip_idx % 10 == 5:
            recovery_injected += 1
            engine.process_event(
                {
                    "event_id": f"REC-HB-{trip_idx}",
                    "event_type": "HEARTBEAT",
                    "station_id": "ST-A",
                    "connector_id": "ST-A-C1",
                    "event_ts": _iso(t),
                    "ingest_ts": _iso(t),
                }
            )
            engine.process_event(
                {
                    "event_id": f"REC-ST-{trip_idx}",
                    "event_type": "STATUS_NOTIFICATION",
                    "station_id": "ST-A",
                    "connector_id": "ST-A-C1",
                    "status": "AVAILABLE",
                    "clear_fault": True,
                    "event_ts": _iso(t),
                    "ingest_ts": _iso(t),
                }
            )
            engine.process_event(
                {
                    "event_id": f"REC-BMS-{trip_idx}",
                    "event_type": "VEHICLE_BMS_SESSION",
                    "vehicle_id": f"EV-REC-{trip_idx}",
                    "station_id": "ST-A",
                    "connector_id": "ST-A-C1",
                    "session_id": f"SR-{trip_idx}",
                    "bms_requested_kw": 60.0,
                    "bms_received_kw": 56.0,
                    "session_outcome": "NORMAL",
                    "event_ts": _iso(t),
                    "ingest_ts": _iso(t),
                }
            )
            ground_truth_usable["ST-A-C1"] = (True, 56.0, ConnectorState.VERIFIED_AVAILABLE)
            if engine.connectors["ST-A-C1"].truth_state == ConnectorState.VERIFIED_AVAILABLE:
                recovery_detected += 1

        # Simulate vehicle arrival request with realistic DC fast-charge time window
        planned_st, planned_cid, _ = rng.choice(all_connectors)
        req_soc = rng.uniform(18.0, 32.0)
        target_soc = rng.uniform(55.0, 68.0)
        cap_kwh = 50.0
        req_kwh = cap_kwh * (target_soc - req_soc) / 100.0
        budget_min = rng.uniform(48.0, 62.0)

        t0 = time.perf_counter()
        out = engine.process_event(
            {
                "event_id": f"TRIP-{trip_idx}",
                "event_type": "VEHICLE_TELEMETRY",
                "vehicle_id": f"EV-SIM-{trip_idx:03d}",
                "lat": rng.uniform(12.905, 12.965),
                "lon": rng.uniform(77.615, 77.650),
                "speed_kph": 38.0,
                "soc": req_soc,
                "battery_capacity_kwh": cap_kwh,
                "target_soc": target_soc,
                "vehicle_max_kw": 60.0,
                "planned_station_id": planned_st,
                "planned_connector_id": planned_cid,
                "departure_budget_min": budget_min,
                "event_ts": _iso(t),
                "ingest_ts": _iso(t),
            }
        )
        decision_latencies_ms.append((time.perf_counter() - t0) * 1000.0)
        decision = out["vehicle_decisions"][0]

        base_cid = decision["baseline_connector_id"]
        cp_cid = decision["recommended_connector_id"]

        base_usable, base_kw, _ = ground_truth_usable[base_cid]
        base_eta = engine._estimate_eta_min(engine.vehicles[f"EV-SIM-{trip_idx:03d}"], base_cid.rsplit("-", 1)[0])
        base_deliv = base_kw * max(0.0, budget_min - base_eta) / 60.0
        if not base_usable or base_deliv < req_kwh * 0.85:
            baseline_stranded += 1

        cp_usable, cp_kw, _ = ground_truth_usable[cp_cid]
        cp_eta = engine._estimate_eta_min(engine.vehicles[f"EV-SIM-{trip_idx:03d}"], cp_cid.rsplit("-", 1)[0])
        cp_deliv = cp_kw * max(0.0, budget_min - cp_eta) / 60.0
        if not cp_usable or cp_deliv < req_kwh * 0.85:
            chargeproof_stranded += 1

    base_rate = (baseline_stranded / num_trips) * 100.0
    cp_rate = (chargeproof_stranded / num_trips) * 100.0
    recall = (failed_start_detected / max(1, failed_start_truth_total)) * 100.0
    fa_rate = (healthy_false_alarms / max(1, healthy_total)) * 100.0
    acc = (correct_state_preds / max(1, total_state_checks)) * 100.0
    rec_rate = (recovery_detected / max(1, recovery_injected)) * 100.0
    avg_lat = sum(decision_latencies_ms) / max(1, len(decision_latencies_ms))
    raw_evts = engine.metrics["raw_events_received"]
    dec_evts = engine.metrics["decisions_emitted"] + engine.metrics["alerts_emitted"]
    noise_red = max(0.0, (1.0 - dec_evts / max(1, raw_evts)) * 100.0)

    return {
        "disclaimer": "Simulated evaluation results using synthetic OCPP + BMS fault injection; not real-world field validation.",
        "num_trips": num_trips,
        "baseline_stranded_arrivals": baseline_stranded,
        "chargeproof_stranded_arrivals": chargeproof_stranded,
        "baseline_stranded_rate_pct": round(base_rate, 1),
        "chargeproof_stranded_rate_pct": round(cp_rate, 1),
        "stranded_reduction_pct": round(max(0.0, base_rate - cp_rate), 1),
        "failed_start_detection_recall_pct": round(recall, 1),
        "healthy_false_alarm_rate_pct": round(fa_rate, 1),
        "readiness_classification_accuracy_pct": round(acc, 1),
        "recovery_detection_rate_pct": round(rec_rate, 1),
        "mean_decision_latency_ms": round(avg_lat, 3),
        "raw_events_processed": raw_evts,
        "noise_reduction_pct": round(noise_red, 1),
    }
