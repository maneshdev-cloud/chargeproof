"""FastAPI backend bridging Condense streams / local simulator to the Mission Control UI."""

from __future__ import annotations

import asyncio
import json
import os
import sqlite3
import sys
import time
from collections import deque
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from chargeproof_engine.engine import ChargeProofEngine  # noqa: E402
from chargeproof_engine.evaluation import run_simulated_benchmark  # noqa: E402
from chargeproof_engine.routing import (  # noqa: E402
    fetch_real_road_route,
    geocode_nominatim,
    point_to_polyline_metrics,
    reverse_geocode_nominatim,
    search_locations_osm,
    search_places_along_route_google,
)
from chargeproof_engine.schemas import ConnectorState  # noqa: E402
from simulator.sim import TelemetrySimulator  # noqa: E402
from simulator.topology import CITY_COORDS, PRESET_CORRIDORS  # noqa: E402

DB_PATH = Path(__file__).resolve().parent / "chargeproof.db"


class StreamRuntime:
    """In-memory runtime state + WebSocket connection manager + SQLite audit log."""

    def __init__(self) -> None:
        self.engine = ChargeProofEngine()
        self.sim = TelemetrySimulator(seed=2026, corridor_id="mumbai-pune")
        self.mode: str = "local"
        self.sim_running: bool = True
        self.start_soc: float = 75.0
        self.battery_kwh: float = 40.0
        self.vehicle_max_kw: float = 60.0
        self.has_vehicle_specs: bool = False
        self.target_stop_soc: float = 80.0
        self.preferred_station_ids: list[str] = []
        self.selected_stop_ids: list[str] = []
        self.avoid_highways: bool = False
        self.avoid_tolls: bool = False
        self.departure_offset_min: int = 0
        self.custom_waypoints: list[dict[str, Any]] = []
        self._base_polyline: list[list[float]] = []
        self.google_maps_api_key: str | None = os.getenv("GOOGLE_MAPS_API_KEY", "").strip() or None
        self.route_data: dict[str, Any] = {
            "polyline": [],
            "encoded_polyline": "",
            "distance_km": 0.0,
            "duration_min": 0.0,
            "source": "osrm",
        }
        self.external_chargers: list[dict[str, Any]] = []
        self.recent_stream: deque[dict[str, Any]] = deque(maxlen=60)
        self.clients: set[WebSocket] = set()
        self.last_benchmark: dict[str, Any] | None = None
        self._lock = asyncio.Lock()
        self._init_db()

    def _init_db(self) -> None:
        with sqlite3.connect(DB_PATH) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS audit_log (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_ts REAL NOT NULL,
                    record_type TEXT NOT NULL,
                    entity_id TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    payload_json TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS route_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_ts REAL NOT NULL,
                    corridor_id TEXT NOT NULL,
                    origin TEXT NOT NULL,
                    destination TEXT NOT NULL,
                    distance_km REAL NOT NULL,
                    start_soc REAL NOT NULL,
                    battery_kwh REAL NOT NULL,
                    pit_stops_count INTEGER NOT NULL,
                    total_fare_inr REAL NOT NULL,
                    drive_minutes REAL NOT NULL,
                    google_maps_url TEXT NOT NULL
                )
                """
            )
            conn.commit()

    def _record_route_history(self, corridor: dict[str, Any], plan: dict[str, Any]) -> None:
        with sqlite3.connect(DB_PATH) as conn:
            conn.execute(
                """
                INSERT INTO route_history (
                    created_ts, corridor_id, origin, destination, distance_km,
                    start_soc, battery_kwh, pit_stops_count, total_fare_inr, drive_minutes, google_maps_url
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    time.time(),
                    corridor["corridor_id"],
                    corridor["origin"],
                    corridor["destination"],
                    corridor["distance_km"],
                    plan["start_soc"],
                    plan["battery_kwh"],
                    plan["pit_stops_count"],
                    plan["total_fare_inr"],
                    plan.get("drive_minutes", 0),
                    plan.get("google_maps_url", ""),
                ),
            )
            conn.commit()

    def get_route_history(self, limit: int = 8) -> list[dict[str, Any]]:
        with sqlite3.connect(DB_PATH) as conn:
            rows = conn.execute(
                """
                SELECT id, created_ts, corridor_id, origin, destination, distance_km,
                       start_soc, battery_kwh, pit_stops_count, total_fare_inr, drive_minutes, google_maps_url
                FROM route_history
                ORDER BY id DESC
                LIMIT ?
                """,
                (max(1, min(30, limit * 3)),),
            ).fetchall()
        seen: set[str] = set()
        items: list[dict[str, Any]] = []
        for r in rows:
            slug = f"{r[3]}->{r[4]}".lower()
            if slug in seen:
                continue
            seen.add(slug)
            items.append(
                {
                    "id": r[0],
                    "created_ts": r[1],
                    "corridor_id": r[2],
                    "origin": r[3],
                    "destination": r[4],
                    "distance_km": r[5],
                    "start_soc": r[6],
                    "battery_kwh": r[7],
                    "pit_stops_count": r[8],
                    "total_fare_inr": r[9],
                    "drive_minutes": r[10],
                    "google_maps_url": r[11],
                }
            )
            if len(items) >= limit:
                break
        return items

    def _log_audit(self, record_type: str, entity_id: str, summary: str, payload: dict[str, Any]) -> None:
        with sqlite3.connect(DB_PATH) as conn:
            conn.execute(
                "INSERT INTO audit_log (created_ts, record_type, entity_id, summary, payload_json) VALUES (?, ?, ?, ?, ?)",
                (time.time(), record_type, entity_id, summary, json.dumps(payload)),
            )
            conn.commit()

    def _resolve_endpoint_coords(
        self, name: str | None, coords: tuple[float, float] | None
    ) -> tuple[float, float] | None:
        if coords is not None:
            return coords
        if not name:
            return None
        key = name.strip().lower()
        # Normalize explicit bare city aliases without ever substring-snapping suburbs/streets
        bare = key.replace(", india", "").replace(", maharashtra", "").replace(", karnataka", "").replace(", rajasthan", "").replace(", delhi", "").strip()
        if bare in CITY_COORDS and "," not in bare:
            return CITY_COORDS[bare]
        geo = geocode_nominatim(name)
        if geo:
            return (geo["lat"], geo["lon"])
        if key in CITY_COORDS:
            return CITY_COORDS[key]
        return None

    def _resolved_custom_waypoint_coords(self) -> list[tuple[float, float]]:
        out: list[tuple[float, float]] = []
        for wp in self.custom_waypoints:
            lat = wp.get("lat")
            lon = wp.get("lon")
            if lat is not None and lon is not None:
                out.append((float(lat), float(lon)))
            elif wp.get("label"):
                coords = self._resolve_endpoint_coords(str(wp["label"]), None)
                if coords:
                    wp["lat"] = coords[0]
                    wp["lon"] = coords[1]
                    out.append(coords)
        return out

    def _recompute_route_geometry(self) -> None:
        c = self.sim.corridor
        o_coords = (float(c["origin_lat"]), float(c["origin_lon"]))
        d_coords = (float(c["dest_lat"]), float(c["dest_lon"]))
        custom_wps = self._resolved_custom_waypoint_coords()
        stop_wps: list[tuple[float, float, float]] = []

        ref_poly = self._base_polyline if len(self._base_polyline) >= 2 else []

        def _along_km(lat: float, lon: float, fallback_km: float = 0.0) -> float:
            if len(ref_poly) >= 2:
                return point_to_polyline_metrics(lat, lon, ref_poly)[1]
            # Approximate progress ratio from origin distance if no reference polyline yet
            dlat = lat - o_coords[0]
            dlon = lon - o_coords[1]
            return fallback_km if fallback_km > 0 else (dlat * dlat + dlon * dlon) ** 0.5 * 111.0

        for lat, lon in custom_wps:
            stop_wps.append((_along_km(lat, lon), lat, lon))

        if self.selected_stop_ids:
            selected_set = set(self.selected_stop_ids)
            for st in self.engine.stations.values():
                if st.station_id in selected_set:
                    stop_wps.append((_along_km(st.lat, st.lon, st.km_from_origin), st.lat, st.lon))
            for ext in self.external_chargers:
                if ext.get("place_id") in selected_set:
                    elat, elon = float(ext["lat"]), float(ext["lon"])
                    stop_wps.append((_along_km(elat, elon), elat, elon))

        stop_wps.sort(key=lambda item: item[0])
        wp_coords = [(item[1], item[2]) for item in stop_wps]

        self.route_data = fetch_real_road_route(
            o_coords,
            d_coords,
            waypoint_coords=wp_coords,
            google_api_key=self.google_maps_api_key,
            avoid_highways=self.avoid_highways,
            avoid_tolls=self.avoid_tolls,
        )
        if not wp_coords and self.route_data.get("polyline"):
            self._base_polyline = list(self.route_data["polyline"])
        if self.google_maps_api_key and not wp_coords and not self.external_chargers:
            self.external_chargers = search_places_along_route_google(
                encoded_polyline=self.route_data.get("encoded_polyline", ""),
                origin_coords=o_coords,
                google_api_key=self.google_maps_api_key,
            )

    def bootstrap(
        self,
        corridor_id: str | None = "mumbai-pune",
        origin: str | None = None,
        destination: str | None = None,
        origin_coords: tuple[float, float] | None = None,
        dest_coords: tuple[float, float] | None = None,
        reset_stops: bool = True,
    ) -> None:
        self.engine = ChargeProofEngine()
        if reset_stops:
            self.selected_stop_ids = []
            self.external_chargers = []

        resolved_o = origin_coords
        resolved_d = dest_coords
        base_polyline: list[list[float]] | None = None
        is_preset = bool(corridor_id and corridor_id in PRESET_CORRIDORS and resolved_o is None and resolved_d is None)
        custom_wps = self._resolved_custom_waypoint_coords()
        needs_dynamic_route = bool(self.avoid_highways or self.avoid_tolls or custom_wps)

        if is_preset and needs_dynamic_route and corridor_id:
            preset_data = PRESET_CORRIDORS[corridor_id]
            origin = preset_data["origin"]
            destination = preset_data["destination"]
            resolved_o = (float(preset_data["origin_lat"]), float(preset_data["origin_lon"]))
            resolved_d = (float(preset_data["dest_lat"]), float(preset_data["dest_lon"]))
            base_route = fetch_real_road_route(
                resolved_o,
                resolved_d,
                waypoint_coords=custom_wps,
                google_api_key=self.google_maps_api_key,
                avoid_highways=self.avoid_highways,
                avoid_tolls=self.avoid_tolls,
            )
            base_polyline = base_route.get("polyline")
        elif not is_preset and origin and destination:
            resolved_o = self._resolve_endpoint_coords(origin, resolved_o)
            resolved_d = self._resolve_endpoint_coords(destination, resolved_d)
            if resolved_o and resolved_d:
                base_route = fetch_real_road_route(
                    resolved_o,
                    resolved_d,
                    waypoint_coords=custom_wps,
                    google_api_key=self.google_maps_api_key,
                    avoid_highways=self.avoid_highways,
                    avoid_tolls=self.avoid_tolls,
                )
                base_polyline = base_route.get("polyline")

        self.sim = TelemetrySimulator(
            seed=2026,
            corridor_id=corridor_id,
            origin=origin,
            destination=destination,
            origin_coords=resolved_o,
            dest_coords=resolved_d,
            route_polyline=base_polyline,
        )
        self._base_polyline = list(base_polyline) if base_polyline else []
        self.recent_stream.clear()
        now = time.time()
        for ev in self.sim.build_bootstrap_events(now_ts=now):
            self._ingest_one(ev)
        self._recompute_route_geometry()
        if self.last_benchmark is None:
            self.last_benchmark = run_simulated_benchmark(num_trips=200, seed=42)

    def _ingest_one(self, ev: dict[str, Any]) -> dict[str, Any]:
        res = self.engine.process_event(ev)
        self.recent_stream.appendleft(
            {
                "event_id": ev.get("event_id", "?"),
                "event_type": ev.get("event_type", "?"),
                "entity": ev.get("connector_id") or ev.get("vehicle_id") or ev.get("station_id") or "-",
                "status": res.get("status"),
                "reason": res.get("reason"),
                "processing_ms": res.get("processing_ms", 0.0),
                "ts": time.time(),
            }
        )
        for dec in res.get("vehicle_decisions", []):
            if dec.get("decision") == "REROUTE":
                self._log_audit("REROUTE", dec["vehicle_id"], dec["explanation"], dec)
        for alert in res.get("alerts", []):
            self._log_audit("ALERT", alert["entity_id"], alert["title"], alert)
        return res

    def apply_condense_webhook(self, payload: dict[str, Any]) -> dict[str, Any]:
        events = payload.get("events") if isinstance(payload.get("events"), list) else [payload]
        applied = 0
        for item in events:
            if not isinstance(item, dict):
                continue
            out_type = item.get("output_type")
            if out_type == "CONNECTOR_READINESS":
                cid = item["connector_id"]
                conn = self.engine._ensure_connector(cid, item["station_id"], float(item.get("rated_kw", 60.0)))
                conn.reported_status = item.get("reported_status", conn.reported_status)
                if item.get("truth_state") in {s.value for s in ConnectorState}:
                    conn.truth_state = ConnectorState(item["truth_state"])
                conn.readiness_score = float(item.get("readiness_score", conn.readiness_score))
                conn.effective_kw = float(item.get("effective_kw", conn.effective_kw))
                conn.reason_codes = list(item.get("reason_codes", []))
                conn.diagnostic_summary = item.get("diagnostic_summary", "")
                conn.ops_actions = list(item.get("ops_actions", []))
                self.recent_stream.appendleft(
                    {
                        "event_id": f"COND-{cid}",
                        "event_type": "CONDENSE_READINESS",
                        "entity": cid,
                        "status": "processed",
                        "reason": item.get("truth_state"),
                        "processing_ms": 0.4,
                        "ts": time.time(),
                    }
                )
                applied += 1
            elif out_type == "VEHICLE_DECISION":
                vid = item["vehicle_id"]
                self.engine.latest_decisions[vid] = item
                self._log_audit("CONDENSE_DECISION", vid, item.get("explanation", ""), item)
                applied += 1
            elif out_type == "OPERATIONAL_ALERT":
                self._log_audit("CONDENSE_ALERT", item.get("entity_id", "?"), item.get("title", ""), item)
                applied += 1
            elif out_type == "PROXIMITY_ALERT":
                self.engine.proximity_notifications.insert(0, item)
                self.engine.proximity_notifications = self.engine.proximity_notifications[:30]
                self._log_audit("CONDENSE_PROXIMITY", item.get("vehicle_id", "?"), item.get("title", ""), item)
                applied += 1
            elif out_type == "CORRIDOR_CONDITIONS":
                self.engine.corridor_conditions.update(item)
                applied += 1
            elif "event_type" in item:
                self._ingest_one(item)
                applied += 1

        if isinstance(payload.get("metrics"), dict):
            self.engine.metrics.update(payload["metrics"])
        return {"applied": applied, "mode": self.mode}

    def full_state(self) -> dict[str, Any]:
        snap = self.engine.snapshot()
        c = self.sim.corridor
        snap["mode"] = self.mode
        snap["sim_running"] = self.sim_running
        snap["preferred_station_ids"] = list(self.preferred_station_ids)
        snap["selected_stop_ids"] = list(self.selected_stop_ids)
        snap["avoid_highways"] = self.avoid_highways
        snap["avoid_tolls"] = self.avoid_tolls
        snap["departure_offset_min"] = self.departure_offset_min
        snap["has_vehicle_specs"] = self.has_vehicle_specs
        snap["custom_waypoints"] = list(self.custom_waypoints)
        snap["route_geometry"] = self.route_data.get("polyline", [])
        snap["route_source"] = self.route_data.get("source", "osrm")
        snap["gmaps_api_enabled"] = bool(self.google_maps_api_key)
        effective_dist = self.route_data.get("distance_km") or c["distance_km"]
        snap["corridor"] = {
            "corridor_id": c["corridor_id"],
            "origin": c["origin"],
            "destination": c["destination"],
            "origin_lat": c["origin_lat"],
            "origin_lon": c["origin_lon"],
            "dest_lat": c["dest_lat"],
            "dest_lon": c["dest_lon"],
            "distance_km": effective_dist,
        }
        snap["trip_plan"] = self.engine.plan_corridor_trip(
            origin_name=c["origin"],
            dest_name=c["destination"],
            total_distance_km=effective_dist,
            start_soc=self.start_soc,
            battery_kwh=self.battery_kwh,
            vehicle_max_kw=self.vehicle_max_kw,
            target_stop_soc=self.target_stop_soc,
            origin_coords=(c["origin_lat"], c["origin_lon"]),
            dest_coords=(c["dest_lat"], c["dest_lon"]),
            preferred_station_ids=self.preferred_station_ids,
            selected_stop_ids=self.selected_stop_ids,
            route_polyline=self.route_data.get("polyline"),
            route_distance_km=self.route_data.get("distance_km"),
            route_duration_min=self.route_data.get("duration_min"),
            external_chargers=self.external_chargers,
            custom_waypoints=self.custom_waypoints,
            departure_offset_min=self.departure_offset_min,
        )
        snap["route_history"] = self.get_route_history(8)
        snap["recent_stream"] = list(self.recent_stream)[:25]
        snap["benchmark"] = self.last_benchmark
        return snap

    async def broadcast(self) -> None:
        if not self.clients:
            return
        message = json.dumps({"type": "state", "data": self.full_state()})
        dead: list[WebSocket] = []
        for ws in list(self.clients):
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.clients.discard(ws)


