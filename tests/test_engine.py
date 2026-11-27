"""Unit & scenario tests for ChargeProof 4-source streaming engine and corridor trip planner."""

from __future__ import annotations

from datetime import datetime, timezone

from chargeproof_engine import ChargeProofEngine, ConnectorState, DecisionType
from chargeproof_engine.condense_transform import init, transform
from chargeproof_engine.engine import compute_charge_quote
from chargeproof_engine.evaluation import run_simulated_benchmark
from simulator.sim import TelemetrySimulator


def _iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def test_shift_left_deduplication_and_out_of_order() -> None:
    engine = ChargeProofEngine()
    now = 1_795_860_000.0
    engine.process_event(
        {
            "event_id": "CAT-1",
            "event_type": "STATION_CATALOG",
            "station_id": "ST-1",
            "name": "Hub 1",
            "lat": 12.92,
            "lon": 77.62,
            "connectors": [{"connector_id": "ST-1-C1", "rated_kw": 60.0}],
            "event_ts": _iso(now - 60),
        }
    )
    evt = {
        "event_id": "DUP-EVT-1",
        "event_type": "STATUS_NOTIFICATION",
        "station_id": "ST-1",
        "connector_id": "ST-1-C1",
        "status": "AVAILABLE",
        "event_ts": _iso(now),
    }
    first = engine.process_event(evt)
    second = engine.process_event(evt)
    assert first["status"] == "processed"
    assert second["status"] == "dropped"
    assert second["reason"] == "DUPLICATE_EVENT"
    assert engine.metrics["duplicates_dropped"] == 1

    old_fault = {
        "event_id": "OOO-EVT-1",
        "event_type": "STATUS_NOTIFICATION",
        "station_id": "ST-1",
        "connector_id": "ST-1-C1",
        "status": "FAULTED",
        "event_ts": _iso(now - 100),
    }
    engine.process_event(old_fault)
    assert engine.connectors["ST-1-C1"].reported_status == "AVAILABLE"
    assert engine.metrics["out_of_order_events"] == 1


def test_ev017_hero_reroute_and_midtrip_fault_flip() -> None:
    sim = TelemetrySimulator(seed=2026, corridor_id="bengaluru-metro")
    engine = ChargeProofEngine()
    now = 1_795_860_000.0

    for ev in sim.build_bootstrap_events(now_ts=now):
        engine.process_event(ev)

    for ev in sim.build_scenario("ev017_hero", now_ts=now + 10):
        engine.process_event(ev)

    assert engine.connectors["ST-01-C1"].truth_state == ConnectorState.AT_RISK
    ev017_dec = engine.latest_decisions["EV-017"]
    assert ev017_dec["decision"] == DecisionType.REROUTE.value
    assert ev017_dec["baseline_station_id"] == "ST-01"
    assert ev017_dec["baseline_would_fail"] is True
    assert ev017_dec["recommended_station_id"] != "ST-01"

    for ev in sim.build_scenario("inject_fault_st_b", now_ts=now + 20):
        engine.process_event(ev)

    assert engine.connectors["ST-02-C1"].truth_state == ConnectorState.AT_RISK
    new_dec = engine.latest_decisions["EV-017"]
    assert new_dec["decision"] == DecisionType.REROUTE.value
    assert new_dec["recommended_station_id"] not in {"ST-01", "ST-02"}


def test_four_source_gateway_outage_and_driver_report() -> None:
    sim = TelemetrySimulator(seed=11, corridor_id="pune-jalgaon")
    engine = ChargeProofEngine()
    now = 1_795_860_000.0

    for ev in sim.build_bootstrap_events(now_ts=now):
        engine.process_event(ev)

    assert engine.connectors["ST-02-C1"].verification_signals["verified_count"] == 4
    for ev in sim.build_scenario("gateway_outage", now_ts=now + 10):
        engine.process_event(ev)

    assert engine.connectors["ST-02-C1"].truth_state == ConnectorState.AT_RISK
    assert engine.connectors["ST-02-C1"].verification_signals["gateway_ok"] is False
    assert engine.connectors["ST-02-C1"].verification_signals["driver_ok"] is False

    for ev in sim.build_scenario("recovery", now_ts=now + 20):
        engine.process_event(ev)
    assert engine.connectors["ST-02-C1"].truth_state == ConnectorState.VERIFIED_AVAILABLE
    assert engine.connectors["ST-02-C1"].verification_signals["verified_count"] == 4


