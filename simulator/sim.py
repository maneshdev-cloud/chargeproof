"""Multi-corridor deterministic & live-stream EV + 4-source telemetry simulator."""

from __future__ import annotations

import argparse
import json
import math
import random
import time
import urllib.request
import uuid
from datetime import datetime, timezone
from typing import Any

from .topology import build_vehicles_for_corridor, resolve_corridor


def _iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _eid(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}"


class TelemetrySimulator:
    """Stateful synthetic 4-stream generator for any Indian EV corridor."""

    def __init__(
        self,
        seed: int = 2026,
        corridor_id: str | None = "bengaluru-metro",
        origin: str | None = None,
        destination: str | None = None,
        origin_coords: tuple[float, float] | None = None,
        dest_coords: tuple[float, float] | None = None,
        route_polyline: list[list[float]] | None = None,
    ) -> None:
        self.rng = random.Random(seed)
        self.tick_count = 0
        self.corridor = resolve_corridor(
            corridor_id=corridor_id,
            origin=origin,
            destination=destination,
            origin_coords=origin_coords,
            dest_coords=dest_coords,
            route_polyline=route_polyline,
        )
        self.stations: list[dict[str, Any]] = self.corridor["stations"]
        self.vehicles: list[dict[str, Any]] = build_vehicles_for_corridor(self.corridor)
        self.faulted_connectors: set[str] = set()
        self.stale_connectors: set[str] = set()
        self.derated_connectors: set[str] = set()
        self.down_gateways: set[str] = set()
        self.heavy_traffic: bool = False

    def set_corridor(
        self,
        corridor_id: str | None = None,
        origin: str | None = None,
        destination: str | None = None,
        origin_coords: tuple[float, float] | None = None,
        dest_coords: tuple[float, float] | None = None,
        route_polyline: list[list[float]] | None = None,
    ) -> dict[str, Any]:
        self.corridor = resolve_corridor(
            corridor_id=corridor_id,
            origin=origin,
            destination=destination,
            origin_coords=origin_coords,
            dest_coords=dest_coords,
            route_polyline=route_polyline,
        )
        self.stations = self.corridor["stations"]
        self.vehicles = build_vehicles_for_corridor(self.corridor)
        self.faulted_connectors.clear()
        self.stale_connectors.clear()
        self.derated_connectors.clear()
        self.down_gateways.clear()
        self.heavy_traffic = False
        return self.corridor

    def build_bootstrap_events(self, now_ts: float | None = None) -> list[dict[str, Any]]:
        """Generate initial catalog + all 4 verification streams + fleet pings."""
        ts = now_ts or time.time()
        events: list[dict[str, Any]] = []

        for st in self.stations:
            st_id = st["station_id"]
            events.append(
                {
                    "event_id": _eid("CAT"),
                    "event_type": "STATION_CATALOG",
                    "event_ts": _iso(ts - 60),
                    "ingest_ts": _iso(ts - 59),
                    **st,
                }
            )
            # Source 3: CPO Gateway & Tariff stream
            events.append(
                {
                    "event_id": _eid("GW"),
                    "event_type": "CPO_GATEWAY_STATUS",
                    "station_id": st_id,
                    "app_name": st["app_name"],
                    "tariff_inr_per_kwh": st["tariff_inr_per_kwh"],
                    "min_wallet_preload_inr": st["min_wallet_preload_inr"],
                    "supports_upi_roaming": st["supports_upi_roaming"],
                    "gateway_status": "ONLINE",
                    "event_ts": _iso(ts - 30),
                    "ingest_ts": _iso(ts - 29),
                }
            )
            # Source 4: Recent Driver Check-In
            events.append(
                {
                    "event_id": _eid("DRV"),
                    "event_type": "DRIVER_REPORT",
                    "station_id": st_id,
                    "report_status": "WORKING",
                    "note": "Bay clear, QR & gun working smoothly",
                    "event_ts": _iso(ts - 90),
                    "ingest_ts": _iso(ts - 89),
                }
            )

            for conn in st["connectors"]:
                cid = conn["connector_id"]
                rated = conn["rated_kw"]
                if cid == "ST-01-C2" and len(self.stations) >= 6:
                    events.extend(
                        [
                            {
                                "event_id": _eid("HB"),
                                "event_type": "HEARTBEAT",
                                "station_id": st_id,
                                "connector_id": cid,
                                "event_ts": _iso(ts - 15),
                                "ingest_ts": _iso(ts - 14),
                            },
                            {
                                "event_id": _eid("ST"),
                                "event_type": "STATUS_NOTIFICATION",
                                "station_id": st_id,
                                "connector_id": cid,
                                "status": "CHARGING",
                                "event_ts": _iso(ts - 12),
                                "ingest_ts": _iso(ts - 11),
                            },
                            {
                                "event_id": _eid("SES"),
                                "event_type": "SESSION_EVENT",
                                "station_id": st_id,
                                "connector_id": cid,
                                "session_id": "SES-INIT-01",
                                "vehicle_id": "EV-901",
                                "phase": "START_OK",
                                "expected_duration_min": 14.0,
                                "event_ts": _iso(ts - 12),
                                "ingest_ts": _iso(ts - 11),
                            },
                            {
                                "event_id": _eid("MTR"),
                                "event_type": "METER_VALUES",
                                "station_id": st_id,
                                "connector_id": cid,
                                "session_id": "SES-INIT-01",
                                "power_kw": round(rated * 0.91, 1),
                                "event_ts": _iso(ts - 5),
                                "ingest_ts": _iso(ts - 4),
                            },
                        ]
                    )
                    continue

                if cid == "ST-04-C3":
                    events.append(
                        {
                            "event_id": _eid("ST"),
                            "event_type": "STATUS_NOTIFICATION",
                            "station_id": st_id,
                            "connector_id": cid,
                            "status": "FAULTED",
                            "fault_code": "GROUND_FAULT",
                            "event_ts": _iso(ts - 40),
                            "ingest_ts": _iso(ts - 39),
                        }
                    )
                    continue

                events.extend(
                    [
                        {
                            "event_id": _eid("HB"),
                            "event_type": "HEARTBEAT",
                            "station_id": st_id,
                            "connector_id": cid,
                            "event_ts": _iso(ts - 20),
                            "ingest_ts": _iso(ts - 19),
                        },
                        {
                            "event_id": _eid("ST"),
                            "event_type": "STATUS_NOTIFICATION",
                            "station_id": st_id,
                            "connector_id": cid,
                            "status": "AVAILABLE",
                            "event_ts": _iso(ts - 18),
                            "ingest_ts": _iso(ts - 17),
                        },
                        {
                            "event_id": _eid("BMS"),
                            "event_type": "VEHICLE_BMS_SESSION",
                            "vehicle_id": f"EV-HIST-{cid[-2:]}",
                            "station_id": st_id,
                            "connector_id": cid,
                            "session_id": _eid("HIST"),
                            "bms_requested_kw": rated,
                            "bms_received_kw": round(rated * 0.93, 1),
                            "battery_temp_c": 31.5,
                            "soc_start": 25.0,
                            "soc_end": 78.0,
                            "session_outcome": "NORMAL",
                            "event_ts": _iso(ts - 220),
                            "ingest_ts": _iso(ts - 218),
                        },
                    ]
                )

        cond = dict(self.corridor.get("conditions", {}))
        if cond:
            events.append(
                {
                    "event_id": _eid("TRF"),
                    "event_type": "CORRIDOR_TRAFFIC",
                    "event_ts": _iso(ts - 20),
                    "ingest_ts": _iso(ts - 19),
                    **cond,
                }
            )

        for v in self.vehicles:
            events.append(
                {
                    "event_id": _eid("VEH"),
                    "event_type": "VEHICLE_TELEMETRY",
                    "event_ts": _iso(ts),
                    "ingest_ts": _iso(ts),
                    "suppress_notifications": True,
                    **v,
                }
            )
        return events

    def generate_tick_events(
        self, now_ts: float | None = None, include_fleet: bool = False
    ) -> list[dict[str, Any]]:
        ts = now_ts or time.time()
        self.tick_count += 1
        events: list[dict[str, Any]] = []

        if not self.heavy_traffic and self.tick_count % 3 == 0:
            base_cond = dict(self.corridor.get("conditions", {}))
            if base_cond:
                jitter = self.rng.uniform(-3.0, 3.0)
                base_cond["avg_speed_kph"] = round(max(24.0, float(base_cond.get("avg_speed_kph", 64.0)) + jitter), 1)
                events.append(
                    {
                        "event_id": _eid("TRF"),
                        "event_type": "CORRIDOR_TRAFFIC",
                        "event_ts": _iso(ts),
                        "ingest_ts": _iso(ts),
                        **base_cond,
                    }
                )

        for st in self.stations:
            for conn in st["connectors"]:
                cid = conn["connector_id"]
                if cid in self.stale_connectors:
                    continue
                if self.tick_count % 2 == 0:
                    events.append(
                        {
                            "event_id": _eid("HB"),
                            "event_type": "HEARTBEAT",
                            "station_id": st["station_id"],
                            "connector_id": cid,
                            "event_ts": _iso(ts),
                            "ingest_ts": _iso(ts),
                        }
                    )

        if not include_fleet:
            return events

        station_lookup = {s["station_id"]: s for s in self.stations}
        for v in self.vehicles:
            target = station_lookup.get(v.get("planned_station_id") or self.stations[0]["station_id"])
            if target:
                dlat = target["lat"] - v["lat"]
                dlon = target["lon"] - v["lon"]
                dist = math.hypot(dlat, dlon)
                if dist > 0.008:
                    step = 0.004
                    v["lat"] = round(v["lat"] + (dlat / dist) * step, 6)
                    v["lon"] = round(v["lon"] + (dlon / dist) * step, 6)
                    v["heading_deg"] = round(math.degrees(math.atan2(dlon, dlat)) % 360, 1)
                    v["soc"] = round(max(16.0, v["soc"] - 0.1), 1)
                else:
                    v["soc"] = round(min(82.0, v["soc"] + 4.5), 1)
                    if v["soc"] >= 80.0 and v["vehicle_id"] != "EV-017":
                        next_st = self.rng.choice(self.stations)
                        v["planned_station_id"] = next_st["station_id"]
                        v["planned_connector_id"] = next_st["connectors"][0]["connector_id"]
                        v["soc"] = round(self.rng.uniform(18.0, 34.0), 1)
                v["eta_minutes"] = round(max(2.0, dist * 111.0 / 0.85), 1)

            events.append(
                {
                    "event_id": _eid("VEH"),
                    "event_type": "VEHICLE_TELEMETRY",
                    "event_ts": _iso(ts),
                    "ingest_ts": _iso(ts + self.rng.uniform(0.05, 0.5)),
                    "suppress_notifications": True,
                    **v,
                }
            )
        return events

    def build_scenario(self, name: str, now_ts: float | None = None) -> list[dict[str, Any]]:
        ts = now_ts or time.time()
        events: list[dict[str, Any]] = []
        st1 = self.stations[0]
        st2 = self.stations[min(1, len(self.stations) - 1)]
        st5 = self.stations[min(4, len(self.stations) - 1)]
        st4 = self.stations[min(3, len(self.stations) - 1)]

        if name == "ev017_hero":
            cid1 = st1["connectors"][0]["connector_id"]
            cid2 = st2["connectors"][0]["connector_id"]
            self.stale_connectors.add(cid1)
            self.faulted_connectors.add(cid1)
            events.extend(
                [
                    {
                        "event_id": _eid("HB"),
                        "event_type": "HEARTBEAT",
                        "station_id": st1["station_id"],
                        "connector_id": cid1,
                        "event_ts": _iso(ts - 365),
                        "ingest_ts": _iso(ts - 364),
                    },
                    {
                        "event_id": _eid("ST"),
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st1["station_id"],
                        "connector_id": cid1,
                        "status": "AVAILABLE",
                        "event_ts": _iso(ts - 15),
                        "ingest_ts": _iso(ts - 14),
                    },
                    {
                        "event_id": _eid("SES"),
                        "event_type": "SESSION_EVENT",
                        "station_id": st1["station_id"],
                        "connector_id": cid1,
                        "session_id": "SES-FAIL-1",
                        "vehicle_id": "EV-102",
                        "phase": "HANDSHAKE_FAIL",
                        "reason": "EVSE_PILOT_TIMEOUT",
                        "event_ts": _iso(ts - 120),
                        "ingest_ts": _iso(ts - 118),
                    },
                    {
                        "event_id": _eid("BMS"),
                        "event_type": "VEHICLE_BMS_SESSION",
                        "vehicle_id": "EV-105",
                        "station_id": st1["station_id"],
                        "connector_id": cid1,
                        "session_id": "SES-FAIL-2",
                        "bms_requested_kw": 55.0,
                        "bms_received_kw": 0.0,
                        "session_outcome": "ZERO_POWER",
                        "event_ts": _iso(ts - 45),
                        "ingest_ts": _iso(ts - 44),
                    },
                    {
                        "event_id": _eid("HB"),
                        "event_type": "HEARTBEAT",
                        "station_id": st2["station_id"],
                        "connector_id": cid2,
                        "event_ts": _iso(ts - 4),
                        "ingest_ts": _iso(ts - 3),
                    },
                    {
                        "event_id": _eid("ST"),
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st2["station_id"],
                        "connector_id": cid2,
                        "status": "AVAILABLE",
                        "clear_fault": True,
                        "event_ts": _iso(ts - 3),
                        "ingest_ts": _iso(ts - 2),
                    },
                    {
                        "event_id": _eid("BMS"),
                        "event_type": "VEHICLE_BMS_SESSION",
                        "vehicle_id": "EV-201",
                        "station_id": st2["station_id"],
                        "connector_id": cid2,
                        "session_id": "SES-GOOD-B1",
                        "bms_requested_kw": 58.0,
                        "bms_received_kw": 56.5,
                        "session_outcome": "NORMAL",
                        "event_ts": _iso(ts - 90),
                        "ingest_ts": _iso(ts - 89),
                    },
                ]
            )
            ev017 = next(v for v in self.vehicles if v["vehicle_id"] == "EV-017")
            # Ensure EV-017 is positioned approaching ST-01 with realistic SoC to reach ST-02 on long highways
            ev017["lat"] = round(st1["lat"] - (st1["lat"] - self.corridor["origin_lat"]) * 0.15, 5)
            ev017["lon"] = round(st1["lon"] - (st1["lon"] - self.corridor["origin_lon"]) * 0.15, 5)
            d_st2_km = math.hypot(st2["lat"] - ev017["lat"], st2["lon"] - ev017["lon"]) * 111.0 * 1.32
            needed_soc = (d_st2_km * 1.3) / (ev017["battery_capacity_kwh"] * 6.2) * 100.0
            ev017["soc"] = round(max(19.0, min(48.0, needed_soc)), 1)
            ev017["planned_station_id"] = st1["station_id"]
            ev017["planned_connector_id"] = cid1
            ev017["eta_minutes"] = 8.0
            events.append(
                {
                    "event_id": _eid("VEH"),
                    "event_type": "VEHICLE_TELEMETRY",
                    "event_ts": _iso(ts),
                    "ingest_ts": _iso(ts),
                    **ev017,
                }
            )

        elif name == "inject_fault_st_b":
            for conn in st2["connectors"]:
                cid = conn["connector_id"]
                self.faulted_connectors.add(cid)
                events.extend(
                    [
                        {
                            "event_id": _eid("ST"),
                            "event_type": "STATUS_NOTIFICATION",
                            "station_id": st2["station_id"],
                            "connector_id": cid,
                            "status": "AVAILABLE",
                            "event_ts": _iso(ts - 2),
                            "ingest_ts": _iso(ts - 1),
                        },
                        {
                            "event_id": _eid("BMS"),
                            "event_type": "VEHICLE_BMS_SESSION",
                            "vehicle_id": "EV-882",
                            "station_id": st2["station_id"],
                            "connector_id": cid,
                            "session_id": _eid("ABRT"),
                            "bms_requested_kw": 60.0,
                            "bms_received_kw": 0.0,
                            "session_outcome": "ABORTED",
                            "event_ts": _iso(ts - 1),
                            "ingest_ts": _iso(ts),
                        },
                    ]
                )
            ev017 = next(v for v in self.vehicles if v["vehicle_id"] == "EV-017")
            ev017["planned_station_id"] = st2["station_id"]
            ev017["planned_connector_id"] = st2["connectors"][0]["connector_id"]
            events.append(
                {
                    "event_id": _eid("VEH"),
                    "event_type": "VEHICLE_TELEMETRY",
                    "event_ts": _iso(ts),
                    "ingest_ts": _iso(ts),
                    **ev017,
                }
            )

        elif name == "gateway_outage":
            # Source 3 + Source 4 fault: CPO app payment server goes DOWN while charger claims AVAILABLE
            self.down_gateways.add(st2["station_id"])
            events.extend(
                [
                    {
                        "event_id": _eid("GW"),
                        "event_type": "CPO_GATEWAY_STATUS",
                        "station_id": st2["station_id"],
                        "gateway_status": "DOWN",
                        "event_ts": _iso(ts - 1),
                        "ingest_ts": _iso(ts),
                    },
                    {
                        "event_id": _eid("DRV"),
                        "event_type": "DRIVER_REPORT",
                        "station_id": st2["station_id"],
                        "report_status": "APP_FAILED",
                        "note": "Payment wallet server 504 timeout at bay",
                        "event_ts": _iso(ts),
                        "ingest_ts": _iso(ts),
                    },
                ]
            )

        elif name == "power_derate":
            cid5 = st5["connectors"][0]["connector_id"]
            self.derated_connectors.add(cid5)
            events.extend(
                [
                    {
                        "event_id": _eid("ST"),
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st5["station_id"],
                        "connector_id": cid5,
                        "status": "AVAILABLE",
                        "event_ts": _iso(ts - 5),
                        "ingest_ts": _iso(ts - 4),
                    },
                    {
                        "event_id": _eid("BMS"),
                        "event_type": "VEHICLE_BMS_SESSION",
                        "vehicle_id": "EV-031",
                        "station_id": st5["station_id"],
                        "connector_id": cid5,
                        "session_id": _eid("DRT"),
                        "bms_requested_kw": 55.0,
                        "bms_received_kw": 11.2,
                        "session_outcome": "DERATED",
                        "event_ts": _iso(ts - 1),
                        "ingest_ts": _iso(ts),
                    },
                ]
            )
            if len(self.vehicles) >= 3:
                ev031 = self.vehicles[2]
                ev031["departure_budget_min"] = 24.0
                events.append(
                    {
                        "event_id": _eid("VEH"),
                        "event_type": "VEHICLE_TELEMETRY",
                        "event_ts": _iso(ts),
                        "ingest_ts": _iso(ts),
                        **ev031,
                    }
                )

        elif name == "ghost_heartbeat":
            cid4 = st4["connectors"][0]["connector_id"]
            self.stale_connectors.add(cid4)
            events.append(
                {
                    "event_id": _eid("HB"),
                    "event_type": "HEARTBEAT",
                    "station_id": st4["station_id"],
                    "connector_id": cid4,
                    "event_ts": _iso(ts - 260),
                    "ingest_ts": _iso(ts - 258),
                }
            )

        elif name == "heavy_traffic":
            self.heavy_traffic = True
            events.append(
                {
                    "event_id": _eid("TRF"),
                    "event_type": "CORRIDOR_TRAFFIC",
                    "corridor": f"{self.corridor['origin']} → {self.corridor['destination']}",
                    "avg_speed_kph": 36.0,
                    "traffic_level": "HEAVY",
                    "road_condition": "MONSOON_BOTTLENECK",
                    "delay_min": 34.0,
                    "range_factor": 0.84,
                    "weather": "Heavy Rain & Slow Traffic",
                    "event_ts": _iso(ts - 1),
                    "ingest_ts": _iso(ts),
                }
            )
            ev017 = next(v for v in self.vehicles if v["vehicle_id"] == "EV-017")
            ev017["speed_kph"] = 36.0
            ev017["eta_minutes"] = 22.0
            events.append(
                {
                    "event_id": _eid("VEH"),
                    "event_type": "VEHICLE_TELEMETRY",
                    "event_ts": _iso(ts),
                    "ingest_ts": _iso(ts),
                    **ev017,
                }
            )

        elif name == "approach_alerts":
            ev017 = next(v for v in self.vehicles if v["vehicle_id"] == "EV-017")
            target_st = st2 if st1["connectors"][0]["connector_id"] in self.faulted_connectors else st1
            ev017["planned_station_id"] = target_st["station_id"]
            ev017["planned_connector_id"] = target_st["connectors"][0]["connector_id"]
            for idx, (road_km, offset_s) in enumerate(((9.2, 4), (4.6, 2), (1.8, 0))):
                dlat = (road_km / 1.32) / 111.0
                ev017["lat"] = round(target_st["lat"] - dlat, 5)
                ev017["lon"] = round(target_st["lon"], 5)
                ev017["eta_minutes"] = round((road_km / max(24.0, ev017["speed_kph"])) * 60.0, 1)
                ev017["soc"] = round(max(14.0, ev017["soc"] - (0.8 if idx > 0 else 0.0)), 1)
                events.append(
                    {
                        "event_id": _eid("VEH"),
                        "event_type": "VEHICLE_TELEMETRY",
                        "event_ts": _iso(ts - offset_s),
                        "ingest_ts": _iso(ts - offset_s),
                        **ev017,
                    }
                )

        elif name == "recovery":
            self.stale_connectors.clear()
            self.faulted_connectors.clear()
            self.derated_connectors.clear()
            self.down_gateways.clear()
            self.heavy_traffic = False
            base_cond = dict(self.corridor.get("conditions", {}))
            if base_cond:
                events.append(
                    {
                        "event_id": _eid("TRF"),
                        "event_type": "CORRIDOR_TRAFFIC",
                        "event_ts": _iso(ts - 1),
                        "ingest_ts": _iso(ts),
                        **base_cond,
                    }
                )
            for st in self.stations:
                events.extend(
                    [
                        {
                            "event_id": _eid("GW"),
                            "event_type": "CPO_GATEWAY_STATUS",
                            "station_id": st["station_id"],
                            "gateway_status": "ONLINE",
                            "event_ts": _iso(ts - 2),
                            "ingest_ts": _iso(ts - 1),
                        },
                        {
                            "event_id": _eid("DRV"),
                            "event_type": "DRIVER_REPORT",
                            "station_id": st["station_id"],
                            "report_status": "WORKING",
                            "note": "Bay clear and charging verified",
                            "event_ts": _iso(ts - 1),
                            "ingest_ts": _iso(ts),
                        },
                    ]
                )
                for conn in st["connectors"]:
                    cid = conn["connector_id"]
                    rated = conn["rated_kw"]
                    events.extend(
                        [
                            {
                                "event_id": _eid("HB"),
                                "event_type": "HEARTBEAT",
                                "station_id": st["station_id"],
                                "connector_id": cid,
                                "event_ts": _iso(ts - 2),
                                "ingest_ts": _iso(ts - 1),
                            },
                            {
                                "event_id": _eid("ST"),
                                "event_type": "STATUS_NOTIFICATION",
                                "station_id": st["station_id"],
                                "connector_id": cid,
                                "status": "AVAILABLE",
                                "clear_fault": True,
                                "event_ts": _iso(ts - 1),
                                "ingest_ts": _iso(ts),
                            },
                            {
                                "event_id": _eid("BMS"),
                                "event_type": "VEHICLE_BMS_SESSION",
                                "vehicle_id": "EV-TEST-OK",
                                "station_id": st["station_id"],
                                "connector_id": cid,
                                "session_id": _eid("REC"),
                                "bms_requested_kw": rated,
                                "bms_received_kw": round(rated * 0.94, 1),
                                "session_outcome": "NORMAL",
                                "event_ts": _iso(ts),
                                "ingest_ts": _iso(ts),
                            },
                        ]
                    )

        elif name == "chaos_dups":
            dup_id = _eid("DUP")
            st3 = self.stations[min(2, len(self.stations) - 1)]
            cid3 = st3["connectors"][0]["connector_id"]
            base_evt = {
                "event_id": dup_id,
                "event_type": "HEARTBEAT",
                "station_id": st3["station_id"],
                "connector_id": cid3,
                "event_ts": _iso(ts),
                "ingest_ts": _iso(ts),
            }
            events.extend([base_evt, dict(base_evt), dict(base_evt)])
            events.append(
                {
                    "event_id": _eid("OOO"),
                    "event_type": "STATUS_NOTIFICATION",
                    "station_id": st3["station_id"],
                    "connector_id": cid3,
                    "status": "FAULTED",
                    "event_ts": _iso(ts - 5000),
                    "ingest_ts": _iso(ts),
                }
            )
            events.append({"event_id": "", "event_type": "BAD_SCHEMA"})

        return events