runtime = StreamRuntime()


async def _sim_loop() -> None:
    while True:
        await asyncio.sleep(3.0)
        if runtime.mode == "local" and runtime.sim_running:
            async with runtime._lock:
                # Heartbeats & traffic updates only (no wandering vehicles or popup notification spam)
                for ev in runtime.sim.generate_tick_events(now_ts=time.time(), include_fleet=False):
                    runtime._ingest_one(ev)
            await runtime.broadcast()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    runtime.bootstrap(corridor_id="mumbai-pune")
    task = asyncio.create_task(_sim_loop())
    try:
        yield
    finally:
        task.cancel()


app = FastAPI(
    title="ChargeProof Real-Time EV Charging Feasibility API",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ModeRequest(BaseModel):
    mode: str


class SimToggleRequest(BaseModel):
    running: bool


class CorridorRequest(BaseModel):
    corridor_id: str | None = None
    origin: str | None = None
    destination: str | None = None
    origin_lat: float | None = None
    origin_lon: float | None = None
    dest_lat: float | None = None
    dest_lon: float | None = None
    start_soc: float | None = None
    battery_kwh: float | None = None
    vehicle_max_kw: float | None = None
    has_vehicle_specs: bool | None = None
    preferred_station_ids: list[str] | None = None
    selected_stop_ids: list[str] | None = None
    waypoints: list[dict[str, Any]] | None = None
    avoid_highways: bool | None = None
    avoid_tolls: bool | None = None
    departure_offset_min: int | None = None
    google_maps_api_key: str | None = None


class RouteStopsRequest(BaseModel):
    selected_stop_ids: list[str] | None = None
    toggle_station_id: str | None = None


class GoogleMapsKeyRequest(BaseModel):
    api_key: str


class TripParamsRequest(BaseModel):
    start_soc: float = 22.0
    battery_kwh: float = 50.0
    vehicle_max_kw: float = 60.0
    target_stop_soc: float = 80.0
    preferred_station_ids: list[str] | None = None


class PreferredStopRequest(BaseModel):
    preferred_station_ids: list[str] | None = None
    toggle_station_id: str | None = None


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "mode": runtime.mode,
        "corridor": runtime.sim.corridor["corridor_id"],
        "events_processed": runtime.engine.metrics["events_processed"],
    }


