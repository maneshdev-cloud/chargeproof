"""FastAPI API, corridor search, 4-source scenario & webhook integration tests."""

from __future__ import annotations

from fastapi.testclient import TestClient

from backend.main import app


def test_api_corridors_scenarios_and_condense_webhook() -> None:
    with TestClient(app) as client:
        res = client.get("/api/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

        # Switch corridor dynamically to Pune -> Jalgaon (direct route, 0 forced charger stops)
        pj = client.post(
            "/api/corridor",
            json={"origin": "Pune", "destination": "Jalgaon", "start_soc": 22, "battery_kwh": 50},
        )
        assert pj.status_code == 200
        pj_state = pj.json()["state"]
        assert pj_state["corridor"]["origin"] == "Pune"
        assert pj_state["corridor"]["destination"] == "Jalgaon"
        assert pj_state["trip_plan"]["pit_stops_count"] == 0
        assert "waypoints=" not in pj_state["trip_plan"]["google_maps_url"]
        assert len(pj_state["trip_plan"]["discoverable_chargers"]) >= 4
        assert len(pj_state["route_geometry"]) >= 2

        # Explicitly click "+ Add to Route" on one discoverable charger
        add_stop = client.post("/api/route/stops", json={"toggle_station_id": "ST-02"})
        assert add_stop.status_code == 200
        assert add_stop.json()["selected_stop_ids"] == ["ST-02"]
        assert add_stop.json()["state"]["trip_plan"]["pit_stops_count"] == 1

        # Search arbitrary custom route Nashik -> Nagpur
        custom = client.post(
            "/api/corridor",
            json={"origin": "Nashik", "destination": "Nagpur", "start_soc": 20, "battery_kwh": 55},
        )
        assert custom.status_code == 200
        assert custom.json()["state"]["corridor"]["origin"] == "Nashik"
        assert len(custom.json()["state"]["stations"]) == 5
        assert custom.json()["state"]["trip_plan"]["pit_stops_count"] == 0

        loc = client.get("/api/location/search?q=Pune")
        assert loc.status_code == 200
        assert any(r["name"] == "Pune" for r in loc.json()["results"])

        # Trigger hero EV-017 scenario + gateway outage + chaos
        hero = client.post("/api/scenario/ev017_hero")
        assert hero.status_code == 200
        ev017 = next(d for d in hero.json()["state"]["decisions"] if d["vehicle_id"] == "EV-017")
        assert ev017["decision"] == "REROUTE"
        assert ev017["baseline_would_fail"] is True

        gw = client.post("/api/scenario/gateway_outage")
        assert gw.status_code == 200
        assert any(c["gateway_status"] == "DOWN" for c in gw.json()["state"]["connectors"])

        chaos = client.post("/api/scenario/chaos_dups")
        assert chaos.status_code == 200
        metrics = chaos.json()["state"]["metrics"]
        assert metrics["duplicates_dropped"] >= 2
        assert metrics["invalid_events_dropped"] >= 1

        hook = client.post(
            "/api/condense/webhook",
            json={
                "events": [
                    {
                        "output_type": "CONNECTOR_READINESS",
                        "connector_id": "ST-01-C1",
                        "station_id": "ST-01",
                        "rated_kw": 60.0,
                        "effective_kw": 58.0,
                        "reported_status": "AVAILABLE",
                        "truth_state": "VERIFIED_AVAILABLE",
                        "readiness_score": 94.0,
                        "reason_codes": ["VERIFIED_HEALTHY_EVIDENCE"],
                    }
                ]
            },
        )
        assert hook.status_code == 200
        assert hook.json()["applied"] == 1

        # Verify heavy traffic, strictly deduplicated proximity alert, preferences & route history
        traf = client.post("/api/scenario/heavy_traffic")
        assert traf.status_code == 200
        assert traf.json()["state"]["trip_plan"]["traffic_level"] == "HEAVY"

        prox = client.post("/api/scenario/approach_alerts")
        assert prox.status_code == 200
        assert len(prox.json()["state"]["proximity_notifications"]) == 1

        pref = client.post("/api/trip/preferences", json={"toggle_station_id": "ST-03"})
        assert pref.status_code == 200
        assert "ST-03" in pref.json()["preferred_station_ids"]

        hist = client.get("/api/routes/history")
        assert hist.status_code == 200
        assert any(r["origin"] == "Nashik" for r in hist.json()["routes"])


def test_root_condense_entrypoint_health_and_transform() -> None:
    from main import app as root_app

    with TestClient(root_app) as client:
        h = client.get("/health")
        assert h.status_code == 200
        assert h.json()["status"] == "ok"

        t = client.post(
            "/transform",
            json={
                "key": "ST-01-C1",
                "value": {
                    "event_id": "ENTRY-HB-1",
                    "event_type": "HEARTBEAT",
                    "station_id": "ST-01",
                    "connector_id": "ST-01-C1",
                },
            },
        )
        assert t.status_code == 200
        assert t.json()["count"] >= 1