def push_events(url: str, events: list[dict[str, Any]], token: str | None = None) -> None:
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    for ev in events:
        data = json.dumps(ev).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=5.0) as resp:
            if resp.status >= 400:
                raise RuntimeError(f"HTTP {resp.status} pushing event {ev.get('event_id')}")


def main() -> None:
    parser = argparse.ArgumentParser(description="ChargeProof EV & 4-Source Telemetry Simulator")
    parser.add_argument("--mode", choices=["local", "condense"], default="local")
    parser.add_argument("--corridor", default="pune-jalgaon")
    parser.add_argument("--url", default="http://127.0.0.1:8008/api/ingest")
    parser.add_argument("--token", default="")
    parser.add_argument("--interval", type=float, default=1.5)
    parser.add_argument("--scenario", default="")
    args = parser.parse_args()

    sim = TelemetrySimulator(corridor_id=args.corridor)
    print(f"[ChargeProof Sim] Pushing {sim.corridor['origin']} -> {sim.corridor['destination']} -> {args.url}")
    push_events(args.url, sim.build_bootstrap_events(), args.token or None)

    if args.scenario:
        push_events(args.url, sim.build_scenario(args.scenario), args.token or None)
        return

    while True:
        push_events(args.url, sim.generate_tick_events(), args.token or None)
        time.sleep(args.interval)


if __name__ == "__main__":
    main()