@app.get("/api/state")
def get_state() -> dict[str, Any]:
    return runtime.full_state()


@app.post("/api/corridor")
async def switch_corridor(body: CorridorRequest) -> dict[str, Any]:
    async with runtime._lock:
        if body.has_vehicle_specs is not None:
            runtime.has_vehicle_specs = bool(body.has_vehicle_specs)
        else:
            runtime.has_vehicle_specs = (body.start_soc is not None or body.battery_kwh is not None)

        if body.start_soc is not None:
            runtime.start_soc = max(5.0, min(100.0, body.start_soc))
        elif not runtime.has_vehicle_specs:
            runtime.start_soc = 75.0

        if body.battery_kwh is not None:
            runtime.battery_kwh = max(12.0, min(160.0, body.battery_kwh))
        elif not runtime.has_vehicle_specs:
            runtime.battery_kwh = 40.0

        if body.vehicle_max_kw is not None:
            runtime.vehicle_max_kw = max(7.0, min(300.0, body.vehicle_max_kw))
        elif not runtime.has_vehicle_specs:
            runtime.vehicle_max_kw = 60.0
        if body.preferred_station_ids is not None:
            runtime.preferred_station_ids = list(dict.fromkeys(body.preferred_station_ids))
        if body.avoid_highways is not None:
            runtime.avoid_highways = bool(body.avoid_highways)
        if body.avoid_tolls is not None:
            runtime.avoid_tolls = bool(body.avoid_tolls)
        if body.departure_offset_min is not None:
            runtime.departure_offset_min = max(0, min(720, int(body.departure_offset_min)))
        if body.waypoints is not None:
            runtime.custom_waypoints = [w for w in body.waypoints if isinstance(w, dict) and (w.get("label") or (w.get("lat") is not None and w.get("lon") is not None))]
        elif body.corridor_id or body.origin:
            runtime.custom_waypoints = []
        if body.google_maps_api_key:
            runtime.google_maps_api_key = body.google_maps_api_key.strip() or None

        o_coords = (body.origin_lat, body.origin_lon) if (body.origin_lat is not None and body.origin_lon is not None) else None
        d_coords = (body.dest_lat, body.dest_lon) if (body.dest_lat is not None and body.dest_lon is not None) else None

        runtime.bootstrap(
            corridor_id=body.corridor_id,
            origin=body.origin,
            destination=body.destination,
            origin_coords=o_coords,
            dest_coords=d_coords,
            reset_stops=body.selected_stop_ids is None,
        )
        if body.selected_stop_ids is not None:
            runtime.selected_stop_ids = list(dict.fromkeys(body.selected_stop_ids))
            await asyncio.to_thread(runtime._recompute_route_geometry)
        state = runtime.full_state()
        runtime._record_route_history(runtime.sim.corridor, state["trip_plan"])
        state["route_history"] = runtime.get_route_history(8)
    await runtime.broadcast()
    return {"corridor": runtime.sim.corridor["corridor_id"], "state": state}


