"""Zero-dependency schemas and constants for the ChargeProof streaming engine.

Designed with Python stdlib only so it deploys unchanged inside Condense's
Custom Transformation Framework (CTF) runtime and runs identically locally.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from enum import Enum
from typing import Any


class ConnectorState(str, Enum):
    """Reconstructed connector truth states."""

    VERIFIED_AVAILABLE = "VERIFIED_AVAILABLE"
    UNVERIFIED = "UNVERIFIED"
    AT_RISK = "AT_RISK"
    POWER_LIMITED = "POWER_LIMITED"
    OCCUPIED = "OCCUPIED"
    UNAVAILABLE = "UNAVAILABLE"


class DecisionType(str, Enum):
    """Vehicle charging routing decision."""

    PROCEED = "PROCEED"
    REROUTE = "REROUTE"
    HOLD_UNVERIFIED = "HOLD_UNVERIFIED"
    CRITICAL_LOW_SOC = "CRITICAL_LOW_SOC"


VALID_EVENT_TYPES = frozenset(
    {
        "STATION_CATALOG",
        "HEARTBEAT",
        "STATUS_NOTIFICATION",
        "SESSION_EVENT",
        "METER_VALUES",
        "VEHICLE_BMS_SESSION",
        "VEHICLE_TELEMETRY",
        "CPO_GATEWAY_STATUS",
        "DRIVER_REPORT",
        "CORRIDOR_TRAFFIC",
    }
)


@dataclass
class ConnectorEvidence:
    """Rolling 4-source real-time state for one EVSE connector."""

    connector_id: str
    station_id: str
    connector_type: str = "CCS2"
    rated_kw: float = 60.0
    reported_status: str = "AVAILABLE"
    last_status_ts: float = 0.0
    last_heartbeat_ts: float = 0.0
    last_meter_ts: float = 0.0
    last_meter_kw: float = 0.0
    active_session_id: str | None = None
    active_vehicle_id: str | None = None
    active_session_start_ts: float = 0.0
    expected_release_min: float = 0.0
    fault_code: str | None = None
    last_fault_ts: float = 0.0
    last_recovery_ts: float = 0.0
    # Rolling outcome windows
    recent_attempts: list[dict[str, Any]] = field(default_factory=list)
    recent_bms_sessions: list[dict[str, Any]] = field(default_factory=list)
    bms_mismatch_count: int = 0
    observed_kw_ema: float | None = None
    # Source 3 & 4 mirrors synced from station
    gateway_status: str = "ONLINE"
    driver_report_status: str = "WORKING"
    driver_report_ts: float = 0.0
    # Derived output fields
    truth_state: ConnectorState = ConnectorState.UNVERIFIED
    readiness_score: float = 50.0
    confidence: float = 0.3
    effective_kw: float = 60.0
    reason_codes: list[str] = field(default_factory=list)
    verification_signals: dict[str, Any] = field(default_factory=dict)
    diagnostic_summary: str = ""
    ops_actions: list[str] = field(default_factory=list)
    last_event_ts: float = 0.0

    def to_readiness_dict(self, now_ts: float, station: StationInfo | None = None) -> dict[str, Any]:
        """Serialize current readiness view for downstream topics and UI."""
        hb_age = max(0.0, now_ts - self.last_heartbeat_ts) if self.last_heartbeat_ts > 0 else None
        failed_starts = sum(1 for a in self.recent_attempts if not a.get("start_ok", True))
        return {
            "connector_id": self.connector_id,
            "station_id": self.station_id,
            "connector_type": self.connector_type,
            "rated_kw": round(self.rated_kw, 1),
            "effective_kw": round(self.effective_kw, 1),
            "reported_status": self.reported_status,
            "truth_state": self.truth_state.value,
            "readiness_score": round(self.readiness_score, 1),
            "confidence": round(self.confidence, 2),
            "heartbeat_age_sec": round(hb_age, 1) if hb_age is not None else None,
            "last_meter_kw": round(self.last_meter_kw, 1),
            "active_vehicle_id": self.active_vehicle_id,
            "expected_release_min": round(self.expected_release_min, 1),
            "fault_code": self.fault_code,
            "recent_attempts_count": len(self.recent_attempts),
            "failed_starts_recent": failed_starts,
            "bms_sessions_count": len(self.recent_bms_sessions),
            "bms_mismatch_count": self.bms_mismatch_count,
            "gateway_status": station.gateway_status if station else self.gateway_status,
            "driver_report_status": station.driver_report_status if station else self.driver_report_status,
            "app_name": station.app_name if station else "Unified OCPI Pass",
            "tariff_inr_per_kwh": station.tariff_inr_per_kwh if station else 19.0,
            "min_wallet_preload_inr": station.min_wallet_preload_inr if station else 0.0,
            "supports_upi_roaming": station.supports_upi_roaming if station else True,
            "verification_signals": dict(self.verification_signals),
            "reason_codes": list(self.reason_codes),
            "diagnostic_summary": self.diagnostic_summary,
            "ops_actions": list(self.ops_actions),
            "updated_ts": now_ts,
        }


@dataclass
class StationInfo:
    """Charging hub metadata, geofence, CPO app/tariff & multi-source signals."""

    station_id: str
    name: str
    operator: str
    corridor: str
    lat: float
    lon: float
    geofence_radius_m: float = 250.0
    connector_ids: list[str] = field(default_factory=list)
    km_from_origin: float = 0.0
    # Source 3: CPO App, Tariff & Payment Gateway metadata
    app_name: str = "Statiq App"
    tariff_inr_per_kwh: float = 19.5
    gst_included: bool = False
    min_wallet_preload_inr: float = 0.0
    supports_upi_roaming: bool = True
    gateway_status: str = "ONLINE"
    last_gateway_ts: float = 0.0
    # Source 4: Live Driver Bay Check-In
    driver_report_status: str = "WORKING"
    driver_report_note: str = "Verified clean bay & working gun"
    driver_report_ts: float = 0.0
    amenities: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class VehicleState:
    """Latest vehicle telemetry and routing evaluation."""

    vehicle_id: str
    lat: float
    lon: float
    speed_kph: float
    soc: float
    battery_capacity_kwh: float
    target_soc: float
    vehicle_max_kw: float
    planned_station_id: str | None = None
    planned_connector_id: str | None = None
    eta_minutes: float = 15.0
    departure_budget_min: float = 45.0
    heading_deg: float = 0.0
    inside_geofence_station_id: str | None = None
    last_proximity_stage: str | None = None
    distance_to_next_stop_km: float | None = None
    last_event_ts: float = 0.0
    last_decision: dict[str, Any] | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class OperationalAlert:
    """Deduplicated, actionable alert emitted when state degrades or recovers."""

    alert_id: str
    severity: str
    entity_type: str
    entity_id: str
    title: str
    message: str
    reason_codes: list[str]
    diagnostic_summary: str
    ops_actions: list[str]
    created_ts: float

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)
