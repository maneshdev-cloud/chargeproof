"""ChargeProof core real-time EV charging feasibility streaming engine.

Pure Python 3.12 standard library implementation. Handles:
1. Shift-Left ingestion hygiene (deduplication, schema checks, event-time vs ingest-time).
2. 4-Source Connector Truth Reconstruction:
   - Source 1: OCPP Hardware Telemetry (heartbeats, status, meter values)
   - Source 2: Connected Vehicle BMS Physics (actual kW delivered vs rated)
   - Source 3: CPO App / Payment Gateway Health & Live Tariff (₹/kWh, wallet lock)
   - Source 4: Driver Bay Micro-Check-In (working / bay blocked / QR broken)
3. Arrival-time energy feasibility, dynamic rerouting & end-to-end trip pit-stop planner.
4. Grounded diagnostic summaries & deduplicated operational alerts.
"""

from __future__ import annotations

import math
import time
from collections import OrderedDict
from datetime import datetime, timezone
from typing import Any
from urllib.parse import quote

from .routing import point_to_polyline_metrics
from .schemas import (
    VALID_EVENT_TYPES,
    ConnectorEvidence,
    ConnectorState,
    DecisionType,
    OperationalAlert,
    StationInfo,
    VehicleState,
)

HEARTBEAT_FRESH_SEC = 90.0
HEARTBEAT_STALE_SEC = 180.0
HEARTBEAT_DEAD_SEC = 360.0
EVIDENCE_WINDOW_SEC = 1800.0
ALERT_COOLDOWN_SEC = 180.0
PROX_COOLDOWN_SEC = 300.0
PROX_RADIUS_KM = 5.0
PROX_HYSTERESIS_KM = 8.5
POWER_DERATE_RATIO = 0.55
BAYESIAN_PRIOR_ALPHA = 2.0
BAYESIAN_PRIOR_RATE = 0.85
DEDUP_CACHE_MAX = 10_000
EFFICIENCY_KM_PER_KWH = 6.2
GST_RATE = 0.18
PETROL_CO2_KG_PER_KM = 0.12  # Conservative net tailpipe CO2 avoided per km vs ICE sedan


def parse_timestamp(value: str | float | int | None, fallback: float) -> float:
    """Parse ISO-8601 UTC timestamp or numeric epoch seconds safely."""
    if value is None:
        return fallback
    if isinstance(value, (int, float)):
        ts = float(value)
        return ts / 1000.0 if ts > 1e12 else ts
    text = str(value).strip()
    if not text:
        return fallback
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    dt = datetime.fromisoformat(text)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.timestamp()


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance between two WGS84 coordinates in kilometers."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2.0 * r * math.asin(math.sqrt(min(1.0, a)))


def build_google_maps_dir_url(
    destination: str,
    origin: str | None = None,
    waypoints: list[str] | None = None,
) -> str:
    """Build a universal, API-key-free Google Maps navigation URL with pit-stop waypoints."""
    params = [f"api=1", f"destination={quote(destination, safe=',')}"]
    if origin:
        params.append(f"origin={quote(origin, safe=',')}")
    clean_wp = [w for w in (waypoints or []) if w][:9]
    if clean_wp:
        encoded_wp = "%7C".join(quote(w, safe=",") for w in clean_wp)
        params.append(f"waypoints={encoded_wp}")
    params.extend(["travelmode=driving", "dir_action=navigate"])
    return "https://www.google.com/maps/dir/?" + "&".join(params)


def compute_charge_quote(
    station: StationInfo,
    effective_kw: float,
    battery_kwh: float,
    charge_delta_pct: float,
) -> dict[str, Any]:
    """Calculate exact kWh, ₹ base fare, 18% GST, time, and trapped wallet risk."""
    pct = max(5.0, min(100.0, charge_delta_pct))
    kwh_needed = max(0.5, battery_kwh * (pct / 100.0))
    rate = station.tariff_inr_per_kwh
    base_fare = kwh_needed * rate
    gst_inr = 0.0 if station.gst_included else base_fare * GST_RATE
    total_payable = base_fare + gst_inr
    usable_kw = max(3.0, effective_kw)
    charge_min = (kwh_needed / usable_kw) * 60.0
    trapped_wallet = (
        0.0
        if station.supports_upi_roaming
        else max(0.0, station.min_wallet_preload_inr - total_payable)
    )
    return {
        "charge_delta_pct": round(pct, 1),
        "kwh_needed": round(kwh_needed, 2),
        "tariff_inr_per_kwh": round(rate, 2),
        "base_fare_inr": round(base_fare, 0),
        "gst_inr": round(gst_inr, 0),
        "total_payable_inr": round(total_payable, 0),
        "charge_minutes": round(charge_min, 0),
        "trapped_wallet_inr": round(trapped_wallet, 0),
        "app_name": station.app_name,
        "supports_upi_roaming": station.supports_upi_roaming,
        "min_wallet_preload_inr": round(station.min_wallet_preload_inr, 0),
    }