@app.post("/api/route/stops")
async def update_route_stops(body: RouteStopsRequest) -> dict[str, Any]:
    """Explicitly add/remove an EV charger stop on the calculated route."""
    async with runtime._lock:
        if body.selected_stop_ids is not None:
            runtime.selected_stop_ids = list(dict.fromkeys(body.selected_stop_ids))
        elif body.toggle_station_id:
            sid = body.toggle_station_id
            if sid in runtime.selected_stop_ids:
                runtime.selected_stop_ids = [x for x in runtime.selected_stop_ids if x != sid]
            else:
                runtime.selected_stop_ids.append(sid)
        await asyncio.to_thread(runtime._recompute_route_geometry)
        state = runtime.full_state()
    await runtime.broadcast()
    return {"selected_stop_ids": runtime.selected_stop_ids, "state": state}


@app.post("/api/config/gmaps-key")
async def set_gmaps_key(body: GoogleMapsKeyRequest) -> dict[str, Any]:
    """Optionally attach a Google Maps API key at runtime for Routes API & Places Search Along Route."""
    async with runtime._lock:
        runtime.google_maps_api_key = body.api_key.strip() or None
        runtime.external_chargers = []
        runtime._recompute_route_geometry()
        state = runtime.full_state()
    await runtime.broadcast()
    return {"gmaps_api_enabled": bool(runtime.google_maps_api_key), "state": state}


