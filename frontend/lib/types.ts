export type TruthState =
  | "VERIFIED_AVAILABLE"
  | "UNVERIFIED"
  | "AT_RISK"
  | "POWER_LIMITED"
  | "OCCUPIED"
  | "UNAVAILABLE";

export interface VerificationSignals {
  ocpp_ok?: boolean;
  bms_ok?: boolean;
  gateway_ok?: boolean;
  driver_ok?: boolean;
  verified_count?: number;
}

export interface StationInfo {
  station_id: string;
  name: string;
  operator: string;
  corridor: string;
  lat: number;
  lon: number;
  geofence_radius_m: number;
  connector_ids: string[];
  km_from_origin: number;
  app_name: string;
  tariff_inr_per_kwh: number;
  gst_included: boolean;
  min_wallet_preload_inr: number;
  supports_upi_roaming: boolean;
  gateway_status: string;
  driver_report_status: string;
  driver_report_note: string;
  amenities?: string[];
}

export interface ConnectorReadiness {
  connector_id: string;
  station_id: string;
  connector_type: string;
  rated_kw: number;
  effective_kw: number;
  reported_status: string;
  truth_state: TruthState;
  readiness_score: number;
  confidence: number;
  heartbeat_age_sec: number | null;
  last_meter_kw: number;
  active_vehicle_id: string | null;
  expected_release_min: number;
  fault_code: string | null;
  recent_attempts_count: number;
  failed_starts_recent: number;
  bms_sessions_count: number;
  bms_mismatch_count: number;
  gateway_status?: string;
  driver_report_status?: string;
  app_name?: string;
  tariff_inr_per_kwh?: number;
  min_wallet_preload_inr?: number;
  supports_upi_roaming?: boolean;
  verification_signals?: VerificationSignals;
  reason_codes: string[];
  diagnostic_summary: string;
  ops_actions: string[];
  updated_ts: number;
}

export interface CorridorInfo {
  corridor_id: string;
  origin: string;
  destination: string;
  origin_lat: number;
  origin_lon: number;
  dest_lat: number;
  dest_lon: number;
  distance_km: number;
}

export interface PitStop {
  stop_number: number;
  station_id: string;
  station_name: string;
  connector_id: string;
  lat: number;
  lon: number;
  km_from_origin: number;
  eta_from_start_min?: number;
  arrival_soc_pct: number;
  target_soc_pct: number;
  truth_state: TruthState;
  readiness_score: number;
  effective_kw: number;
  verification_signals: VerificationSignals;
  amenities?: string[];
  is_preferred?: boolean;
  google_maps_stop_url?: string;
  charge_delta_pct: number;
  kwh_needed: number;
  tariff_inr_per_kwh: number;
  base_fare_inr: number;
  gst_inr: number;
  total_payable_inr: number;
  charge_minutes: number;
  trapped_wallet_inr: number;
  app_name: string;
  supports_upi_roaming: boolean;
  min_wallet_preload_inr: number;
}

export interface DiscoverableCharger {
  station_id: string;
  station_name: string;
  operator: string;
  lat: number;
  lon: number;
  km_along_route: number;
  detour_km: number;
  detour_minutes: number;
  connector_id: string;
  connector_types: string[];
  rated_kw: number;
  effective_kw: number;
  truth_state: TruthState;
  verified_available: boolean;
  readiness_score: number;
  verification_signals: VerificationSignals;
  app_name: string;
  tariff_inr_per_kwh: number;
  supports_upi_roaming: boolean;
  min_wallet_preload_inr: number;
  est_charge_fare_inr: number;
  amenities: string[];
  is_preferred: boolean;
  added_to_route: boolean;
  google_maps_stop_url: string;
  source: string;
}

export interface SkippedTrap {
  station_id: string;
  station_name: string;
  km_from_origin: number;
  reported_status: string;
  truth_state: TruthState;
  app_name: string;
  min_wallet_preload_inr: number;
  reasons: string[];
}

export interface TripPlan {
  origin: string;
  destination: string;
  total_distance_km: number;
  drive_minutes: number;
  total_trip_minutes: number;
  avg_speed_kph: number;
  traffic_level: "CLEAR" | "MODERATE" | "HEAVY" | string;
  road_condition: string;
  delay_min: number;
  range_factor: number;
  effective_range_km: number;
  weather: string;
  start_soc: number;
  dest_arrival_soc_pct?: number;
  battery_kwh: number;
  selected_stop_ids?: string[];
  pit_stops_count: number;
  pit_stops: PitStop[];
  discoverable_chargers?: DiscoverableCharger[];
  verified_along_route_count?: number;
  skipped_traps: SkippedTrap[];
  preferred_stops_used?: string[];
  estimated_trip_charge_kwh?: number;
  estimated_charging_fare_inr?: number;
  total_fare_inr: number;
  total_charge_minutes: number;
  wallet_waste_avoided_inr: number;
  apps_required: string[];
  co2_saved_kg: number;
  google_maps_url: string;
  badge: {
    title: string;
    subtitle: string;
  };
  updated_ts: number;
}