class ChargeProofEngine:
    """Stateful 4-source stream processor for vehicle-verified charger trust."""

    def __init__(self) -> None:
        self.stations: dict[str, StationInfo] = {}
        self.connectors: dict[str, ConnectorEvidence] = {}
        self.vehicles: dict[str, VehicleState] = {}
        self.seen_event_ids: OrderedDict[str, float] = OrderedDict()
        self.alerts: list[OperationalAlert] = []
        self.proximity_notifications: list[dict[str, Any]] = []
        self._active_alert_keys: set[str] = set()
        self._alert_last_ts: dict[str, float] = {}
        self._active_prox_keys: set[str] = set()
        self._prox_last_ts: dict[str, float] = {}
        self.corridor_conditions: dict[str, Any] = {
            "corridor": "Default Corridor",
            "avg_speed_kph": 64.0,
            "traffic_level": "MODERATE",
            "road_condition": "SMOOTH_HIGHWAY",
            "delay_min": 0.0,
            "range_factor": 1.0,
            "weather": "Clear",
            "updated_ts": 0.0,
        }
        self.latest_decisions: dict[str, dict[str, Any]] = {}
        self.sim_clock_ts: float = 0.0

        self.metrics: dict[str, Any] = {
            "raw_events_received": 0,
            "events_processed": 0,
            "duplicates_dropped": 0,
            "invalid_events_dropped": 0,
            "out_of_order_events": 0,
            "decisions_emitted": 0,
            "reroutes_triggered": 0,
            "baseline_failures_avoided": 0,
            "alerts_emitted": 0,
            "recoveries_detected": 0,
            "total_latency_ms": 0.0,
        }

    def _current_ts(self, candidate_ts: float) -> float:
        if candidate_ts > self.sim_clock_ts:
            self.sim_clock_ts = candidate_ts
        return self.sim_clock_ts or time.time()

    def _is_duplicate(self, event_id: str, ts: float) -> bool:
        if event_id in self.seen_event_ids:
            return True
        self.seen_event_ids[event_id] = ts
        if len(self.seen_event_ids) > DEDUP_CACHE_MAX:
            self.seen_event_ids.popitem(last=False)
        return False

    def _ensure_connector(
        self,
        connector_id: str,
        station_id: str,
        rated_kw: float = 60.0,
        connector_type: str = "CCS2",
    ) -> ConnectorEvidence:
        if connector_id not in self.connectors:
            st = self.stations.get(station_id)
            self.connectors[connector_id] = ConnectorEvidence(
                connector_id=connector_id,
                station_id=station_id,
                connector_type=connector_type,
                rated_kw=rated_kw,
                effective_kw=rated_kw,
                gateway_status=st.gateway_status if st else "ONLINE",
                driver_report_status=st.driver_report_status if st else "WORKING",
                driver_report_ts=st.driver_report_ts if st else 0.0,
            )
            if st and connector_id not in st.connector_ids:
                st.connector_ids.append(connector_id)
        return self.connectors[connector_id]

    def _station_connectors(self, station_id: str) -> list[ConnectorEvidence]:
        return [c for c in self.connectors.values() if c.station_id == station_id]

    def process_event(self, raw_event: dict[str, Any]) -> dict[str, Any]:
        """Process one incoming telemetry/OCPP/gateway/driver event."""
        start_perf = time.perf_counter()
        self.metrics["raw_events_received"] += 1

        event_type = str(raw_event.get("event_type", "")).strip().upper()
        event_id = str(raw_event.get("event_id", "")).strip()
        if not event_id or event_type not in VALID_EVENT_TYPES:
            self.metrics["invalid_events_dropped"] += 1
            return {"status": "dropped", "reason": "INVALID_SCHEMA"}

        wall_now = time.time()
        event_ts = parse_timestamp(raw_event.get("event_ts"), wall_now)
        ingest_ts = parse_timestamp(raw_event.get("ingest_ts"), wall_now)
        if self._is_duplicate(event_id, event_ts):
            self.metrics["duplicates_dropped"] += 1
            return {"status": "dropped", "reason": "DUPLICATE_EVENT", "event_id": event_id}

        now_ts = self._current_ts(event_ts)
        emitted_readiness: list[dict[str, Any]] = []
        emitted_decisions: list[dict[str, Any]] = []
        emitted_alerts: list[dict[str, Any]] = []
        geofence_events: list[dict[str, Any]] = []
        proximity_events: list[dict[str, Any]] = []

        if event_type == "STATION_CATALOG":
            self._handle_station_catalog(raw_event, event_ts)
        elif event_type == "CORRIDOR_TRAFFIC":
            traffic_alerts = self._handle_corridor_traffic(raw_event, event_ts, now_ts)
            emitted_alerts.extend(traffic_alerts)
        elif event_type == "HEARTBEAT":
            for conn in self._handle_heartbeat(raw_event, event_ts):
                emitted_readiness, emitted_alerts = self._score_and_collect(
                    conn, now_ts, emitted_readiness, emitted_alerts
                )
        elif event_type == "STATUS_NOTIFICATION":
            conn = self._handle_status(raw_event, event_ts)
            emitted_readiness, emitted_alerts = self._score_and_collect(
                conn, now_ts, emitted_readiness, emitted_alerts
            )
        elif event_type == "SESSION_EVENT":
            conn = self._handle_session_event(raw_event, event_ts)
            emitted_readiness, emitted_alerts = self._score_and_collect(
                conn, now_ts, emitted_readiness, emitted_alerts
            )
        elif event_type == "METER_VALUES":
            conn = self._handle_meter_values(raw_event, event_ts)
            emitted_readiness, emitted_alerts = self._score_and_collect(
                conn, now_ts, emitted_readiness, emitted_alerts
            )
        elif event_type == "VEHICLE_BMS_SESSION":
            conn = self._handle_vehicle_bms_session(raw_event, event_ts)
            emitted_readiness, emitted_alerts = self._score_and_collect(
                conn, now_ts, emitted_readiness, emitted_alerts
            )
        elif event_type == "CPO_GATEWAY_STATUS":
            for conn in self._handle_gateway_status(raw_event, event_ts):
                emitted_readiness, emitted_alerts = self._score_and_collect(
                    conn, now_ts, emitted_readiness, emitted_alerts
                )
        elif event_type == "DRIVER_REPORT":
            for conn in self._handle_driver_report(raw_event, event_ts):
                emitted_readiness, emitted_alerts = self._score_and_collect(
                    conn, now_ts, emitted_readiness, emitted_alerts
                )
        elif event_type == "VEHICLE_TELEMETRY":
            self.refresh_all_readiness(now_ts)
            decision, geo_evt, prox_evt, veh_alerts = self._handle_vehicle_telemetry(raw_event, event_ts, now_ts)
            if decision:
                emitted_decisions.append(decision)
            if geo_evt:
                geofence_events.append(geo_evt)
            if prox_evt:
                proximity_events.append(prox_evt)
            emitted_alerts.extend(veh_alerts)

        self.metrics["events_processed"] += 1
        elapsed_ms = (time.perf_counter() - start_perf) * 1000.0
        self.metrics["total_latency_ms"] += elapsed_ms

        return {
            "status": "processed",
            "event_id": event_id,
            "event_type": event_type,
            "event_lag_sec": round(max(0.0, ingest_ts - event_ts), 2),
            "processing_ms": round(elapsed_ms, 3),
            "connector_readiness": emitted_readiness,
            "vehicle_decisions": emitted_decisions,
            "alerts": emitted_alerts,
            "geofence_events": geofence_events,
            "proximity_events": proximity_events,
            "corridor_conditions": dict(self.corridor_conditions),
        }

    def refresh_all_readiness(self, now_ts: float | None = None) -> list[dict[str, Any]]:
        ts = now_ts if now_ts is not None else (self.sim_clock_ts or time.time())
        updates: list[dict[str, Any]] = []
        for conn in self.connectors.values():
            prev_state = conn.truth_state
            self._recompute_connector(conn, ts)
            if conn.truth_state != prev_state:
                alert = self._maybe_emit_connector_alert(conn, prev_state, ts)
                if alert:
                    self.alerts.insert(0, alert)
                    self.alerts = self.alerts[:100]
                updates.append(conn.to_readiness_dict(ts, self.stations.get(conn.station_id)))
        return updates

    def _score_and_collect(
        self,
        conn: ConnectorEvidence,
        now_ts: float,
        readiness_list: list[dict[str, Any]],
        alerts_list: list[dict[str, Any]],
    ) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        prev_state = conn.truth_state
        self._recompute_connector(conn, now_ts)
        readiness_list.append(conn.to_readiness_dict(now_ts, self.stations.get(conn.station_id)))
        if conn.truth_state != prev_state:
            alert = self._maybe_emit_connector_alert(conn, prev_state, now_ts)
            if alert:
                self.alerts.insert(0, alert)
                self.alerts = self.alerts[:100]
                alerts_list.append(alert.to_dict())
        return readiness_list, alerts_list

    # ------------------------------------------------------------------
    # Event Handlers (4 Streaming Sources)
    # ------------------------------------------------------------------

    def _handle_station_catalog(self, ev: dict[str, Any], event_ts: float) -> None:
        station_id = str(ev["station_id"])
        station = StationInfo(
            station_id=station_id,
            name=str(ev.get("name", station_id)),
            operator=str(ev.get("operator", "ChargeNet")),
            corridor=str(ev.get("corridor", "Highway Corridor")),
            lat=float(ev["lat"]),
            lon=float(ev["lon"]),
            geofence_radius_m=float(ev.get("geofence_radius_m", 250.0)),
            km_from_origin=float(ev.get("km_from_origin", 0.0)),
            app_name=str(ev.get("app_name", "Statiq App")),
            tariff_inr_per_kwh=float(ev.get("tariff_inr_per_kwh", 19.5)),
            gst_included=bool(ev.get("gst_included", False)),
            min_wallet_preload_inr=float(ev.get("min_wallet_preload_inr", 0.0)),
            supports_upi_roaming=bool(ev.get("supports_upi_roaming", True)),
            gateway_status=str(ev.get("gateway_status", "ONLINE")).upper(),
            last_gateway_ts=event_ts,
            driver_report_status=str(ev.get("driver_report_status", "WORKING")).upper(),
            driver_report_note=str(ev.get("driver_report_note", "Verified clean bay & working gun")),
            driver_report_ts=event_ts,
            amenities=[str(a) for a in ev.get("amenities", [])],
        )
        self.stations[station_id] = station
        for c_meta in ev.get("connectors", []):
            cid = str(c_meta["connector_id"])
            conn = self._ensure_connector(
                cid,
                station_id,
                rated_kw=float(c_meta.get("rated_kw", 60.0)),
                connector_type=str(c_meta.get("connector_type", "CCS2")),
            )
            conn.rated_kw = float(c_meta.get("rated_kw", conn.rated_kw))
            conn.effective_kw = conn.rated_kw
            if cid not in station.connector_ids:
                station.connector_ids.append(cid)

    def _handle_heartbeat(self, ev: dict[str, Any], event_ts: float) -> list[ConnectorEvidence]:
        station_id = str(ev["station_id"])
        cid = ev.get("connector_id")
        if cid:
            targets = [self._ensure_connector(str(cid), station_id)]
        else:
            targets = self._station_connectors(station_id)
            if not targets:
                targets = [self._ensure_connector(f"{station_id}-C1", station_id)]

        for conn in targets:
            if event_ts < conn.last_heartbeat_ts:
                self.metrics["out_of_order_events"] += 1
            else:
                conn.last_heartbeat_ts = event_ts
            conn.last_event_ts = max(conn.last_event_ts, event_ts)
        return targets

    def _handle_status(self, ev: dict[str, Any], event_ts: float) -> ConnectorEvidence:
        station_id = str(ev["station_id"])
        cid = str(ev["connector_id"])
        conn = self._ensure_connector(cid, station_id)

        if event_ts < conn.last_status_ts:
            self.metrics["out_of_order_events"] += 1
            return conn

        conn.last_status_ts = event_ts
        conn.last_event_ts = max(conn.last_event_ts, event_ts)
        conn.reported_status = str(ev.get("status", "AVAILABLE")).upper()
        fault_code = ev.get("fault_code")
        if fault_code:
            conn.fault_code = str(fault_code)
            conn.last_fault_ts = event_ts
        elif conn.reported_status == "AVAILABLE" and ev.get("clear_fault"):
            if conn.fault_code is not None:
                conn.last_recovery_ts = max(conn.last_recovery_ts, event_ts)
            conn.fault_code = None

        if conn.reported_status == "AVAILABLE":
            conn.active_session_id = None
            conn.active_vehicle_id = None
            conn.expected_release_min = 0.0
        return conn

    def _handle_session_event(self, ev: dict[str, Any], event_ts: float) -> ConnectorEvidence:
        station_id = str(ev["station_id"])
        cid = str(ev["connector_id"])
        conn = self._ensure_connector(cid, station_id)
        if event_ts < conn.last_event_ts:
            self.metrics["out_of_order_events"] += 1

        conn.last_event_ts = max(conn.last_event_ts, event_ts)
        phase = str(ev.get("phase", "")).upper()
        session_id = str(ev.get("session_id", ""))
        vehicle_id = ev.get("vehicle_id")

        if phase in {"START_OK", "AUTH_OK"}:
            conn.active_session_id = session_id or conn.active_session_id
            conn.active_vehicle_id = str(vehicle_id) if vehicle_id else conn.active_vehicle_id
            conn.active_session_start_ts = event_ts
            conn.expected_release_min = float(ev.get("expected_duration_min", 18.0))
            if phase == "START_OK":
                conn.recent_attempts.append(
                    {"event_ts": event_ts, "session_id": session_id, "start_ok": True, "completed_ok": True}
                )
        elif phase in {"AUTH_FAIL", "HANDSHAKE_FAIL"}:
            conn.recent_attempts.append(
                {
                    "event_ts": event_ts,
                    "session_id": session_id,
                    "start_ok": False,
                    "completed_ok": False,
                    "reason": ev.get("reason", phase),
                }
            )
            conn.fault_code = str(ev.get("reason") or phase)
            conn.last_fault_ts = event_ts
        elif phase in {"ABORTED", "METER_STOP", "COMPLETED"}:
            delivered_kw = ev.get("delivered_power_kw")
            completed_ok = phase == "COMPLETED"
            matched = next(
                (a for a in reversed(conn.recent_attempts) if a.get("session_id") == session_id),
                None,
            )
            if matched:
                matched["completed_ok"] = completed_ok
                if delivered_kw is not None and float(delivered_kw) <= 0.5:
                    matched["start_ok"] = False
            else:
                conn.recent_attempts.append(
                    {"event_ts": event_ts, "session_id": session_id, "start_ok": completed_ok, "completed_ok": completed_ok}
                )
            if phase == "ABORTED":
                conn.fault_code = str(ev.get("reason") or "SESSION_ABORTED")
                conn.last_fault_ts = event_ts
            conn.active_session_id = None
            conn.active_vehicle_id = None
            conn.expected_release_min = 0.0

        self._prune_windows(conn, max(self.sim_clock_ts, event_ts))
        return conn

    def _handle_meter_values(self, ev: dict[str, Any], event_ts: float) -> ConnectorEvidence:
        station_id = str(ev["station_id"])
        cid = str(ev["connector_id"])
        conn = self._ensure_connector(cid, station_id)
        if event_ts < conn.last_meter_ts:
            self.metrics["out_of_order_events"] += 1
            return conn

        power_kw = float(ev.get("power_kw", 0.0))
        conn.last_meter_ts = event_ts
        conn.last_meter_kw = power_kw
        conn.last_event_ts = max(conn.last_event_ts, event_ts)
        if power_kw > 1.0:
            conn.observed_kw_ema = power_kw if conn.observed_kw_ema is None else (0.45 * power_kw + 0.55 * conn.observed_kw_ema)
        return conn

    def _handle_vehicle_bms_session(self, ev: dict[str, Any], event_ts: float) -> ConnectorEvidence:
        """Ingest Source 2: Ground-truth BMS charging physics reported by the EV itself."""
        station_id = str(ev["station_id"])
        cid = str(ev["connector_id"])
        conn = self._ensure_connector(cid, station_id)
        if event_ts < conn.last_event_ts:
            self.metrics["out_of_order_events"] += 1

        conn.last_event_ts = max(conn.last_event_ts, event_ts)
        bms_req = max(1.0, float(ev.get("bms_requested_kw", conn.rated_kw)))
        bms_rx = max(0.0, float(ev.get("bms_received_kw", 0.0)))
        outcome = str(ev.get("session_outcome", "NORMAL")).upper()
        expected_cap = min(conn.rated_kw, bms_req)
        delivery_ratio = min(1.2, bms_rx / max(1.0, expected_cap))

        conn.recent_bms_sessions.append(
            {
                "event_ts": event_ts,
                "vehicle_id": ev.get("vehicle_id"),
                "session_id": ev.get("session_id"),
                "bms_requested_kw": bms_req,
                "bms_received_kw": bms_rx,
                "delivery_ratio": delivery_ratio,
                "outcome": outcome,
            }
        )

        if outcome in {"ZERO_POWER", "ABORTED"} or delivery_ratio < 0.15:
            conn.bms_mismatch_count += 1
            conn.fault_code = f"BMS_{outcome}"
            conn.last_fault_ts = event_ts
            conn.recent_attempts.append(
                {
                    "event_ts": event_ts,
                    "session_id": ev.get("session_id", ""),
                    "start_ok": False,
                    "completed_ok": False,
                    "reason": f"BMS_{outcome}",
                }
            )
        elif outcome == "DERATED" or delivery_ratio < POWER_DERATE_RATIO:
            conn.bms_mismatch_count += 1
            conn.observed_kw_ema = bms_rx if conn.observed_kw_ema is None else (0.7 * bms_rx + 0.3 * conn.observed_kw_ema)
            conn.recent_attempts.append(
                {"event_ts": event_ts, "session_id": ev.get("session_id", ""), "start_ok": True, "completed_ok": True}
            )
        else:
            has_prior_failures = (
                conn.fault_code is not None
                or conn.last_fault_ts > conn.last_recovery_ts
                or any(not a.get("start_ok", True) and a["event_ts"] >= conn.last_recovery_ts for a in conn.recent_attempts)
                or (conn.observed_kw_ema is not None and conn.observed_kw_ema < conn.rated_kw * POWER_DERATE_RATIO)
            )
            if has_prior_failures and event_ts >= conn.last_fault_ts:
                conn.observed_kw_ema = bms_rx
                conn.last_recovery_ts = max(conn.last_recovery_ts, event_ts)
            else:
                conn.observed_kw_ema = bms_rx if conn.observed_kw_ema is None else (0.65 * bms_rx + 0.35 * conn.observed_kw_ema)
            conn.fault_code = None
            conn.recent_attempts.append(
                {"event_ts": event_ts, "session_id": ev.get("session_id", ""), "start_ok": True, "completed_ok": True}
            )

        self._prune_windows(conn, max(self.sim_clock_ts, event_ts))
        return conn

    def _handle_gateway_status(self, ev: dict[str, Any], event_ts: float) -> list[ConnectorEvidence]:
        """Ingest Source 3: Live CPO app server health, tariff, and wallet preload rules."""
        station_id = str(ev["station_id"])
        st = self.stations.get(station_id)
        gw_status = str(ev.get("gateway_status", "ONLINE")).upper()
        if st:
            if event_ts < st.last_gateway_ts:
                self.metrics["out_of_order_events"] += 1
                return self._station_connectors(station_id)
            st.last_gateway_ts = event_ts
            st.gateway_status = gw_status
            if "tariff_inr_per_kwh" in ev:
                st.tariff_inr_per_kwh = float(ev["tariff_inr_per_kwh"])
            if "app_name" in ev:
                st.app_name = str(ev["app_name"])
            if "min_wallet_preload_inr" in ev:
                st.min_wallet_preload_inr = float(ev["min_wallet_preload_inr"])
            if "supports_upi_roaming" in ev:
                st.supports_upi_roaming = bool(ev["supports_upi_roaming"])

        targets = self._station_connectors(station_id)
        for conn in targets:
            conn.gateway_status = gw_status
            if gw_status == "ONLINE" and conn.fault_code == "CPO_GATEWAY_DOWN":
                conn.fault_code = None
                conn.last_recovery_ts = max(conn.last_recovery_ts, event_ts)
            conn.last_event_ts = max(conn.last_event_ts, event_ts)
        return targets

    def _handle_driver_report(self, ev: dict[str, Any], event_ts: float) -> list[ConnectorEvidence]:
        """Ingest Source 4: Real-time driver bay micro-check-in."""
        station_id = str(ev["station_id"])
        cid = ev.get("connector_id")
        st = self.stations.get(station_id)
        rep = str(ev.get("report_status", "WORKING")).upper()
        note = str(ev.get("note", rep.replace("_", " ").title()))
        if st:
            if event_ts >= st.driver_report_ts:
                st.driver_report_status = rep
                st.driver_report_note = note
                st.driver_report_ts = event_ts

        targets = [self._ensure_connector(str(cid), station_id)] if cid else self._station_connectors(station_id)
        for conn in targets:
            conn.driver_report_status = rep
            conn.driver_report_ts = max(conn.driver_report_ts, event_ts)
            if rep == "WORKING" and conn.fault_code in {"DRIVER_BAY_BLOCKED", "DRIVER_QR_BROKEN", "DRIVER_APP_FAILED"}:
                conn.fault_code = None
                conn.last_recovery_ts = max(conn.last_recovery_ts, event_ts)
            conn.last_event_ts = max(conn.last_event_ts, event_ts)
        return targets

    def _handle_corridor_traffic(
        self, ev: dict[str, Any], event_ts: float, now_ts: float
    ) -> list[dict[str, Any]]:
        """Ingest live corridor traffic, speed & road conditions affecting EV range & ETA."""
        if event_ts < float(self.corridor_conditions.get("updated_ts", 0.0)):
            self.metrics["out_of_order_events"] += 1
            return []

        prev_level = str(self.corridor_conditions.get("traffic_level", "MODERATE")).upper()
        level = str(ev.get("traffic_level", prev_level)).upper()
        road = str(ev.get("road_condition", self.corridor_conditions.get("road_condition", "SMOOTH_HIGHWAY"))).upper()
        avg_speed = max(18.0, float(ev.get("avg_speed_kph", self.corridor_conditions.get("avg_speed_kph", 64.0))))
        delay_min = max(0.0, float(ev.get("delay_min", 0.0)))
        range_factor = max(0.65, min(1.15, float(ev.get("range_factor", 1.0))))
        weather = str(ev.get("weather", self.corridor_conditions.get("weather", "Clear")))

        self.corridor_conditions = {
            "corridor": str(ev.get("corridor", self.corridor_conditions.get("corridor", "Corridor"))),
            "avg_speed_kph": round(avg_speed, 1),
            "traffic_level": level,
            "road_condition": road,
            "delay_min": round(delay_min, 0),
            "range_factor": round(range_factor, 2),
            "weather": weather,
            "updated_ts": event_ts,
        }

        emitted: list[dict[str, Any]] = []
        if level == "HEAVY" and prev_level != "HEAVY":
            self.metrics["alerts_emitted"] += 1
            alert = OperationalAlert(
                alert_id=f"ALT-TRF-{int(now_ts * 1000) % 10_000_000}",
                severity="HIGH",
                entity_type="CORRIDOR",
                entity_id=self.corridor_conditions["corridor"],
                title=f"Heavy Traffic & Road Drag ({avg_speed:.0f} km/h)",
                message=(
                    f"{road.replace('_', ' ').title()} / {weather}: average speed dropped to {avg_speed:.0f} km/h "
                    f"(+{int(delay_min)}m ETA) and safe EV efficiency factor is {int(range_factor * 100)}%."
                ),
                reason_codes=["CORRIDOR_CONGESTION", f"ROAD_{road}"],
                diagnostic_summary="Live traffic & HVAC/road load reduced EV safe range; pit-stop reach recalculated.",
                ops_actions=["Verify earlier fast-charger stop before reserve margin"],
                created_ts=now_ts,
            )
            self.alerts.insert(0, alert)
            self.alerts = self.alerts[:100]
            emitted.append(alert.to_dict())
        elif level != "HEAVY" and prev_level == "HEAVY":
            self.metrics["alerts_emitted"] += 1
            alert = OperationalAlert(
                alert_id=f"ALT-TRF-CLR-{int(now_ts * 1000) % 10_000_000}",
                severity="INFO",
                entity_type="CORRIDOR",
                entity_id=self.corridor_conditions["corridor"],
                title=f"Highway Traffic Cleared ({avg_speed:.0f} km/h)",
                message=f"Corridor flow restored to {avg_speed:.0f} km/h ({int(range_factor * 100)}% range efficiency).",
                reason_codes=["TRAFFIC_CLEARED"],
                diagnostic_summary="Nominal highway speed and range restored.",
                ops_actions=["Normal pit-stop cadence active"],
                created_ts=now_ts,
            )
            self.alerts.insert(0, alert)
            self.alerts = self.alerts[:100]
            emitted.append(alert.to_dict())

        return emitted

    def _prune_windows(self, conn: ConnectorEvidence, now_ts: float) -> None:
        cutoff = now_ts - EVIDENCE_WINDOW_SEC
        conn.recent_attempts = [a for a in conn.recent_attempts if a["event_ts"] >= cutoff][-20:]
        conn.recent_bms_sessions = [b for b in conn.recent_bms_sessions if b["event_ts"] >= cutoff][-12:]

    # ------------------------------------------------------------------
    # 4-Source Connector Readiness & Truth Reconstruction
    # ------------------------------------------------------------------

    def _recompute_connector(self, conn: ConnectorEvidence, now_ts: float) -> None:
        self._prune_windows(conn, now_ts)
        reasons: list[str] = []
        st = self.stations.get(conn.station_id)

        # Source 1: OCPP Heartbeat freshness F
        if conn.last_heartbeat_ts <= 0:
            hb_age = None
            f_score = 0.35
            ocpp_ok = False
            reasons.append("NO_HEARTBEAT_HISTORY")
        else:
            hb_age = max(0.0, now_ts - conn.last_heartbeat_ts)
            if hb_age <= HEARTBEAT_FRESH_SEC:
                f_score = 1.0
                ocpp_ok = True
            elif hb_age >= HEARTBEAT_DEAD_SEC:
                f_score = 0.0
                ocpp_ok = False
                reasons.append("STALE_HEARTBEAT")
            else:
                f_score = 1.0 - (hb_age - HEARTBEAT_FRESH_SEC) / (HEARTBEAT_DEAD_SEC - HEARTBEAT_FRESH_SEC)
                ocpp_ok = hb_age <= HEARTBEAT_STALE_SEC
                if not ocpp_ok:
                    reasons.append("STALE_HEARTBEAT")

        # Source 2a: Bayesian-smoothed charge-start & completion reliability
        active_attempts = [a for a in conn.recent_attempts if a["event_ts"] >= conn.last_recovery_ts]
        total_attempts = len(active_attempts)
        ok_starts = sum(1 for a in active_attempts if a.get("start_ok", True))
        ok_completes = sum(1 for a in active_attempts if a.get("completed_ok", True))
        s_score = (ok_starts + BAYESIAN_PRIOR_ALPHA * BAYESIAN_PRIOR_RATE) / (total_attempts + BAYESIAN_PRIOR_ALPHA)
        c_score = (ok_completes + BAYESIAN_PRIOR_ALPHA * BAYESIAN_PRIOR_RATE) / (total_attempts + BAYESIAN_PRIOR_ALPHA)

        failed_starts = total_attempts - ok_starts
        if failed_starts >= 2:
            reasons.append("RECENT_CHARGE_START_FAILURES")
        elif failed_starts == 1:
            reasons.append("SINGLE_START_FAILURE_WATCH")

        # Source 2b: Vehicle-BMS-verified power delivery P
        effective_kw = conn.rated_kw
        bms_ok = True
        if conn.recent_bms_sessions:
            latest_bms = conn.recent_bms_sessions[-1]
            post_fault = [
                b for b in conn.recent_bms_sessions
                if conn.last_fault_ts <= 0 or b["event_ts"] > conn.last_fault_ts
            ]
            recent = (post_fault or conn.recent_bms_sessions)[-3:]
            weights = [0.2, 0.3, 0.5][-len(recent):]
            weighted_ratio = sum(b["delivery_ratio"] * w for b, w in zip(recent, weights)) / sum(weights)

            if latest_bms["outcome"] in {"ZERO_POWER", "ABORTED"} or latest_bms["delivery_ratio"] < 0.15:
                p_score = 0.05
                effective_kw = 0.0
                bms_ok = False
                reasons.append("BMS_ZERO_POWER_SESSION")
            elif latest_bms["outcome"] == "DERATED" or latest_bms["delivery_ratio"] < POWER_DERATE_RATIO:
                cur_ratio = min(latest_bms["delivery_ratio"], weighted_ratio)
                p_score = max(0.15, cur_ratio)
                effective_kw = max(3.0, min(latest_bms["bms_received_kw"], conn.rated_kw * cur_ratio))
                bms_ok = False
                reasons.append("BMS_POWER_DERATED")
            else:
                p_score = min(1.0, weighted_ratio)
                effective_kw = conn.observed_kw_ema or (conn.rated_kw * weighted_ratio)
        elif conn.observed_kw_ema is not None:
            ratio = min(1.0, conn.observed_kw_ema / max(1.0, conn.rated_kw))
            p_score = ratio
            effective_kw = conn.observed_kw_ema
            if ratio < POWER_DERATE_RATIO:
                bms_ok = False
                reasons.append("METER_POWER_DERATED")
        else:
            p_score = 0.65
            reasons.append("NO_RECENT_POWER_EVIDENCE")

        # Source 3: CPO App / Payment Gateway status
        gw_status = (st.gateway_status if st else conn.gateway_status).upper()
        gateway_ok = gw_status == "ONLINE"
        if gw_status == "DOWN":
            reasons.append("CPO_APP_GATEWAY_DOWN")
        elif gw_status == "DEGRADED":
            reasons.append("CPO_APP_GATEWAY_DEGRADED")

        # Source 4: Live Driver Bay Check-In
        drv_status = (st.driver_report_status if st else conn.driver_report_status).upper()
        drv_ts = st.driver_report_ts if st else conn.driver_report_ts
        driver_recent = drv_ts > 0 and (now_ts - drv_ts) <= 1800.0
        driver_ok = (drv_status == "WORKING") or not driver_recent
        if driver_recent and drv_status != "WORKING":
            reasons.append(f"DRIVER_REPORT:{drv_status}")

        # Fault-history health H
        if conn.fault_code and conn.last_fault_ts > 0:
            fault_age = max(0.0, now_ts - conn.last_fault_ts)
            if fault_age < 900.0:
                h_score = max(0.0, 0.25 * (fault_age / 900.0))
                reasons.append(f"FAULT:{conn.fault_code}")
            else:
                h_score = 0.85
        elif conn.last_fault_ts > 0 and (now_ts - conn.last_fault_ts) < 900.0 and conn.last_recovery_ts <= conn.last_fault_ts:
            h_score = 0.7
        else:
            h_score = 1.0

        raw_score = 100.0 * (0.25 * f_score + 0.25 * s_score + 0.20 * c_score + 0.15 * p_score + 0.15 * h_score)
        if not gateway_ok:
            raw_score = min(raw_score, 32.0 if gw_status == "DOWN" else 58.0)
        if not driver_ok:
            raw_score = min(raw_score, 35.0)
        if "BMS_POWER_DERATED" in reasons or "METER_POWER_DERATED" in reasons:
            raw_score = min(raw_score, 74.0)
        conn.readiness_score = max(0.0, min(100.0, raw_score))
        conn.effective_kw = effective_kw

        conn.verification_signals = {
            "ocpp_ok": ocpp_ok,
            "bms_ok": bms_ok and failed_starts == 0,
            "gateway_ok": gateway_ok,
            "driver_ok": driver_ok,
            "verified_count": int(ocpp_ok) + int(bms_ok and failed_starts == 0) + int(gateway_ok) + int(driver_ok),
        }

        evidence_points = (1.0 if ocpp_ok else 0.0) + min(
            1.0, len(conn.recent_bms_sessions) * 0.35 + total_attempts * 0.2
        )
        conn.confidence = round(max(0.15, min(0.99, 0.25 + 0.37 * evidence_points)), 2)

        latest_bms_zero = bool(
            conn.recent_bms_sessions
            and conn.recent_bms_sessions[-1]["outcome"] in {"ZERO_POWER", "ABORTED"}
            and (now_ts - conn.recent_bms_sessions[-1]["event_ts"]) < 900.0
        )
        latest_bms_derated = bool(
            conn.recent_bms_sessions
            and (
                conn.recent_bms_sessions[-1]["outcome"] == "DERATED"
                or conn.recent_bms_sessions[-1]["delivery_ratio"] < POWER_DERATE_RATIO
            )
            and (now_ts - conn.recent_bms_sessions[-1]["event_ts"]) < 1200.0
        )

        if conn.reported_status in {"FAULTED", "UNAVAILABLE"}:
            conn.truth_state = ConnectorState.UNAVAILABLE
            reasons.append("CONFIRMED_OFFLINE_OR_FAULTED")
        elif conn.reported_status == "CHARGING" or conn.active_session_id is not None:
            conn.truth_state = ConnectorState.POWER_LIMITED if latest_bms_derated else ConnectorState.OCCUPIED
        elif (
            latest_bms_zero
            or failed_starts >= 2
            or gw_status == "DOWN"
            or not driver_ok
            or (conn.fault_code and (now_ts - conn.last_fault_ts) < 900.0)
        ):
            conn.truth_state = ConnectorState.AT_RISK
        elif latest_bms_derated or (
            conn.observed_kw_ema is not None and conn.observed_kw_ema / max(1.0, conn.rated_kw) < POWER_DERATE_RATIO
        ):
            conn.truth_state = ConnectorState.POWER_LIMITED
        elif hb_age is None or hb_age > HEARTBEAT_STALE_SEC or not gateway_ok or (not conn.recent_bms_sessions and total_attempts == 0 and hb_age > HEARTBEAT_FRESH_SEC):
            conn.truth_state = ConnectorState.UNVERIFIED
        elif conn.readiness_score >= 60.0:
            conn.truth_state = ConnectorState.VERIFIED_AVAILABLE
            if "VERIFIED_HEALTHY_EVIDENCE" not in reasons:
                reasons.append("VERIFIED_HEALTHY_EVIDENCE")
        else:
            conn.truth_state = ConnectorState.AT_RISK

        conn.reason_codes = list(dict.fromkeys(reasons))
        conn.diagnostic_summary, conn.ops_actions = self._build_diagnostic_brief(conn, hb_age, st)

    def _build_diagnostic_brief(
        self, conn: ConnectorEvidence, hb_age: float | None, st: StationInfo | None
    ) -> tuple[str, list[str]]:
        hb_str = f"{int(hb_age)}s old" if hb_age is not None else "missing"
        failed_starts = sum(1 for a in conn.recent_attempts if not a.get("start_ok", True))
        app_name = st.app_name if st else "CPO App"
        gw = st.gateway_status if st else conn.gateway_status

        if conn.truth_state == ConnectorState.VERIFIED_AVAILABLE:
            return (
                f"{conn.connector_id} passed all 4 checks (OCPP {hb_str}, BMS {conn.effective_kw:.0f} kW, "
                f"{app_name} gateway {gw}, driver check-in WORKING).",
                ["Ready for priority dispatch"],
            )
        if conn.truth_state == ConnectorState.AT_RISK:
            return (
                f"{conn.connector_id} claims '{conn.reported_status}' but failed verification (score {conn.readiness_score:.0f}/100): "
                f"HB={hb_str}, failed_starts={failed_starts}, gateway={gw}, driver_report={st.driver_report_status if st else conn.driver_report_status}.",
                [
                    "Divert approaching EVs to verified alternative hub",
                    f"Check {app_name} gateway / EVSE contactor logs",
                ],
            )
        if conn.truth_state == ConnectorState.POWER_LIMITED:
            return (
                f"{conn.connector_id} is POWER_LIMITED ({conn.effective_kw:.1f} kW observed vs "
                f"{conn.rated_kw:.0f} kW rated via BMS). Avoid for fast highway turnaround.",
                ["Inspect power module cooling & cabinet load sharing"],
            )
        if conn.truth_state == ConnectorState.UNVERIFIED:
            return (
                f"{conn.connector_id} reports '{conn.reported_status}' but is UNVERIFIED (HB {hb_str}, gateway {gw}).",
                ["Ping station controller & hold priority low-SoC routing"],
            )
        if conn.truth_state == ConnectorState.OCCUPIED:
            return (
                f"{conn.connector_id} is OCCUPIED (~{conn.expected_release_min:.0f} min remaining, {conn.effective_kw:.0f} kW).",
                ["Track live meter for connector release"],
            )
        return (
            f"{conn.connector_id} is confirmed UNAVAILABLE (status={conn.reported_status}).",
            ["Dispatch technician & exclude from routing"],
        )

    def _maybe_emit_connector_alert(
        self, conn: ConnectorEvidence, prev_state: ConnectorState, now_ts: float
    ) -> OperationalAlert | None:
        if prev_state == conn.truth_state:
            return None

        if conn.truth_state == ConnectorState.VERIFIED_AVAILABLE and prev_state in {
            ConnectorState.AT_RISK,
            ConnectorState.UNVERIFIED,
            ConnectorState.POWER_LIMITED,
            ConnectorState.UNAVAILABLE,
        }:
            for k in list(self._active_alert_keys):
                if k.startswith(f"CONN:{conn.connector_id}:"):
                    self._active_alert_keys.discard(k)
            key = f"CONN:{conn.connector_id}:RECOVERED"
            if (now_ts - self._alert_last_ts.get(key, 0.0)) < ALERT_COOLDOWN_SEC:
                return None
            self._alert_last_ts[key] = now_ts
            self.metrics["recoveries_detected"] += 1
            severity, title = "INFO", f"Recovery Verified: {conn.connector_id}"
            msg = f"{conn.connector_id} restored from {prev_state.value} to VERIFIED_AVAILABLE ({conn.effective_kw:.0f} kW)."
        elif conn.truth_state in {ConnectorState.AT_RISK, ConnectorState.UNAVAILABLE}:
            key = f"CONN:{conn.connector_id}:{conn.truth_state.value}"
            if key in self._active_alert_keys or (now_ts - self._alert_last_ts.get(key, 0.0)) < ALERT_COOLDOWN_SEC:
                return None
            self._active_alert_keys.add(key)
            self._alert_last_ts[key] = now_ts
            severity = "CRITICAL" if conn.reported_status == "AVAILABLE" else "HIGH"
            title = f"4-Source Trust Failure: {conn.connector_id}"
            msg = f"App claims {conn.reported_status}, stream truth flipped {prev_state.value} -> {conn.truth_state.value}."
        elif conn.truth_state in {ConnectorState.POWER_LIMITED, ConnectorState.UNVERIFIED}:
            key = f"CONN:{conn.connector_id}:{conn.truth_state.value}"
            if key in self._active_alert_keys or (now_ts - self._alert_last_ts.get(key, 0.0)) < ALERT_COOLDOWN_SEC:
                return None
            self._active_alert_keys.add(key)
            self._alert_last_ts[key] = now_ts
            severity, title = "MEDIUM", f"Degraded Trust: {conn.connector_id}"
            msg = f"{conn.connector_id} transitioned {prev_state.value} -> {conn.truth_state.value}."
        else:
            return None

        self.metrics["alerts_emitted"] += 1
        return OperationalAlert(
            alert_id=f"ALT-{conn.connector_id}-{int(now_ts * 1000) % 10_000_000}",
            severity=severity,
            entity_type="CONNECTOR",
            entity_id=conn.connector_id,
            title=title,
            message=msg,
            reason_codes=list(conn.reason_codes),
            diagnostic_summary=conn.diagnostic_summary,
            ops_actions=list(conn.ops_actions),
            created_ts=now_ts,
        )

    # ------------------------------------------------------------------
    # End-to-End Corridor Trip Planner (Pit Stops + ₹ Fare + Wallet + CO2)
    # ------------------------------------------------------------------

    def plan_corridor_trip(
        self,
        origin_name: str,
        dest_name: str,
        total_distance_km: float,
        start_soc: float = 24.0,
        battery_kwh: float = 50.0,
        vehicle_max_kw: float = 60.0,
        target_stop_soc: float = 80.0,
        origin_coords: tuple[float, float] | None = None,
        dest_coords: tuple[float, float] | None = None,
        preferred_station_ids: list[str] | None = None,
        selected_stop_ids: list[str] | None = None,
        route_polyline: list[list[float]] | None = None,
        route_distance_km: float | None = None,
        route_duration_min: float | None = None,
        external_chargers: list[dict[str, Any]] | None = None,
        custom_waypoints: list[dict[str, Any]] | None = None,
        departure_offset_min: int = 0,
    ) -> dict[str, Any]:
        """Calculate direct/explicit-stop route metrics, discover along-route chargers, and quote fares."""
        now_ts = self.sim_clock_ts or time.time()
        dist_km = round(route_distance_km if route_distance_km and route_distance_km > 1 else total_distance_km, 1)
        ordered_stations = sorted(self.stations.values(), key=lambda s: s.km_from_origin)
        avg_speed_kph = max(22.0, float(self.corridor_conditions.get("avg_speed_kph", 64.0)))
        delay_min = max(0.0, float(self.corridor_conditions.get("delay_min", 0.0)))
        range_factor = max(0.65, min(1.15, float(self.corridor_conditions.get("range_factor", 1.0))))
        effective_km_per_kwh = EFFICIENCY_KM_PER_KWH * range_factor
        full_range_km = max(105.0, battery_kwh * effective_km_per_kwh)
        reserve_km = full_range_km * 0.16
        current_range_km = (start_soc / 100.0) * full_range_km
        preferred_set = set(preferred_station_ids or [])
        explicit_mode = selected_stop_ids is not None
        explicit_set = set(selected_stop_ids or [])

        def best_conn_for_station(st: StationInfo) -> ConnectorEvidence | None:
            conns = self._station_connectors(st.station_id)
            if not conns:
                return None
            order = {
                ConnectorState.VERIFIED_AVAILABLE: 0,
                ConnectorState.POWER_LIMITED: 1,
                ConnectorState.OCCUPIED: 2,
                ConnectorState.UNVERIFIED: 3,
                ConnectorState.AT_RISK: 4,
                ConnectorState.UNAVAILABLE: 5,
            }
            return min(conns, key=lambda c: (order[c.truth_state], -c.effective_kw))

        # Discover charging hubs along the actual road polyline WITHOUT modifying the route
        discoverable_chargers: list[dict[str, Any]] = []
        skipped_traps: list[dict[str, Any]] = []
        total_trapped_avoided_inr = 0.0

        for st in ordered_stations:
            best = best_conn_for_station(st)
            if not best:
                continue
            st_conns = self._station_connectors(st.station_id)
            conn_types = sorted({c.connector_type for c in st_conns})
            max_rated = max((c.rated_kw for c in st_conns), default=60.0)
            if route_polyline and len(route_polyline) >= 2:
                detour_km, along_km = point_to_polyline_metrics(st.lat, st.lon, route_polyline)
            else:
                detour_km, along_km = 0.6, round(st.km_from_origin, 1)
            detour_min = round(max(1.0, (detour_km * 2.0 / 36.0) * 60.0), 0) if detour_km >= 0.4 else 0.0
            sample_quote = compute_charge_quote(st, min(vehicle_max_kw, best.effective_kw), battery_kwh, 50.0)

            discoverable_chargers.append(
                {
                    "station_id": st.station_id,
                    "station_name": st.name,
                    "operator": st.operator,
                    "lat": st.lat,
                    "lon": st.lon,
                    "km_along_route": along_km,
                    "detour_km": detour_km,
                    "detour_minutes": detour_min,
                    "connector_id": best.connector_id,
                    "connector_types": conn_types,
                    "rated_kw": round(max_rated, 0),
                    "effective_kw": round(best.effective_kw, 0),
                    "truth_state": best.truth_state.value,
                    "verified_available": best.truth_state == ConnectorState.VERIFIED_AVAILABLE,
                    "readiness_score": round(best.readiness_score, 0),
                    "verification_signals": dict(best.verification_signals),
                    "app_name": st.app_name,
                    "tariff_inr_per_kwh": st.tariff_inr_per_kwh,
                    "supports_upi_roaming": st.supports_upi_roaming,
                    "min_wallet_preload_inr": st.min_wallet_preload_inr,
                    "est_charge_fare_inr": sample_quote["total_payable_inr"],
                    "amenities": list(st.amenities),
                    "is_preferred": st.station_id in preferred_set,
                    "added_to_route": st.station_id in explicit_set,
                    "google_maps_stop_url": build_google_maps_dir_url(destination=f"{st.lat},{st.lon}"),
                    "source": "chargeproof_network",
                }
            )

            if best.truth_state in {ConnectorState.AT_RISK, ConnectorState.UNAVAILABLE, ConnectorState.UNVERIFIED}:
                skipped_traps.append(
                    {
                        "station_id": st.station_id,
                        "station_name": st.name,
                        "km_from_origin": along_km,
                        "reported_status": best.reported_status,
                        "truth_state": best.truth_state.value,
                        "app_name": st.app_name,
                        "min_wallet_preload_inr": st.min_wallet_preload_inr,
                        "reasons": list(best.reason_codes),
                    }
                )
                if not st.supports_upi_roaming and st.min_wallet_preload_inr > 0:
                    total_trapped_avoided_inr += max(0.0, st.min_wallet_preload_inr - 180.0)

        # Optionally include external Google Places API (New) Search Along Route stations
        for ext in external_chargers or []:
            elat, elon = float(ext["lat"]), float(ext["lon"])
            if any(haversine_km(elat, elon, d["lat"], d["lon"]) < 0.8 for d in discoverable_chargers):
                continue
            detour_km, along_km = (
                point_to_polyline_metrics(elat, elon, route_polyline)
                if route_polyline and len(route_polyline) >= 2
                else (float(ext.get("route_leg_km", 1.5)), 0.0)
            )
            discoverable_chargers.append(
                {
                    "station_id": ext["place_id"],
                    "station_name": ext["name"],
                    "operator": "Google Places EV",
                    "lat": elat,
                    "lon": elon,
                    "km_along_route": along_km,
                    "detour_km": detour_km,
                    "detour_minutes": float(ext.get("route_leg_min", round((detour_km * 2 / 36) * 60))),
                    "connector_id": f"{ext['place_id']}-C1",
                    "connector_types": ext.get("connector_types", ["CCS2"]),
                    "rated_kw": round(float(ext.get("max_kw", 60.0)), 0),
                    "effective_kw": round(float(ext.get("max_kw", 60.0)), 0),
                    "truth_state": ConnectorState.UNVERIFIED.value,
                    "verified_available": False,
                    "readiness_score": 65.0,
                    "verification_signals": {"ocpp_ok": False, "bms_ok": False, "gateway_ok": True, "driver_ok": True},
                    "app_name": "Check On-Site App",
                    "tariff_inr_per_kwh": 20.0,
                    "supports_upi_roaming": True,
                    "min_wallet_preload_inr": 0.0,
                    "est_charge_fare_inr": round(battery_kwh * 0.5 * 20.0 * 1.18, 0),
                    "amenities": [],
                    "is_preferred": False,
                    "added_to_route": ext["place_id"] in explicit_set,
                    "google_maps_stop_url": build_google_maps_dir_url(destination=f"{elat},{elon}"),
                    "source": "google_places_sar",
                }
            )

        discoverable_chargers.sort(key=lambda c: (c["detour_km"] > 12.0, c["km_along_route"], c["detour_km"]))

        # Build stops list:
        # - In explicit user mode (`selected_stop_ids is not None`): ONLY include stations the user explicitly added!
        # - In legacy suggestion mode (`selected_stop_ids is None`): compute candidate stops without modifying UI routes.
        verified_stops: list[dict[str, Any]] = []
        total_fare_inr = 0.0
        total_charge_min = 0.0
        chargeproof_apps_needed: set[str] = set()

        along_km_map: dict[str, float] = {
            d["station_id"]: float(d["km_along_route"]) for d in discoverable_chargers
        }

        def _append_stop_quote(chosen_st: StationInfo, chosen_conn: ConnectorEvidence, cur_km_ref: float, is_first: bool) -> float:
            nonlocal total_fare_inr, total_charge_min, total_trapped_avoided_inr
            st_km = along_km_map.get(chosen_st.station_id, chosen_st.km_from_origin)
            arrival_soc = (
                max(10.0, start_soc - (max(0.0, st_km - cur_km_ref) / full_range_km) * 100.0)
                if is_first
                else max(16.0, target_stop_soc - (max(0.0, st_km - cur_km_ref) / full_range_km) * 100.0)
            )
            delta_pct = max(15.0, target_stop_soc - arrival_soc)
            quote = compute_charge_quote(
                chosen_st,
                min(vehicle_max_kw, chosen_conn.effective_kw),
                battery_kwh,
                delta_pct,
            )
            total_fare_inr += quote["total_payable_inr"]
            total_charge_min += quote["charge_minutes"]
            chargeproof_apps_needed.add(
                "Direct UPI / OCPI Pass" if chosen_st.supports_upi_roaming else chosen_st.app_name
            )
            if not chosen_st.supports_upi_roaming:
                total_trapped_avoided_inr += quote["trapped_wallet_inr"]
            eta_from_start = round(
                (st_km / avg_speed_kph) * 60.0
                + delay_min * (st_km / max(1.0, dist_km)),
                0,
            )
            verified_stops.append(
                {
                    "stop_number": len(verified_stops) + 1,
                    "station_id": chosen_st.station_id,
                    "station_name": chosen_st.name,
                    "connector_id": chosen_conn.connector_id,
                    "lat": chosen_st.lat,
                    "lon": chosen_st.lon,
                    "km_from_origin": round(st_km, 1),
                    "eta_from_start_min": eta_from_start,
                    "arrival_soc_pct": round(arrival_soc, 0),
                    "target_soc_pct": round(arrival_soc + delta_pct, 0),
                    "truth_state": chosen_conn.truth_state.value,
                    "readiness_score": round(chosen_conn.readiness_score, 0),
                    "effective_kw": round(min(vehicle_max_kw, chosen_conn.effective_kw), 0),
                    "verification_signals": chosen_conn.verification_signals,
                    "amenities": list(chosen_st.amenities),
                    "is_preferred": chosen_st.station_id in preferred_set,
                    "google_maps_stop_url": build_google_maps_dir_url(
                        destination=f"{chosen_st.lat},{chosen_st.lon}"
                    ),
                    **quote,
                }
            )
            return st_km

        cur_km = 0.0
        if explicit_mode:
            chosen_ordered = sorted(
                [st for st in ordered_stations if st.station_id in explicit_set],
                key=lambda s: along_km_map.get(s.station_id, s.km_from_origin),
            )
            for st in chosen_ordered:
                best = best_conn_for_station(st)
                if best:
                    cur_km = _append_stop_quote(st, best, cur_km, len(verified_stops) == 0)
        elif current_range_km - reserve_km < dist_km or start_soc < 35.0:
            idx = 0
            while cur_km + (current_range_km - reserve_km) < dist_km or (
                not verified_stops and start_soc < 35.0 and ordered_stations
            ):
                reachable_limit = cur_km + max(15.0, current_range_km - reserve_km)
                candidates = [
                    s for s in ordered_stations if s.km_from_origin > cur_km + 2.0 and s.km_from_origin <= reachable_limit
                ]
                if not candidates:
                    forward = [s for s in ordered_stations if s.km_from_origin > cur_km]
                    candidates = forward[:2]
                if not candidates:
                    break
                scored_cands: list[tuple[float, StationInfo, ConnectorEvidence]] = []
                for s in candidates:
                    c = best_conn_for_station(s)
                    if not c:
                        continue
                    is_healthy = c.truth_state == ConnectorState.VERIFIED_AVAILABLE
                    if c.truth_state not in {ConnectorState.VERIFIED_AVAILABLE, ConnectorState.POWER_LIMITED, ConnectorState.OCCUPIED}:
                        continue
                    pref_bonus = 22.0 if (is_healthy and s.station_id in preferred_set) else 0.0
                    score = (
                        (120.0 if is_healthy else 35.0)
                        + pref_bonus
                        + (18.0 if s.supports_upi_roaming else -12.0)
                        + (s.km_from_origin - cur_km) * 0.45
                        - (s.tariff_inr_per_kwh * 0.8)
                    )
                    scored_cands.append((score, s, c))
                if not scored_cands:
                    break
                scored_cands.sort(key=lambda x: x[0], reverse=True)
                _, chosen_st, chosen_conn = scored_cands[0]
                cur_km = _append_stop_quote(chosen_st, chosen_conn, cur_km, len(verified_stops) == 0)
                current_range_km = (target_stop_soc / 100.0) * full_range_km
                idx += 1
                if idx >= 6 or (dist_km < 60.0 and len(verified_stops) >= 1):
                    break

        # Compute realistic journey charging cost even when user hasn't added any mandatory stops yet
        total_trip_kwh = dist_km / max(2.5, effective_km_per_kwh)
        usable_start_kwh = battery_kwh * max(0.0, (start_soc - 16.0) / 100.0)
        deficit_kwh = max(0.0, total_trip_kwh - usable_start_kwh)
        verified_rates = [d["tariff_inr_per_kwh"] for d in discoverable_chargers if d["verified_available"]]
        avg_rate = sum(verified_rates) / len(verified_rates) if verified_rates else 20.0
        if explicit_mode and verified_stops:
            est_trip_charge_kwh = round(sum(float(s.get("kwh_needed", 0.0)) for s in verified_stops), 1)
            est_trip_fare_inr = round(total_fare_inr, 0)
        else:
            est_trip_charge_kwh = round(deficit_kwh if deficit_kwh > 0 else min(total_trip_kwh, battery_kwh * 0.25), 1)
            est_trip_fare_inr = round(deficit_kwh * avg_rate * (1.0 + GST_RATE), 0) if deficit_kwh > 0 else 0.0
            if explicit_mode and not verified_stops:
                total_fare_inr = est_trip_fare_inr
                est_charge_min_forecast = round((deficit_kwh / max(15.0, min(vehicle_max_kw, 60.0))) * 60.0, 0) if deficit_kwh > 0 else 0.0
                total_charge_min = est_charge_min_forecast

        base_drive_min = (
            float(route_duration_min)
            if route_duration_min and route_duration_min > 0
            else (dist_km / avg_speed_kph) * 60.0
        )
        # Apply time-of-day departure traffic modifier cleanly when user sets departure window
        dep_delay_factor = 1.0
        if departure_offset_min >= 60:
            dep_delay_factor = 0.94
        elif departure_offset_min >= 15:
            dep_delay_factor = 0.97
        effective_delay_min = round(delay_min * dep_delay_factor, 0)
        drive_minutes = round(base_drive_min * dep_delay_factor + effective_delay_min, 0)
        total_trip_minutes = round(drive_minutes + total_charge_min, 0)

        # Compute estimated destination arrival SoC % cleanly from route energy vs selected charging stops
        total_charged_kwh = sum(float(s.get("kwh_needed", 0.0)) for s in verified_stops)
        start_energy_kwh = battery_kwh * (start_soc / 100.0)
        raw_dest_arrival_soc = ((start_energy_kwh + total_charged_kwh - total_trip_kwh) / max(10.0, battery_kwh)) * 100.0
        dest_arrival_soc_pct = round(max(-50.0, min(100.0, raw_dest_arrival_soc)), 0)

        origin_param = f"{origin_coords[0]},{origin_coords[1]}" if origin_coords else f"{origin_name}, India"
        dest_param = f"{dest_coords[0]},{dest_coords[1]}" if dest_coords else f"{dest_name}, India"
        wp_custom_params = [
            f"{w['lat']},{w['lon']}"
            for w in (custom_waypoints or [])
            if w.get("lat") is not None and w.get("lon") is not None
        ]
        waypoints_param = wp_custom_params + [f"{s['lat']},{s['lon']}" for s in verified_stops]
        google_maps_url = build_google_maps_dir_url(
            destination=dest_param,
            origin=origin_param,
            waypoints=waypoints_param,
        )

        est_wallet_waste_without_cp = max(
            round(total_trapped_avoided_inr, 0),
            280.0 if dist_km > 120 else 120.0,
        )
        co2_saved_kg = round(dist_km * PETROL_CO2_KG_PER_KM, 1)

        return {
            "origin": origin_name,
            "destination": dest_name,
            "total_distance_km": dist_km,
            "drive_minutes": drive_minutes,
            "total_trip_minutes": total_trip_minutes,
            "avg_speed_kph": round(avg_speed_kph, 1),
            "traffic_level": self.corridor_conditions.get("traffic_level", "MODERATE"),
            "road_condition": self.corridor_conditions.get("road_condition", "SMOOTH_HIGHWAY"),
            "delay_min": round(delay_min, 0),
            "range_factor": round(range_factor, 2),
            "effective_range_km": round(full_range_km, 0),
            "weather": self.corridor_conditions.get("weather", "Clear"),
            "start_soc": round(start_soc, 0),
            "dest_arrival_soc_pct": dest_arrival_soc_pct,
            "battery_kwh": round(battery_kwh, 1),
            "selected_stop_ids": list(selected_stop_ids or []),
            "pit_stops_count": len(verified_stops),
            "pit_stops": verified_stops,
            "discoverable_chargers": discoverable_chargers,
            "verified_along_route_count": sum(1 for c in discoverable_chargers if c["verified_available"]),
            "skipped_traps": skipped_traps,
            "preferred_stops_used": [s["station_id"] for s in verified_stops if s.get("is_preferred")],
            "estimated_trip_charge_kwh": est_trip_charge_kwh,
            "estimated_charging_fare_inr": est_trip_fare_inr,
            "total_fare_inr": round(total_fare_inr, 0),
            "total_charge_minutes": round(total_charge_min, 0),
            "wallet_waste_avoided_inr": round(est_wallet_waste_without_cp, 0),
            "apps_required": sorted(chargeproof_apps_needed) if chargeproof_apps_needed else ["Direct UPI / OCPI Pass"],
            "co2_saved_kg": co2_saved_kg,
            "google_maps_url": google_maps_url,
            "badge": {
                "title": "Clean Highway Pioneer" if dist_km > 100 else "Zero-Strand Commuter",
                "subtitle": f"Saved ~{co2_saved_kg} kg CO₂ & ₹{int(est_wallet_waste_without_cp)} wallet waste (simulated)",
            },
            "updated_ts": now_ts,
        }

    # ------------------------------------------------------------------
    # Vehicle Geofence + Arrival-Time Feasibility & Rerouting
    # ------------------------------------------------------------------

    def _handle_vehicle_telemetry(
        self, ev: dict[str, Any], event_ts: float, now_ts: float
    ) -> tuple[dict[str, Any] | None, dict[str, Any] | None, dict[str, Any] | None, list[dict[str, Any]]]:
        vid = str(ev["vehicle_id"])
        lat = float(ev["lat"])
        lon = float(ev["lon"])
        speed_kph = float(ev.get("speed_kph", 35.0))
        soc = float(ev["soc"])
        cap_kwh = float(ev.get("battery_capacity_kwh", 60.0))
        target_soc = float(ev.get("target_soc", 80.0))
        veh_max_kw = float(ev.get("vehicle_max_kw", 60.0))
        planned_station_id = ev.get("planned_station_id")
        planned_connector_id = ev.get("planned_connector_id")
        budget_min = float(ev.get("departure_budget_min", 45.0))

        prev_veh = self.vehicles.get(vid)
        prev_geo = prev_veh.inside_geofence_station_id if prev_veh else None
        prev_stage = prev_veh.last_proximity_stage if prev_veh else None
        prev_target_sid = (
            prev_veh.last_decision.get("recommended_station_id")
            if prev_veh and prev_veh.last_decision
            else (prev_veh.planned_station_id if prev_veh else None)
        )

        veh = VehicleState(
            vehicle_id=vid,
            lat=lat,
            lon=lon,
            speed_kph=speed_kph,
            soc=soc,
            battery_capacity_kwh=cap_kwh,
            target_soc=target_soc,
            vehicle_max_kw=veh_max_kw,
            planned_station_id=str(planned_station_id) if planned_station_id else None,
            planned_connector_id=str(planned_connector_id) if planned_connector_id else None,
            eta_minutes=float(ev.get("eta_minutes", 12.0)),
            departure_budget_min=budget_min,
            heading_deg=float(ev.get("heading_deg", 0.0)),
            inside_geofence_station_id=prev_geo,
            last_proximity_stage=prev_stage,
            last_event_ts=event_ts,
        )

        geo_event: dict[str, Any] | None = None
        current_geo: str | None = None
        for st in self.stations.values():
            if haversine_km(lat, lon, st.lat, st.lon) * 1000.0 <= st.geofence_radius_m:
                current_geo = st.station_id
                break
        if current_geo != prev_geo:
            veh.inside_geofence_station_id = current_geo
            geo_event = {
                "vehicle_id": vid,
                "transition": "ENTER" if current_geo else "EXIT",
                "station_id": current_geo or prev_geo,
                "event_ts": event_ts,
            }

        decision = self._evaluate_vehicle_routing(veh, now_ts)
        target_sid = (
            decision.get("recommended_station_id")
            if decision.get("decision") == DecisionType.REROUTE.value
            else (veh.planned_station_id or decision.get("recommended_station_id"))
        )
        target_st = self.stations.get(target_sid) if target_sid else None
        prox_event: dict[str, Any] | None = None

        if target_st:
            dist_km = round(haversine_km(lat, lon, target_st.lat, target_st.lon) * 1.32, 2)
            veh.distance_to_next_stop_km = dist_km
            if not ev.get("suppress_notifications"):
                prox_event = self._maybe_emit_proximity_notification(veh, target_st, dist_km, decision, now_ts)

        veh.last_decision = decision
        self.vehicles[vid] = veh
        self.latest_decisions[vid] = decision
        self.metrics["decisions_emitted"] += 1

        emitted_alerts: list[dict[str, Any]] = []
        if decision["decision"] == DecisionType.REROUTE.value:
            self.metrics["reroutes_triggered"] += 1
            if decision["baseline_would_fail"]:
                self.metrics["baseline_failures_avoided"] += 1
            reroute_key = f"REROUTE:{vid}:{decision['recommended_station_id']}"
            if reroute_key not in self._active_alert_keys and (
                now_ts - self._alert_last_ts.get(reroute_key, 0.0)
            ) >= ALERT_COOLDOWN_SEC:
                self._active_alert_keys.add(reroute_key)
                self._alert_last_ts[reroute_key] = now_ts
                alert = OperationalAlert(
                    alert_id=f"ALT-{vid}-{int(now_ts * 1000) % 10_000_000}",
                    severity="HIGH",
                    entity_type="VEHICLE",
                    entity_id=vid,
                    title=f"Live Reroute: {vid} -> {decision['recommended_station_id']}",
                    message=decision["explanation"],
                    reason_codes=decision["reason_codes"],
                    diagnostic_summary=decision["explanation"],
                    ops_actions=[f"Divert {vid} to {decision['recommended_connector_id']}"],
                    created_ts=now_ts,
                )
                self.alerts.insert(0, alert)
                self.alerts = self.alerts[:100]
                self.metrics["alerts_emitted"] += 1
                emitted_alerts.append(alert.to_dict())

        return decision, geo_event, prox_event, emitted_alerts

    def _maybe_emit_proximity_notification(
        self,
        veh: VehicleState,
        station: StationInfo,
        dist_km: float,
        decision: dict[str, Any],
        now_ts: float,
    ) -> dict[str, Any] | None:
        """Strictly deduplicated, cooldown-protected proximity alert triggered only inside radius."""
        prox_key = f"PROX:{veh.vehicle_id}:{station.station_id}"
        if dist_km > PROX_HYSTERESIS_KM:
            self._active_prox_keys.discard(prox_key)
            if veh.last_proximity_stage is not None:
                veh.last_proximity_stage = None
            return None

        if dist_km > PROX_RADIUS_KM:
            return None

        if prox_key in self._active_prox_keys:
            return None
        last_sent = self._prox_last_ts.get(prox_key, 0.0)
        if last_sent > 0 and (now_ts - last_sent) < PROX_COOLDOWN_SEC:
            return None

        self._active_prox_keys.add(prox_key)
        self._prox_last_ts[prox_key] = now_ts
        veh.last_proximity_stage = "PROXIMITY"

        conns = self._station_connectors(station.station_id)
        rec_cid = decision.get("recommended_connector_id")
        conn = next((c for c in conns if c.connector_id == rec_cid), conns[0] if conns else None)
        truth = conn.truth_state.value if conn else "VERIFIED_AVAILABLE"
        is_degraded = truth in {ConnectorState.AT_RISK.value, ConnectorState.UNAVAILABLE.value}
        eta_min = max(1, round((dist_km / max(24.0, veh.speed_kph)) * 60.0))
        fare = int(round(decision.get("estimated_fare_inr") or 0))
        kw = round(conn.effective_kw if conn else 60.0)
        status_phrase = (
            f"Issue reported — consider another bay"
            if is_degraded
            else f"Ready ({kw} kW verified)"
        )
        notif = {
            "notif_id": f"PROX-{veh.vehicle_id}-{station.station_id}-{int(now_ts * 1000) % 1_000_000}",
            "vehicle_id": veh.vehicle_id,
            "stage": "NEARBY",
            "distance_km": dist_km,
            "eta_minutes": eta_min,
            "station_id": station.station_id,
            "station_name": station.name,
            "connector_id": conn.connector_id if conn else None,
            "truth_state": truth,
            "app_name": station.app_name,
            "est_fare_inr": fare,
            "amenities": list(station.amenities),
            "severity": "CRITICAL" if is_degraded else "INFO",
            "title": f"Approaching {station.name} ({dist_km:.1f} km)",
            "body": (
                f"{dist_km:.1f} km ({eta_min} min) away • {status_phrase} • App: {station.app_name}"
                + (f" • Est. ₹{fare}" if fare > 0 else "")
            ),
            "google_maps_stop_url": build_google_maps_dir_url(destination=f"{station.lat},{station.lon}"),
            "created_ts": now_ts,
        }
        self.proximity_notifications.insert(0, notif)
        self.proximity_notifications = self.proximity_notifications[:20]
        self.metrics["alerts_emitted"] += 1
        return notif

    def _evaluate_vehicle_routing(self, veh: VehicleState, now_ts: float) -> dict[str, Any]:
        req_kwh = max(1.0, veh.battery_capacity_kwh * max(0.0, veh.target_soc - veh.soc) / 100.0)
        range_factor = max(0.65, min(1.15, float(self.corridor_conditions.get("range_factor", 1.0))))
        est_range_km = max(1.0, (veh.soc / 100.0) * veh.battery_capacity_kwh * EFFICIENCY_KM_PER_KWH * range_factor)

        if not self.connectors:
            return {
                "vehicle_id": veh.vehicle_id,
                "decision": DecisionType.HOLD_UNVERIFIED.value,
                "baseline_station_id": veh.planned_station_id,
                "baseline_connector_id": veh.planned_connector_id,
                "baseline_would_fail": False,
                "baseline_failure_reason": None,
                "recommended_station_id": None,
                "recommended_connector_id": None,
                "energy_required_kwh": round(req_kwh, 2),
                "energy_deliverable_kwh": 0.0,
                "feasibility_ratio": 0.0,
                "detour_min": 0.0,
                "estimated_charge_min": 0.0,
                "reason_codes": ["NO_CATALOG_AVAILABLE"],
                "explanation": "Waiting for station catalog stream.",
                "alternatives": [],
                "decision_ts": now_ts,
            }

        baseline_conn = self._pick_baseline_connector(veh)
        baseline_eta = self._estimate_eta_min(veh, baseline_conn.station_id)
        baseline_eval = self._score_candidate(veh, baseline_conn, req_kwh, est_range_km, baseline_eta)

        scored = [self._score_candidate(veh, c, req_kwh, est_range_km, baseline_eta) for c in self.connectors.values()]
        scored.sort(key=lambda c: c["utility_score"], reverse=True)

        best = scored[0]
        baseline_failed = baseline_conn.truth_state in {
            ConnectorState.AT_RISK,
            ConnectorState.UNAVAILABLE,
        } or (
            baseline_conn.truth_state == ConnectorState.POWER_LIMITED and baseline_eval["feasibility_ratio"] < 0.85
        ) or (
            baseline_conn.truth_state == ConnectorState.UNVERIFIED and baseline_conn.readiness_score < 50.0
        )

        if not best["reachable"]:
            decision_type = DecisionType.CRITICAL_LOW_SOC
        elif best["connector_id"] != baseline_conn.connector_id and (
            baseline_failed
            or baseline_conn.truth_state == ConnectorState.UNVERIFIED
            or (best["utility_score"] - baseline_eval["utility_score"] >= 14.0)
        ):
            decision_type = DecisionType.REROUTE
        elif best["truth_state"] == ConnectorState.UNVERIFIED.value:
            decision_type = DecisionType.HOLD_UNVERIFIED
        else:
            decision_type = DecisionType.PROCEED

        reason_codes = list(baseline_conn.reason_codes) if decision_type == DecisionType.REROUTE else list(best["reason_codes"])
        rec_st = self.stations.get(best["station_id"])
        quote = compute_charge_quote(rec_st, best["effective_kw"], veh.battery_capacity_kwh, max(10.0, veh.target_soc - veh.soc)) if rec_st else None

        if decision_type == DecisionType.REROUTE:
            explanation = (
                f"Normal apps route {veh.vehicle_id} to {baseline_conn.connector_id} ('{baseline_conn.reported_status}'), "
                f"but 4-source truth marks it {baseline_conn.truth_state.value}. "
                f"Rerouting to {best['connector_id']} ({best['effective_kw']:.0f} kW verified, "
                f"₹{int(quote['total_payable_inr']) if quote else 0} est. fare via {rec_st.app_name if rec_st else 'UPI'})."
            )
        elif decision_type == DecisionType.CRITICAL_LOW_SOC:
            explanation = f"CRITICAL: {veh.vehicle_id} at {veh.soc:.0f}% SoC needs urgent nearest stall {best['connector_id']}."
        else:
            explanation = f"{best['connector_id']} is {best['truth_state']} ({best['effective_kw']:.0f} kW verified)."

        return {
            "vehicle_id": veh.vehicle_id,
            "decision": decision_type.value,
            "baseline_station_id": baseline_conn.station_id,
            "baseline_connector_id": baseline_conn.connector_id,
            "baseline_reported_status": baseline_conn.reported_status,
            "baseline_truth_state": baseline_conn.truth_state.value,
            "baseline_would_fail": baseline_failed,
            "baseline_failure_reason": baseline_conn.reason_codes[0] if baseline_failed and baseline_conn.reason_codes else None,
            "recommended_station_id": best["station_id"],
            "recommended_connector_id": best["connector_id"],
            "recommended_truth_state": best["truth_state"],
            "recommended_readiness_score": best["readiness_score"],
            "energy_required_kwh": round(req_kwh, 2),
            "energy_deliverable_kwh": best["energy_deliverable_kwh"],
            "feasibility_ratio": best["feasibility_ratio"],
            "detour_min": best["detour_min"],
            "estimated_charge_min": best["estimated_charge_min"],
            "estimated_fare_inr": quote["total_payable_inr"] if quote else 0.0,
            "recommended_app": rec_st.app_name if rec_st else "Direct UPI",
            "reason_codes": reason_codes,
            "explanation": explanation,
            "alternatives": scored[:4],
            "decision_ts": now_ts,
        }

    def _pick_baseline_connector(self, veh: VehicleState) -> ConnectorEvidence:
        if veh.planned_connector_id and veh.planned_connector_id in self.connectors:
            return self.connectors[veh.planned_connector_id]
        if veh.planned_station_id:
            st_conns = self._station_connectors(veh.planned_station_id)
            if st_conns:
                avail = [c for c in st_conns if c.reported_status == "AVAILABLE"]
                return avail[0] if avail else st_conns[0]

        available = [c for c in self.connectors.values() if c.reported_status == "AVAILABLE"]
        pool = available if available else list(self.connectors.values())
        return min(pool, key=lambda c: self._estimate_eta_min(veh, c.station_id))

    def _estimate_eta_min(self, veh: VehicleState, station_id: str) -> float:
        if station_id == veh.planned_station_id and veh.eta_minutes > 0:
            return veh.eta_minutes
        st = self.stations.get(station_id)
        if not st:
            return 15.0
        road_km = haversine_km(veh.lat, veh.lon, st.lat, st.lon) * 1.32
        return max(1.0, (road_km / max(24.0, veh.speed_kph)) * 60.0)

    def _score_candidate(
        self,
        veh: VehicleState,
        conn: ConnectorEvidence,
        req_kwh: float,
        est_range_km: float,
        baseline_eta: float,
    ) -> dict[str, Any]:
        st = self.stations.get(conn.station_id)
        dist_km = haversine_km(veh.lat, veh.lon, st.lat, st.lon) * 1.32 if st else 4.0
        reachable = est_range_km >= dist_km * 1.15
        eta_min = self._estimate_eta_min(veh, conn.station_id)
        detour_min = max(0.0, eta_min - baseline_eta)
        wait_min = conn.expected_release_min if conn.truth_state == ConnectorState.OCCUPIED else 0.0

        usable_kw = min(veh.vehicle_max_kw, max(0.0, conn.effective_kw))
        if conn.truth_state in {ConnectorState.AT_RISK, ConnectorState.UNAVAILABLE}:
            usable_kw = 0.0

        avail_charge_min = max(0.0, veh.departure_budget_min - eta_min - wait_min)
        deliverable_kwh = usable_kw * (avail_charge_min / 60.0)
        feasibility = min(2.0, deliverable_kwh / max(0.5, req_kwh))
        est_charge_min = (req_kwh / max(1.0, usable_kw)) * 60.0 if usable_kw > 0 else 999.0

        state_bonus = {
            ConnectorState.VERIFIED_AVAILABLE: 45.0,
            ConnectorState.OCCUPIED: 12.0 if wait_min <= 8.0 else -15.0,
            ConnectorState.POWER_LIMITED: 15.0 if feasibility >= 1.0 else -25.0,
            ConnectorState.UNVERIFIED: -20.0,
            ConnectorState.AT_RISK: -80.0,
            ConnectorState.UNAVAILABLE: -100.0,
        }[conn.truth_state]

        feasibility_pts = min(32.0, feasibility * 26.0)
        if feasibility < 0.85:
            feasibility_pts -= (0.85 - feasibility) * 55.0
        trust_pts = conn.readiness_score * 0.35
        upi_bonus = 6.0 if (st and st.supports_upi_roaming) else -4.0
        detour_penalty = detour_min * 0.6 + wait_min * 1.1
        reach_penalty = 0.0 if reachable else -90.0

        utility = state_bonus + feasibility_pts + trust_pts + upi_bonus - detour_penalty + reach_penalty
        return {
            "station_id": conn.station_id,
            "station_name": st.name if st else conn.station_id,
            "connector_id": conn.connector_id,
            "truth_state": conn.truth_state.value,
            "reported_status": conn.reported_status,
            "readiness_score": round(conn.readiness_score, 1),
            "effective_kw": round(usable_kw, 1),
            "eta_min": round(eta_min, 1),
            "detour_min": round(detour_min, 1),
            "wait_min": round(wait_min, 1),
            "estimated_charge_min": round(est_charge_min, 1),
            "energy_deliverable_kwh": round(deliverable_kwh, 2),
            "feasibility_ratio": round(feasibility, 2),
            "reachable": reachable,
            "utility_score": round(utility, 2),
            "reason_codes": list(conn.reason_codes),
        }

    def snapshot(self) -> dict[str, Any]:
        now_ts = self.sim_clock_ts or time.time()
        raw_count = self.metrics["raw_events_received"]
        decisions = self.metrics["decisions_emitted"] + self.metrics["alerts_emitted"]
        noise_reduction = max(0.0, (1.0 - (decisions / max(1, raw_count))) * 100.0) if raw_count > 0 else 0.0
        avg_latency = (
            self.metrics["total_latency_ms"] / max(1, self.metrics["events_processed"])
            if self.metrics["events_processed"] > 0
            else 0.0
        )
        state_counts: dict[str, int] = {s.value: 0 for s in ConnectorState}
        for c in self.connectors.values():
            state_counts[c.truth_state.value] += 1

        return {
            "sim_clock_ts": now_ts,
            "stations": [s.to_dict() for s in self.stations.values()],
            "connectors": [
                c.to_readiness_dict(now_ts, self.stations.get(c.station_id)) for c in self.connectors.values()
            ],
            "vehicles": [v.to_dict() for v in self.vehicles.values()],
            "decisions": list(self.latest_decisions.values()),
            "alerts": [a.to_dict() for a in self.alerts[:30]],
            "proximity_notifications": list(self.proximity_notifications[:12]),
            "corridor_conditions": dict(self.corridor_conditions),
            "state_counts": state_counts,
            "metrics": {
                **self.metrics,
                "avg_processing_ms": round(avg_latency, 3),
                "noise_reduction_pct": round(noise_reduction, 1),
            },
        }