@app.get("/api/location/search")
def search_locations(q: str = "") -> dict[str, Any]:
    """Search exact OpenStreetMap Nominatim/Photon places + known Indian EV city hubs."""
    query = q.strip().lower()
    results: list[dict[str, Any]] = []
    if query:
        for m in search_locations_osm(q):
            results.append(m)
    for name, coords in CITY_COORDS.items():
        if not query or name.startswith(query):
            if not any(abs(coords[0] - r["lat"]) < 0.005 and abs(coords[1] - r["lon"]) < 0.005 for r in results):
                results.append(
                    {
                        "name": name.title(),
                        "display_name": f"{name.title()}, India",
                        "lat": coords[0],
                        "lon": coords[1],
                    }
                )
    return {"results": results[:10]}


@app.get("/api/location/reverse")
def reverse_location(lat: float, lon: float) -> dict[str, Any]:
    """Resolve user GPS lat/lon to a readable location label."""
    label = reverse_geocode_nominatim(lat, lon) or f"My Location ({lat:.4f}, {lon:.4f})"
    return {"lat": lat, "lon": lon, "label": label}


@app.post("/api/trip/plan")
async def update_trip_params(body: TripParamsRequest) -> dict[str, Any]:
    async with runtime._lock:
        runtime.start_soc = max(5.0, min(95.0, body.start_soc))
        runtime.battery_kwh = max(20.0, min(120.0, body.battery_kwh))
        runtime.vehicle_max_kw = max(11.0, min(200.0, body.vehicle_max_kw))
        runtime.target_stop_soc = max(30.0, min(100.0, body.target_stop_soc))
        if body.preferred_station_ids is not None:
            runtime.preferred_station_ids = list(dict.fromkeys(body.preferred_station_ids))
    await runtime.broadcast()
    return {"state": runtime.full_state()}