def test_pune_to_jalgaon_trip_planner_and_fare_percentage_quote() -> None:
    sim = TelemetrySimulator(seed=5, corridor_id="pune-jalgaon")
    engine = ChargeProofEngine()
    now = 1_795_860_000.0
    for ev in sim.build_bootstrap_events(now_ts=now):
        engine.process_event(ev)

    plan = engine.plan_corridor_trip(
        origin_name="Pune",
        dest_name="Jalgaon",
        total_distance_km=405.0,
        start_soc=22.0,
        battery_kwh=50.0,
        vehicle_max_kw=60.0,
    )
    assert plan["pit_stops_count"] >= 2
    assert plan["total_fare_inr"] > 0
    assert plan["co2_saved_kg"] > 30.0

    st = engine.stations["ST-02"]
    q10 = compute_charge_quote(st, 60.0, 50.0, 10.0)
    q100 = compute_charge_quote(st, 60.0, 50.0, 100.0)
    assert q10["total_payable_inr"] < q100["total_payable_inr"]
    assert q10["trapped_wallet_inr"] > 0  # Proprietary ₹500 wallet traps leftover balance on 10% charge


def test_power_derating_and_recovery_lifecycle() -> None:
    sim = TelemetrySimulator(seed=7, corridor_id="bengaluru-metro")
    engine = ChargeProofEngine()
    now = 1_795_860_000.0

    for ev in sim.build_bootstrap_events(now_ts=now):
        engine.process_event(ev)
    for ev in sim.build_scenario("power_derate", now_ts=now + 15):
        engine.process_event(ev)

    assert engine.connectors["ST-05-C1"].truth_state == ConnectorState.POWER_LIMITED
    assert engine.connectors["ST-05-C1"].effective_kw < 30.0

    for ev in sim.build_scenario("recovery", now_ts=now + 30):
        engine.process_event(ev)

    assert engine.connectors["ST-05-C1"].truth_state == ConnectorState.VERIFIED_AVAILABLE
    assert engine.connectors["ST-01-C1"].truth_state == ConnectorState.VERIFIED_AVAILABLE
    assert engine.metrics["recoveries_detected"] >= 2


def test_condense_transform_contract() -> None:
    init()
    now = 1_795_860_000.0
    cat_out = transform(
        {
            "key": "ST-1",
            "timestamp": int(now * 1000),
            "value": {
                "event_id": "CTF-CAT-1",
                "event_type": "STATION_CATALOG",
                "station_id": "ST-1",
                "name": "Condense Hub",
                "lat": 12.92,
                "lon": 77.62,
                "connectors": [{"connector_id": "ST-1-C1", "rated_kw": 60.0}],
                "event_ts": _iso(now),
            },
        }
    )
    assert isinstance(cat_out, dict)
    assert cat_out["value"]["output_type"] == "EVENT_ACK"

    dup_out = transform(
        {
            "key": "ST-1",
            "value": {
                "event_id": "CTF-CAT-1",
                "event_type": "STATION_CATALOG",
                "station_id": "ST-1",
                "lat": 12.92,
                "lon": 77.62,
            },
        }
    )
    assert dup_out is None


def test_simulated_benchmark_shows_clear_gain() -> None:
    report = run_simulated_benchmark(num_trips=100, seed=42)
    assert report["num_trips"] == 100
    assert report["chargeproof_stranded_rate_pct"] < report["baseline_stranded_rate_pct"]
    assert report["failed_start_detection_recall_pct"] >= 90.0
    assert report["healthy_false_alarm_rate_pct"] <= 5.0
    assert report["readiness_classification_accuracy_pct"] >= 85.0
    assert report["recovery_detection_rate_pct"] >= 90.0