export interface AlternativeCandidate {
  station_id: string;
  station_name: string;
  connector_id: string;
  truth_state: TruthState;
  reported_status: string;
  readiness_score: number;
  effective_kw: number;
  eta_min: number;
  detour_min: number;
  wait_min: number;
  estimated_charge_min: number;
  energy_deliverable_kwh: number;
  feasibility_ratio: number;
  reachable: boolean;
  utility_score: number;
  reason_codes: string[];
}

export interface VehicleDecision {
  vehicle_id: string;
  decision: "PROCEED" | "REROUTE" | "HOLD_UNVERIFIED" | "CRITICAL_LOW_SOC";
  baseline_station_id: string | null;
  baseline_connector_id: string | null;
  baseline_reported_status?: string;
  baseline_truth_state?: TruthState;
  baseline_would_fail: boolean;
  baseline_failure_reason: string | null;
  recommended_station_id: string | null;
  recommended_connector_id: string | null;
  recommended_truth_state?: TruthState;
  recommended_readiness_score?: number;
  energy_required_kwh: number;
  energy_deliverable_kwh: number;
  feasibility_ratio: number;
  detour_min: number;
  estimated_charge_min: number;
  estimated_fare_inr?: number;
  recommended_app?: string;
  reason_codes: string[];
  explanation: string;
  alternatives: AlternativeCandidate[];
  decision_ts: number;
}

export interface VehicleState {
  vehicle_id: string;
  lat: number;
  lon: number;
  speed_kph: number;
  soc: number;
  battery_capacity_kwh: number;
  target_soc: number;
  vehicle_max_kw: number;
  planned_station_id: string | null;
  planned_connector_id: string | null;
  eta_minutes: number;
  departure_budget_min: number;
  heading_deg: number;
  inside_geofence_station_id: string | null;
  last_proximity_stage?: string | null;
  distance_to_next_stop_km?: number | null;
  last_event_ts: number;
  last_decision: VehicleDecision | null;
}

export interface CorridorConditions {
  corridor: string;
  avg_speed_kph: number;
  traffic_level: "CLEAR" | "MODERATE" | "HEAVY" | string;
  road_condition: string;
  delay_min: number;
  range_factor: number;
  weather: string;
  updated_ts: number;
}

export interface OperationalAlert {
  alert_id: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "INFO";
  entity_type: string;
  entity_id: string;
  title: string;
  message: string;
  reason_codes: string[];
  diagnostic_summary: string;
  ops_actions: string[];
  created_ts: number;
}

export interface RouteHistoryItem {
  id: number;
  created_ts: number;
  corridor_id: string;
  origin: string;
  destination: string;
  distance_km: number;
  start_soc: number;
  battery_kwh: number;
  pit_stops_count: number;
  total_fare_inr: number;
  drive_minutes: number;
  google_maps_url: string;
}

export interface StreamFeedItem {
  event_id: string;
  event_type: string;
  entity: string;
  status: string;
  reason?: string | null;
  processing_ms: number;
  ts: number;
}

export interface BenchmarkReport {
  disclaimer: string;
  num_trips: number;
  baseline_stranded_arrivals: number;
  chargeproof_stranded_arrivals: number;
  baseline_stranded_rate_pct: number;
  chargeproof_stranded_rate_pct: number;
  stranded_reduction_pct: number;
  failed_start_detection_recall_pct: number;
  healthy_false_alarm_rate_pct: number;
  readiness_classification_accuracy_pct: number;
  recovery_detection_rate_pct: number;
  mean_decision_latency_ms: number;
  raw_events_processed: number;
  noise_reduction_pct: number;
}

export interface RuntimeState {
  sim_clock_ts: number;
  mode: "local" | "condense";
  sim_running: boolean;
  corridor: CorridorInfo;
  trip_plan: TripPlan;
  stations: StationInfo[];
  connectors: ConnectorReadiness[];
  vehicles: VehicleState[];
  decisions: VehicleDecision[];
  alerts: OperationalAlert[];
  corridor_conditions?: CorridorConditions;
  route_geometry?: [number, number][];
  route_source?: string;
  selected_stop_ids?: string[];
  avoid_highways?: boolean;
  avoid_tolls?: boolean;
  departure_offset_min?: number;
  has_vehicle_specs?: boolean;
  custom_waypoints?: { label: string; lat?: number; lon?: number }[];
  gmaps_api_enabled?: boolean;
  route_history?: RouteHistoryItem[];
  preferred_station_ids?: string[];
  state_counts: Record<TruthState, number>;
  metrics: {
    raw_events_received: number;
    events_processed: number;
    duplicates_dropped: number;
    invalid_events_dropped: number;
    out_of_order_events: number;
    decisions_emitted: number;
    reroutes_triggered: number;
    baseline_failures_avoided: number;
    alerts_emitted: number;
    recoveries_detected: number;
    avg_processing_ms: number;
    noise_reduction_pct: number;
  };
  recent_stream: StreamFeedItem[];
  benchmark: BenchmarkReport | null;
}

export const TRUTH_BADGE_CLASS: Record<TruthState, string> = {
  VERIFIED_AVAILABLE: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  UNVERIFIED: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  AT_RISK: "bg-rose-500/20 text-rose-300 border-rose-500/50",
  POWER_LIMITED: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  OCCUPIED: "bg-sky-500/15 text-sky-300 border-sky-500/40",
  UNAVAILABLE: "bg-zinc-700/40 text-zinc-400 border-zinc-600/50",
};