@app.post("/api/trip/preferences")
async def update_preferred_stops(body: PreferredStopRequest) -> dict[str, Any]:
    async with runtime._lock:
        if body.preferred_station_ids is not None:
            runtime.preferred_station_ids = list(dict.fromkeys(body.preferred_station_ids))
        elif body.toggle_station_id:
            sid = body.toggle_station_id
            if sid in runtime.preferred_station_ids:
                runtime.preferred_station_ids = [x for x in runtime.preferred_station_ids if x != sid]
            else:
                runtime.preferred_station_ids.append(sid)
    await runtime.broadcast()
    return {"preferred_station_ids": runtime.preferred_station_ids, "state": runtime.full_state()}


@app.get("/api/routes/history")
def list_route_history(limit: int = 8) -> dict[str, Any]:
    return {
        "routes": runtime.get_route_history(limit),
        "preferred_station_ids": runtime.preferred_station_ids,
    }


@app.post("/api/ingest")
async def ingest_events(payload: dict[str, Any]) -> dict[str, Any]:
    events = payload.get("events") if isinstance(payload.get("events"), list) else [payload]
    results = []
    async with runtime._lock:
        for ev in events:
            if isinstance(ev, dict):
                results.append(runtime._ingest_one(ev))
    await runtime.broadcast()
    return {"count": len(results), "results": results}