def test_corridor_traffic_proximity_alerts_maps_and_preferred_stops() -> None:
    sim = TelemetrySimulator(seed=19, corridor_id="pune-jalgaon")
    engine = ChargeProofEngine()
    now = 1_795_860_000.0
    for ev in sim.build_bootstrap_events(now_ts=now):
        engine.process_event(ev)

    base_plan = engine.plan_corridor_trip(
        origin_name="Pune",
        dest_name="Jalgaon",
        total_distance_km=405.0,
        start_soc=22.0,
        battery_kwh=50.0,
        origin_coords=(18.5204, 73.8567),
        dest_coords=(21.0077, 75.5626),
        preferred_station_ids=["ST-03"],
    )
    assert "https://www.google.com/maps/dir/?" in base_plan["google_maps_url"]
    assert "dir_action=navigate" in base_plan["google_maps_url"]
    assert "%7C" in base_plan["google_maps_url"] or base_plan["pit_stops_count"] == 1
    assert base_plan["pit_stops"][0]["amenities"]

    # Inject heavy traffic & monsoon bottleneck
    for ev in sim.build_scenario("heavy_traffic", now_ts=now + 10):
        engine.process_event(ev)
    heavy_plan = engine.plan_corridor_trip(
        origin_name="Pune",
        dest_name="Jalgaon",
        total_distance_km=405.0,
        start_soc=22.0,
        battery_kwh=50.0,
    )
    assert heavy_plan["traffic_level"] == "HEAVY"
    assert heavy_plan["drive_minutes"] > base_plan["drive_minutes"]
    assert heavy_plan["effective_range_km"] < base_plan["effective_range_km"]

    # Explicit empty stop list preserves original route without forcing chargers into waypoints
    direct_plan = engine.plan_corridor_trip(
        origin_name="Pune",
        dest_name="Jalgaon",
        total_distance_km=405.0,
        start_soc=22.0,
        battery_kwh=50.0,
        origin_coords=(18.5204, 73.8567),
        dest_coords=(21.0077, 75.5626),
        selected_stop_ids=[],
    )
    assert direct_plan["pit_stops_count"] == 0
    assert "waypoints=" not in direct_plan["google_maps_url"]
    assert len(direct_plan["discoverable_chargers"]) >= 5

    # Proximity notification triggers strictly ONCE inside radius and deduplicates repeated ticks
    for ev in sim.build_scenario("approach_alerts", now_ts=now + 20):
        engine.process_event(ev)
    assert len(engine.proximity_notifications) == 1
    assert engine.proximity_notifications[0]["stage"] == "NEARBY"


def test_coordinate_precision_and_no_substring_snap(monkeypatch) -> None:
    from backend.main import StreamRuntime
    from chargeproof_engine.routing import _score_geo_candidate, point_to_polyline_metrics
    from simulator.topology import PRESET_CORRIDORS, resolve_corridor

    # Populate city/suburb must strongly outrank district/taluka administrative polygon centroids
    city_score = _score_geo_candidate("Jalgaon", "Jalgaon", "Jalgaon, Maharashtra, India", "city", "place")
    admin_score = _score_geo_candidate("Jalgaon", "Jalgaon", "Jalgaon, Maharashtra, India", "administrative", "boundary")
    assert city_score > admin_score + 100

    # Specific suburbs must NOT substring-snap to bare city center coordinates
    monkeypatch.setattr(
        "backend.main.geocode_nominatim",
        lambda q: {"lat": 18.55128, "lon": 73.94166, "label": "Kharadi", "matches": []}
        if "kharadi" in q.lower()
        else None,
    )
    rt = StreamRuntime()
    resolved = rt._resolve_endpoint_coords("Kharadi, Pune", None)
    assert resolved == (18.55128, 73.94166)
    assert rt._resolve_endpoint_coords("Pune", None) == (18.5204, 73.8567)

    # Verified Newase Phata preset lies on actual NH-753F location (not 6 km north)
    newasa = next(s for s in PRESET_CORRIDORS["pune-jalgaon"]["stations"] if "Newasa" in s["name"])
    assert abs(newasa["lat"] - 19.52151) < 0.002 and abs(newasa["lon"] - 74.96035) < 0.002

    # Short intra-city route keeps exact local distance and places dynamic hubs on the route polyline
    monkeypatch.setattr("chargeproof_engine.routing.reverse_highway_stop_name", lambda lat, lon: None)
    local_poly = [[18.5204 + i * 0.004, 73.8567 + i * 0.006] for i in range(15)]
    custom = resolve_corridor(
        origin="Shivajinagar, Pune",
        destination="Kharadi, Pune",
        origin_coords=(18.5204, 73.8567),
        dest_coords=(18.55128, 73.94166),
        route_polyline=local_poly,
    )
    assert custom["distance_km"] < 15.0
    for st in custom["stations"]:
        det_km, _ = point_to_polyline_metrics(st["lat"], st["lon"], local_poly)
        assert det_km <= 0.1