@app.post("/api/condense/webhook")
async def condense_webhook(payload: dict[str, Any]) -> dict[str, Any]:
    async with runtime._lock:
        res = runtime.apply_condense_webhook(payload)
    await runtime.broadcast()
    return res


@app.post("/api/scenario/{name}")
async def trigger_scenario(name: str) -> dict[str, Any]:
    valid = {
        "ev017_hero",
        "inject_fault_st_b",
        "gateway_outage",
        "power_derate",
        "ghost_heartbeat",
        "heavy_traffic",
        "approach_alerts",
        "recovery",
        "chaos_dups",
        "reset",
    }
    if name not in valid:
        raise HTTPException(status_code=404, detail=f"Unknown scenario '{name}'")

    async with runtime._lock:
        if name == "reset":
            c = runtime.sim.corridor
            runtime.bootstrap(
                corridor_id=c["corridor_id"] if c["corridor_id"] in {"pune-jalgaon", "mumbai-pune", "delhi-jaipur", "bengaluru-metro"} else None,
                origin=c["origin"],
                destination=c["destination"],
            )
            results = [{"status": "reset"}]
        else:
            events = runtime.sim.build_scenario(name, now_ts=time.time())
            results = [runtime._ingest_one(ev) for ev in events]
    await runtime.broadcast()
    return {"scenario": name, "events_injected": len(results), "state": runtime.full_state()}


@app.post("/api/sim/toggle")
async def toggle_sim(body: SimToggleRequest) -> dict[str, Any]:
    runtime.sim_running = body.running
    await runtime.broadcast()
    return {"sim_running": runtime.sim_running}


@app.post("/api/mode")
async def switch_mode(body: ModeRequest) -> dict[str, Any]:
    if body.mode not in {"local", "condense"}:
        raise HTTPException(status_code=400, detail="mode must be 'local' or 'condense'")
    runtime.mode = body.mode
    if body.mode == "condense":
        runtime.sim_running = False
    await runtime.broadcast()
    return {"mode": runtime.mode, "sim_running": runtime.sim_running}


@app.post("/api/evaluate")
@app.get("/api/evaluate")
def evaluate_benchmark(trips: int = 200) -> dict[str, Any]:
    clamped = max(50, min(1000, trips))
    report = run_simulated_benchmark(num_trips=clamped, seed=42)
    runtime.last_benchmark = report
    return report


@app.get("/api/audit")
def get_audit(limit: int = 40) -> dict[str, Any]:
    with sqlite3.connect(DB_PATH) as conn:
        rows = conn.execute(
            "SELECT id, created_ts, record_type, entity_id, summary FROM audit_log ORDER BY id DESC LIMIT ?",
            (max(1, min(200, limit)),),
        ).fetchall()
    return {
        "records": [
            {"id": r[0], "created_ts": r[1], "record_type": r[2], "entity_id": r[3], "summary": r[4]}
            for r in rows
        ]
    }


@app.websocket("/ws/live")
async def websocket_live(ws: WebSocket) -> None:
    await ws.accept()
    runtime.clients.add(ws)
    try:
        await ws.send_text(json.dumps({"type": "state", "data": runtime.full_state()}))
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        runtime.clients.discard(ws)
    except Exception:
        runtime.clients.discard(ws)
