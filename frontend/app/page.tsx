"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, X, Zap } from "lucide-react";
import { AlertsAndPipelinePanel } from "@/components/AlertsAndPipelinePanel";
import { ChoreographyDock } from "@/components/ChoreographyDock";
import { ConnectorLedger } from "@/components/ConnectorLedger";
import { DirectionsPayload, ExternalRouteSeed } from "@/components/DirectionsPanel";
import { EvaluationPanel } from "@/components/EvaluationPanel";
import { JourneyBar } from "@/components/JourneyBar";
import { MapSidebar, RailNavTab } from "@/components/MapSidebar";
import { LiveNavigationHudState } from "@/components/RoadMap";
import { RouteRequiredEmptyState } from "@/components/RouteRequiredEmptyState";
import { SearchCategory } from "@/components/SearchPanel";
import { StationInspectorCard } from "@/components/StationInspectorCard";
import {
  buildPolylineMetrics,
  interpolateAlongPolylineWithBearing,
} from "@/lib/range";
import { DiscoverableCharger, RouteHistoryItem, RuntimeState } from "@/lib/types";

const RoadMap = dynamic(() => import("@/components/RoadMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#0a101d] text-xs text-zinc-400">
      Loading interactive EV map…
    </div>
  ),
});

const DemoModeWorkspace = dynamic(
  () => import("@/components/DemoModeWorkspace").then((m) => m.DemoModeWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950 text-xs text-zinc-400">
        Loading Interactive Demo Mode…
      </div>
    ),
  }
);

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://127.0.0.1:8008";
const WS_BASE = API_BASE.replace(/^http/, "ws");

function formatDuration(totalMin?: number): string {
  const m = Math.max(0, Math.round(totalMin ?? 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

export default function HomePage() {
  const [state, setState] = useState<RuntimeState | null>(null);
  const [hasPlannedRoute, setHasPlannedRoute] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [runningEval, setRunningEval] = useState(false);

  // Apple-Maps-style Sidebar Navigation & Drawer
  const [activeNav, setActiveNav] = useState<RailNavTab>("directions");
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchCategory, setSearchCategory] = useState<SearchCategory | null>(null);
  const [externalRouteSeed, setExternalRouteSeed] = useState<ExternalRouteSeed | null>(null);

  // Route & Pick controls
  const [toast, setToast] = useState<string | null>(null);
  const [autoMapsPopup, setAutoMapsPopup] = useState(false);
  const [showGmapsModal, setShowGmapsModal] = useState(false);
  const [avoidHighways, setAvoidHighways] = useState(false);
  const [avoidTolls, setAvoidTolls] = useState(false);
  const [originAccuracyM, setOriginAccuracyM] = useState<number | null>(null);
  const [pickingOnMap, setPickingOnMap] = useState<"origin" | "dest" | null>(null);
  const [pickedOrigin, setPickedOrigin] = useState<{ label: string; lat: number; lon: number } | null>(null);
  const [pickedDest, setPickedDest] = useState<{ label: string; lat: number; lon: number } | null>(null);

  // Live Simulated Route Tracking State
  const [navActive, setNavActive] = useState(false);
  const [navPaused, setNavPaused] = useState(false);
  const [navArrived, setNavArrived] = useState(false);
  const [navDistanceKm, setNavDistanceKm] = useState(0);
  const [navSimSoc, setNavSimSoc] = useState(60);
  const [navMultiplier, setNavMultiplier] = useState(1);
  const [navCharging, setNavCharging] = useState<LiveNavigationHudState["chargingAt"]>(null);
  const [navUpcomingCharger, setNavUpcomingCharger] = useState<{
    charger: DiscoverableCharger;
    distKm: number;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedStopStatesRef = useRef<Map<string, string>>(new Map());
  const alertedNavStationsRef = useRef<Set<string>>(new Set());
  const chargedStopIdsRef = useRef<Set<string>>(new Set());
  const stopReqSeqRef = useRef<number>(0);
  const pendingStopsRef = useRef<string[] | null>(null);
  const navKmRef = useRef<number>(0);
  const navSocRef = useRef<number>(60);
  const navChargingRef = useRef<{
    charger: DiscoverableCharger;
    elapsedMs: number;
    durationMs: number;
    startSoc: number;
    targetSoc: number;
    kwhTarget: number;
    fareTarget: number;
  } | null>(null);
  const lastVehicleMaxKwRef = useRef<number | undefined>(undefined);
  const lastWaypointsRef = useRef<{ label: string; lat?: number; lon?: number }[]>([]);
  const lastDepartureMinRef = useRef<number>(0);

  const applyPendingStopsOverlay = useCallback((incoming: RuntimeState): RuntimeState => {
    const pending = pendingStopsRef.current;
    if (!pending) return incoming;
    const stopSet = new Set(pending);
    return {
      ...incoming,
      selected_stop_ids: pending,
      trip_plan: {
        ...incoming.trip_plan,
        discoverable_chargers: (incoming.trip_plan.discoverable_chargers ?? []).map((ch) => ({
          ...ch,
          added_to_route: stopSet.has(ch.station_id),
        })),
      },
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4500);
  }, []);

  const checkSelectedStopTransitions = useCallback(
    (nextState: RuntimeState, notify: boolean) => {
      const selected = new Set(nextState.selected_stop_ids ?? []);
      const chargers = nextState.trip_plan?.discoverable_chargers ?? [];
      for (const sid of selected) {
        const ch = chargers.find((c) => c.station_id === sid);
        if (!ch) continue;
        const prev = selectedStopStatesRef.current.get(sid);
        if (
          notify &&
          prev &&
          prev !== ch.truth_state &&
          (ch.truth_state === "AT_RISK" || ch.truth_state === "UNAVAILABLE")
        ) {
          showToast(
            `Alert: Added stop ${ch.station_name} changed status to ${ch.truth_state.replaceAll("_", " ")}`
          );
        }
        selectedStopStatesRef.current.set(sid, ch.truth_state);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!showGmapsModal) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowGmapsModal(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [showGmapsModal]);

  useEffect(() => {
    let closed = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const loadInitial = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/state`, { cache: "no-store" });
        if (!res.ok) throw new Error(`API ${res.status}`);
        const data: RuntimeState = await res.json();
        if (!closed) {
          const merged = applyPendingStopsOverlay(data);
          setState(merged);
          checkSelectedStopTransitions(merged, false);
          setErrorMsg(null);
        }
      } catch {
        if (!closed) setErrorMsg("Backend unavailable — start FastAPI on port 8008.");
      }
    };

    void loadInitial();

    const connect = () => {
      if (closed) return;
      try {
        const ws = new WebSocket(`${WS_BASE}/ws/live`);
        wsRef.current = ws;
        ws.onopen = () => setErrorMsg(null);
        ws.onmessage = (evt) => {
          try {
            const parsed = JSON.parse(evt.data);
            if (parsed.type === "state" && parsed.data) {
              const merged = applyPendingStopsOverlay(parsed.data);
              setState(merged);
              checkSelectedStopTransitions(merged, true);
            }
          } catch {
            // ignore malformed frame
          }
        };
        ws.onclose = () => {
          if (!closed) retryTimer = setTimeout(connect, 2500);
        };
      } catch {
        // reconnect handles retries
      }
    };

    connect();
    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      wsRef.current?.close();
    };
  }, [applyPendingStopsOverlay, checkSelectedStopTransitions]);

  const stopNavigation = useCallback(() => {
    chargedStopIdsRef.current.clear();
    navChargingRef.current = null;
    navKmRef.current = 0;
    setNavCharging(null);
    setNavActive(false);
    setNavPaused(false);
    setNavArrived(false);
    setNavUpcomingCharger(null);
  }, []);

  const handlePlanRoute = async (payload: DirectionsPayload): Promise<boolean> => {
    setLoadingRoute(true);
    setPickingOnMap(null);
    stopNavigation();
    pendingStopsRef.current = null;
    setOriginAccuracyM(payload.originAccuracyM ?? null);
    lastVehicleMaxKwRef.current = payload.vehicleMaxKw;
    lastWaypointsRef.current = payload.waypoints;
    lastDepartureMinRef.current = payload.departureOffsetMin;
    setAvoidHighways(payload.avoidHighways);
    setAvoidTolls(payload.avoidTolls);

    try {
      const res = await fetch(`${API_BASE}/api/corridor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: payload.origin,
          destination: payload.destination,
          origin_lat: payload.originLat,
          origin_lon: payload.originLon,
          dest_lat: payload.destLat,
          dest_lon: payload.destLon,
          start_soc: payload.startSoc ?? null,
          battery_kwh: payload.batteryKwh ?? null,
          vehicle_max_kw: payload.vehicleMaxKw ?? null,
          has_vehicle_specs: payload.hasVehicleSpecs,
          avoid_highways: payload.avoidHighways,
          avoid_tolls: payload.avoidTolls,
          departure_offset_min: payload.departureOffsetMin,
          waypoints: payload.waypoints,
          selected_stop_ids: [],
        }),
      });
      if (res.ok) {
        const resp = await res.json();
        if (resp.state) {
          setState(resp.state);
          setHasPlannedRoute(true);
          selectedStopStatesRef.current.clear();
          setSelectedStationId(
            resp.state.trip_plan?.discoverable_chargers?.[0]?.station_id ??
              resp.state.stations?.[0]?.station_id ??
              "ST-01"
          );
          showToast(
            `Route calculated: ${resp.state.corridor.origin} → ${resp.state.corridor.destination} (${resp.state.corridor.distance_km} km)`
          );
          if (autoMapsPopup) setShowGmapsModal(true);
          return true;
        }
      }
      showToast("Could not compute route — verify places or backend.");
      return false;
    } finally {
      setLoadingRoute(false);
    }
  };

  const handleSelectPreset = async (
    corridorId: string,
    startSoc?: number,
    batteryKwh?: number,
    vehicleMaxKw?: number,
    avoidHwy?: boolean,
    avoidToll?: boolean,
    departureOffsetMin?: number,
    hasVehicleSpecs?: boolean
  ): Promise<boolean> => {
    setLoadingRoute(true);
    setPickingOnMap(null);
    stopNavigation();
    pendingStopsRef.current = null;
    setOriginAccuracyM(null);
    lastVehicleMaxKwRef.current = vehicleMaxKw;
    lastWaypointsRef.current = [];
    const nextDepMin = departureOffsetMin ?? lastDepartureMinRef.current;
    lastDepartureMinRef.current = nextDepMin;
    const nextHwy = avoidHwy ?? avoidHighways;
    const nextToll = avoidToll ?? avoidTolls;
    const resolvedHasSpecs =
      hasVehicleSpecs ?? (startSoc !== undefined || batteryKwh !== undefined);
    setAvoidHighways(nextHwy);
    setAvoidTolls(nextToll);

    try {
      const res = await fetch(`${API_BASE}/api/corridor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          corridor_id: corridorId,
          start_soc: startSoc ?? null,
          battery_kwh: batteryKwh ?? null,
          vehicle_max_kw: vehicleMaxKw ?? null,
          has_vehicle_specs: resolvedHasSpecs,
          avoid_highways: nextHwy,
          avoid_tolls: nextToll,
          departure_offset_min: nextDepMin,
          selected_stop_ids: [],
        }),
      });
      if (res.ok) {
        const resp = await res.json();
        if (resp.state) {
          setState(resp.state);
          setHasPlannedRoute(true);
          selectedStopStatesRef.current.clear();
          setSelectedStationId(
            resp.state.trip_plan?.discoverable_chargers?.[0]?.station_id ??
              resp.state.stations?.[0]?.station_id ??
              "ST-01"
          );
          showToast(
            `Route ready: ${resp.state.corridor.origin} → ${resp.state.corridor.destination}`
          );
          if (autoMapsPopup) setShowGmapsModal(true);
          return true;
        }
      }
      return false;
    } finally {
      setLoadingRoute(false);
    }
  };

  const handleSelectRecentRoute = async (item: RouteHistoryItem) => {
    setActiveNav("directions");
    setDrawerOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setExternalRouteSeed((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      origin: item.origin,
      destination: item.destination,
      startSoc: item.start_soc,
      batteryKwh: item.battery_kwh,
      vehicleMaxKw: lastVehicleMaxKwRef.current,
      collapseToSummary: true,
    }));
    await handlePlanRoute({
      origin: item.origin,
      destination: item.destination,
      startSoc: item.start_soc,
      batteryKwh: item.battery_kwh,
      vehicleMaxKw: lastVehicleMaxKwRef.current,
      hasVehicleSpecs: true,
      avoidHighways,
      avoidTolls,
      waypoints: [],
      departureOffsetLabel: "Now",
      departureOffsetMin: 0,
    });
  };

  const handlePlanDestinationFromSearch = (name: string, lat?: number, lon?: number) => {
    setActiveNav("directions");
    setDrawerOpen(true);
    if (lat !== undefined && lon !== undefined) {
      setPickedDest({ label: name, lat, lon });
    } else {
      setExternalRouteSeed((prev) => ({
        seq: (prev?.seq ?? 0) + 1,
        destination: name,
        collapseToSummary: false,
      }));
    }
    showToast(`Destination set to ${name} — enter origin to plan route`);
  };

  const handleToggleRouteStop = async (stationId: string) => {
    const currentIds = pendingStopsRef.current ?? state?.selected_stop_ids ?? [];
    const exists = currentIds.includes(stationId);
    const nextIds = exists
      ? currentIds.filter((id) => id !== stationId)
      : [...currentIds, stationId];

    pendingStopsRef.current = nextIds;
    const reqSeq = ++stopReqSeqRef.current;

    // Optimistic immediate recalculation (<5ms UI response)
    setState((prev) => {
      if (!prev) return prev;
      const stopSet = new Set(nextIds);
      const chargers = (prev.trip_plan.discoverable_chargers ?? []).map((c) => ({
        ...c,
        added_to_route: stopSet.has(c.station_id),
      }));
      const selectedChargers = chargers
        .filter((c) => stopSet.has(c.station_id))
        .sort((a, b) => a.km_along_route - b.km_along_route);

      const batteryKwh = Math.max(12, prev.trip_plan.battery_kwh || 40);
      const startSoc = prev.trip_plan.start_soc || 75;
      const targetStopSoc = 80;
      const fullRange = Math.max(100, prev.trip_plan.effective_range_km || batteryKwh * 6.2);
      const avgSpeed = Math.max(30, prev.trip_plan.avg_speed_kph || 64);

      let curKm = 0;
      let totalFare = 0;
      let totalKwh = 0;
      let totalChargeMin = 0;

      const pitStops = selectedChargers.map((ch, idx) => {
        const stKm = ch.km_along_route;
        const arrivalSoc =
          idx === 0
            ? Math.max(10, startSoc - (Math.max(0, stKm - curKm) / fullRange) * 100)
            : Math.max(16, targetStopSoc - (Math.max(0, stKm - curKm) / fullRange) * 100);
        curKm = stKm;
        const deltaPct = Math.max(15, targetStopSoc - arrivalSoc);
        const kwhNeeded = Math.round(batteryKwh * (deltaPct / 100) * 10) / 10;
        const baseFare = Math.round(kwhNeeded * ch.tariff_inr_per_kwh);
        const gstInr = Math.round(baseFare * 0.18);
        const payable = baseFare + gstInr;
        const chargeMin = Math.max(
          5,
          Math.round((kwhNeeded / Math.max(15, ch.effective_kw || 50)) * 60 + 3)
        );
        totalFare += payable;
        totalKwh += kwhNeeded;
        totalChargeMin += chargeMin;
        return {
          stop_number: idx + 1,
          station_id: ch.station_id,
          station_name: ch.station_name,
          connector_id: ch.connector_id,
          lat: ch.lat,
          lon: ch.lon,
          km_from_origin: Math.round(stKm * 10) / 10,
          eta_from_start_min: Math.round((stKm / avgSpeed) * 60),
          arrival_soc_pct: Math.round(arrivalSoc),
          target_soc_pct: Math.round(arrivalSoc + deltaPct),
          truth_state: ch.truth_state,
          readiness_score: ch.readiness_score,
          effective_kw: ch.effective_kw,
          verification_signals: ch.verification_signals,
          amenities: ch.amenities,
          is_preferred: ch.is_preferred,
          google_maps_stop_url: ch.google_maps_stop_url,
          charge_delta_pct: Math.round(deltaPct),
          kwh_needed: kwhNeeded,
          tariff_inr_per_kwh: ch.tariff_inr_per_kwh,
          base_fare_inr: baseFare,
          gst_inr: gstInr,
          total_payable_inr: payable,
          charge_minutes: chargeMin,
          trapped_wallet_inr: ch.supports_upi_roaming ? 0 : ch.min_wallet_preload_inr,
          app_name: ch.app_name,
          supports_upi_roaming: ch.supports_upi_roaming,
          min_wallet_preload_inr: ch.min_wallet_preload_inr,
        };
      });

      if (pitStops.length === 0) {
        const distKm = Math.max(1, prev.corridor.distance_km || 0);
        const usableStart = batteryKwh * Math.max(0, (startSoc - 16) / 100);
        const totalTripKwh = distKm / 6.2;
        const deficitKwh = Math.max(0, totalTripKwh - usableStart);
        const verifiedRates = chargers
          .filter((d) => d.verified_available)
          .map((d) => d.tariff_inr_per_kwh);
        const avgRate = verifiedRates.length
          ? verifiedRates.reduce((a, b) => a + b, 0) / verifiedRates.length
          : 20;
        totalFare = deficitKwh > 0 ? Math.round(deficitKwh * avgRate * 1.18) : 0;
        totalKwh =
          deficitKwh > 0
            ? Math.round(deficitKwh * 10) / 10
            : Math.round(Math.min(totalTripKwh, batteryKwh * 0.25) * 10) / 10;
      }

      return {
        ...prev,
        selected_stop_ids: nextIds,
        trip_plan: {
          ...prev.trip_plan,
          discoverable_chargers: chargers,
          pit_stops: pitStops,
          pit_stops_count: pitStops.length,
          estimated_charging_fare_inr: Math.round(totalFare),
          total_fare_inr: Math.round(totalFare),
          estimated_trip_charge_kwh: Math.round(totalKwh * 10) / 10,
          total_charge_minutes: Math.round(totalChargeMin),
          total_trip_minutes: Math.round(
            (prev.trip_plan.drive_minutes || 0) + totalChargeMin
          ),
        },
      };
    });

    showToast(
      exists
        ? `Cancelled stop ${stationId} from route`
        : `Added ${stationId} to route — EV will stop & charge there`
    );

    try {
      const res = await fetch(`${API_BASE}/api/route/stops`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selected_stop_ids: nextIds }),
      });
      if (reqSeq === stopReqSeqRef.current) {
        pendingStopsRef.current = null;
        if (res.ok) {
          const payload = await res.json();
          if (payload.state) setState(payload.state);
        }
      }
    } catch {
      if (reqSeq === stopReqSeqRef.current) {
        pendingStopsRef.current = null;
      }
    }
  };

  const handleTogglePreferred = async (stationId: string) => {
    const res = await fetch(`${API_BASE}/api/trip/preferences`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toggle_station_id: stationId }),
    });
    if (res.ok) {
      const payload = await res.json();
      if (payload.state) {
        setState(payload.state);
        const isPref = (payload.preferred_station_ids ?? []).includes(stationId);
        showToast(
          isPref ? `Saved ${stationId} as preferred charger` : `Removed ${stationId} from saved chargers`
        );
      }
    }
  };

  const handleSaveGmapsKey = async (apiKey: string) => {
    const res = await fetch(`${API_BASE}/api/config/gmaps-key`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey }),
    });
    if (res.ok) {
      const payload = await res.json();
      if (payload.state) setState(payload.state);
      showToast(
        payload.gmaps_api_enabled
          ? "Google Routes & Places Search Along Route active"
          : "Google API key cleared"
      );
    }
  };

  const handleMapPick = async (target: "origin" | "dest", lat: number, lon: number) => {
    setPickingOnMap(null);
    let label = `Pinned (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
    try {
      const res = await fetch(`${API_BASE}/api/location/reverse?lat=${lat}&lon=${lon}`);
      if (res.ok) {
        const data = await res.json();
        if (data.label) label = data.label;
      }
    } catch {
      // keep coord fallback
    }
    if (target === "origin") {
      setOriginAccuracyM(null);
      setPickedOrigin({ label, lat, lon });
      showToast(`Start (A) pinned: ${label}`);
    } else {
      setPickedDest({ label, lat, lon });
      showToast(`Destination (B) pinned: ${label}`);
    }

    if (hasPlannedRoute && state) {
      const hasSpecs = state.has_vehicle_specs ?? false;
      await handlePlanRoute({
        origin: target === "origin" ? label : state.corridor.origin,
        destination: target === "dest" ? label : state.corridor.destination,
        originLat: target === "origin" ? lat : state.corridor.origin_lat,
        originLon: target === "origin" ? lon : state.corridor.origin_lon,
        destLat: target === "dest" ? lat : state.corridor.dest_lat,
        destLon: target === "dest" ? lon : state.corridor.dest_lon,
        originAccuracyM: null,
        startSoc: hasSpecs ? state.trip_plan.start_soc : undefined,
        batteryKwh: hasSpecs ? state.trip_plan.battery_kwh : undefined,
        vehicleMaxKw: hasSpecs ? lastVehicleMaxKwRef.current : undefined,
        hasVehicleSpecs: hasSpecs,
        avoidHighways,
        avoidTolls,
        waypoints: lastWaypointsRef.current,
        departureOffsetLabel: "Now",
        departureOffsetMin: lastDepartureMinRef.current,
      });
    }
  };

  const handleInjectScenario = async (name: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/scenario/${name}`, { method: "POST" });
      if (res.ok) {
        const payload = await res.json();
        if (payload.state) setState(applyPendingStopsOverlay(payload.state));
        showToast(
          name === "recovery"
            ? "Corridor chargers recovered to healthy telemetry"
            : "Injected live fault telemetry into OCPP stream"
        );
      }
    } catch {
      showToast("Failed to inject OCPP telemetry scenario");
    }
  };

  const handleRunBenchmark = async () => {
    setRunningEval(true);
    try {
      const res = await fetch(`${API_BASE}/api/evaluate?trips=200`, { method: "POST" });
      if (res.ok) {
        const report = await res.json();
        setState((prev) => (prev ? { ...prev, benchmark: report } : prev));
      }
    } finally {
      setRunningEval(false);
    }
  };

  // =========================================================================
  // SIMULATED REAL-TIME VEHICLE TRACKING ALONG POLYLINE
  // =========================================================================
  const polyInfo = useMemo(() => {
    if (!state) return { pts: [] as [number, number][], cum: [0], totalKm: 1 };
    const geom = state.route_geometry ?? [];
    const pts: [number, number][] =
      geom.length >= 2
        ? geom
        : [
            [state.corridor.origin_lat, state.corridor.origin_lon],
            [state.corridor.dest_lat, state.corridor.dest_lon],
          ];
    return { pts, ...buildPolylineMetrics(pts) };
  }, [state]);

  const totalRouteKm = Math.max(state?.corridor.distance_km || polyInfo.totalKm, 1);
  const simSpeedKph = Math.max(30, state?.trip_plan.avg_speed_kph || 64);

  const startNavigation = useCallback(() => {
    if (!state || !hasPlannedRoute) return;
    alertedNavStationsRef.current.clear();
    chargedStopIdsRef.current.clear();
    navChargingRef.current = null;
    navKmRef.current = 0;
    const initSoc = state.trip_plan.start_soc || 75;
    navSocRef.current = initSoc;
    setNavCharging(null);
    setNavDistanceKm(0);
    setNavSimSoc(initSoc);
    setNavArrived(false);
    setNavPaused(false);
    setNavUpcomingCharger(null);
    setNavActive(true);
    showToast(`Live EV navigation started: ${state.corridor.origin} → ${state.corridor.destination}`);
  }, [state, hasPlannedRoute, showToast]);

  const completeChargingNow = useCallback(() => {
    const activeCharge = navChargingRef.current;
    if (!activeCharge) return;
    chargedStopIdsRef.current.add(activeCharge.charger.station_id);
    navSocRef.current = activeCharge.targetSoc;
    setNavSimSoc(activeCharge.targetSoc);
    navChargingRef.current = null;
    setNavCharging(null);
    showToast(
      `Charging complete at ${activeCharge.charger.station_name} — resuming drive`
    );
  }, [showToast]);

  const discoverableChargers = useMemo(
    () => state?.trip_plan?.discoverable_chargers ?? [],
    [state]
  );

  const selectedStopIds = useMemo(
    () => state?.selected_stop_ids ?? [],
    [state?.selected_stop_ids]
  );

  useEffect(() => {
    if (!navActive || navPaused || navArrived || !state) return;

    const tickMs = 50;
    const effectiveRangeKm = Math.max(110, state.trip_plan.effective_range_km || 300);
    const batteryKwh = Math.max(15, state.trip_plan.battery_kwh || 40);
    const targetStopSoc = 80;
    const stopSet = new Set(selectedStopIds);

    const timer = setInterval(() => {
      // 1. If currently stopped & charging at a scheduled station, advance the ~6s charging cycle calmly
      const curCharge = navChargingRef.current;
      if (curCharge) {
        const nextElapsed = Math.min(
          curCharge.durationMs,
          curCharge.elapsedMs + tickMs * (navMultiplier >= 5 ? 1.5 : 1)
        );
        const progress = nextElapsed / curCharge.durationMs;
        const socNow =
          curCharge.startSoc + (curCharge.targetSoc - curCharge.startSoc) * progress;
        navSocRef.current = socNow;
        setNavSimSoc(socNow);

        if (nextElapsed >= curCharge.durationMs) {
          chargedStopIdsRef.current.add(curCharge.charger.station_id);
          navChargingRef.current = null;
          setNavCharging(null);
          showToast(
            `Charged +${curCharge.kwhTarget.toFixed(1)} kWh at ${curCharge.charger.station_name} (₹${Math.round(curCharge.fareTarget)}) — resuming`
          );
        } else {
          curCharge.elapsedMs = nextElapsed;
          setNavCharging({
            charger: curCharge.charger,
            progressPct: progress * 100,
            kwhAdded: curCharge.kwhTarget * progress,
            fareInr: curCharge.fareTarget * progress,
            targetSoc: curCharge.targetSoc,
            remainingSec: Math.max(0, (curCharge.durationMs - nextElapsed) / 1000),
          });
        }
        return;
      }

      // 2. Smooth 20 FPS movement along polyline (~0.23 km/s at 1x calm pace)
      const kmStep = (simSpeedKph / 60) * 0.22 * (tickMs / 1000) * navMultiplier;
      const prevKm = navKmRef.current;
      let nextKm = Math.min(totalRouteKm, prevKm + kmStep);

      // Check if vehicle reaches any added stop along route
      const addedStops = discoverableChargers
        .filter(
          (ch) =>
            stopSet.has(ch.station_id) && !chargedStopIdsRef.current.has(ch.station_id)
        )
        .sort((a, b) => a.km_along_route - b.km_along_route);

      const hitStop = addedStops.find(
        (st) => st.km_along_route >= prevKm - 0.12 && st.km_along_route <= nextKm + 0.12
      );

      if (hitStop) {
        nextKm = Math.min(totalRouteKm, Math.max(prevKm, hitStop.km_along_route));
        navKmRef.current = nextKm;
        setNavDistanceKm(nextKm);
        const stopSoc = Math.max(
          6,
          navSocRef.current - ((nextKm - prevKm) / effectiveRangeKm) * 100
        );
        navSocRef.current = stopSoc;
        setNavSimSoc(stopSoc);

        const targetSoc = Math.max(Math.round(stopSoc + 15), targetStopSoc);
        const kwhTarget = Math.max(
          2.5,
          ((targetSoc - stopSoc) / 100) * batteryKwh
        );
        const fareTarget = kwhTarget * hitStop.tariff_inr_per_kwh * 1.18;
        navChargingRef.current = {
          charger: hitStop,
          elapsedMs: 0,
          durationMs: 6000,
          startSoc: stopSoc,
          targetSoc,
          kwhTarget,
          fareTarget,
        };
        setNavCharging({
          charger: hitStop,
          progressPct: 0,
          kwhAdded: 0,
          fareInr: 0,
          targetSoc,
          remainingSec: 6,
        });
        setNavUpcomingCharger(null);
        showToast(
          `Arrived at ${hitStop.station_name} — stopping to charge (${hitStop.effective_kw} kW)`
        );
        return;
      }

      const deltaKm = nextKm - prevKm;
      navKmRef.current = nextKm;
      setNavDistanceKm(nextKm);

      const nextSoc = Math.max(4, navSocRef.current - (deltaKm / effectiveRangeKm) * 100);
      navSocRef.current = nextSoc;
      setNavSimSoc(nextSoc);

      // Upcoming verified charger alert within 10 km ahead (fires once per charger)
      const upcoming = discoverableChargers.find(
        (ch) =>
          !alertedNavStationsRef.current.has(ch.station_id) &&
          ch.km_along_route >= nextKm &&
          ch.km_along_route - nextKm <= 10.0 &&
          (ch.verified_available || ch.added_to_route)
      );
      if (upcoming) {
        alertedNavStationsRef.current.add(upcoming.station_id);
        setNavUpcomingCharger({
          charger: upcoming,
          distKm: Math.max(0.2, upcoming.km_along_route - nextKm),
        });
      }

      if (nextKm >= totalRouteKm) {
        setNavArrived(true);
      }
    }, tickMs);

    return () => clearInterval(timer);
  }, [
    navActive,
    navPaused,
    navArrived,
    navMultiplier,
    simSpeedKph,
    totalRouteKm,
    state,
    discoverableChargers,
    selectedStopIds,
    showToast,
  ]);

  const navInterp = useMemo(() => {
    if (!navActive || polyInfo.pts.length < 2) {
      return { position: null as [number, number] | null, headingDeg: 0 };
    }
    const ratio = Math.min(1, Math.max(0, navDistanceKm / totalRouteKm));
    return interpolateAlongPolylineWithBearing(
      polyInfo.pts,
      polyInfo.cum,
      ratio * polyInfo.totalKm
    );
  }, [navActive, polyInfo, navDistanceKm, totalRouteKm]);

  const navRemainingKm = Math.max(0, totalRouteKm - navDistanceKm);
  const navEtaMinutes = navArrived ? 0 : (navRemainingKm / simSpeedKph) * 60;

  const navState: LiveNavigationHudState = {
    active: navActive,
    paused: navPaused,
    arrived: navArrived,
    chargingAt: navCharging,
    vehiclePos: navInterp.position,
    headingDeg: navInterp.headingDeg,
    simSoc: navSimSoc,
    distanceCoveredKm: navDistanceKm,
    remainingKm: navRemainingKm,
    etaMinutes: navEtaMinutes,
    speedKph: navCharging ? 0 : simSpeedKph,
    multiplier: navMultiplier,
    upcomingCharger: navUpcomingCharger,
  };

  const activeStation =
    state?.stations.find((s) => s.station_id === selectedStationId) ?? null;
  const activeDiscoverable =
    discoverableChargers.find((c) => c.station_id === selectedStationId) ?? null;

  const handleSelectNav = (tab: RailNavTab) => {
    if (tab === activeNav && (tab === "search" || tab === "directions")) {
      setDrawerOpen((o) => !o);
      return;
    }
    setActiveNav(tab);
    if (tab === "search" || tab === "directions") {
      setDrawerOpen(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const isMapWorkspace = activeNav === "search" || activeNav === "directions";

  return (
    <div className="min-h-screen bg-[#050811] text-zinc-100">
      {/* TOAST */}
      {toast && (
        <div className="fixed inset-x-3 bottom-20 z-[1100] rounded-xl border border-emerald-400/60 bg-[#0a101d]/95 px-4 py-2.5 text-center text-xs font-semibold text-emerald-200 shadow-2xl backdrop-blur md:inset-x-auto md:bottom-16 md:right-5 md:text-left">
          {toast}
        </div>
      )}

      {/* OPTIONAL GOOGLE MAPS HANDOFF MODAL */}
      {showGmapsModal && state && hasPlannedRoute && (
        <div
          onClick={() => setShowGmapsModal(false)}
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-950 p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-sky-200">
                  Route Ready
                </span>
                <h2 className="mt-2 text-base font-bold text-white">
                  {state.corridor.origin} → {state.corridor.destination} ({state.corridor.distance_km} km)
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Charging Fare:{" "}
                  <strong className="tabular-nums text-emerald-300">
                    ₹{state.trip_plan.total_fare_inr}
                  </strong>{" "}
                  • {state.trip_plan.verified_along_route_count ?? 0} verified hubs •{" "}
                  {formatDuration(state.trip_plan.total_trip_minutes)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGmapsModal(false)}
                aria-label="Close modal"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-zinc-400 transition hover:border-white/30 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <a
                href={state.trip_plan.google_maps_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setShowGmapsModal(false)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-300/60 bg-sky-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 shadow-[0_8px_22px_rgba(14,165,233,0.28)] transition hover:bg-sky-400"
              >
                <span>Continue on Google Maps</span>
                <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
              </a>
              <button
                type="button"
                onClick={() => setShowGmapsModal(false)}
                className="w-full rounded-xl border border-white/20 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:border-white/35 hover:bg-zinc-800"
              >
                Stay in ChargeProof
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          FULL-VIEWPORT DESKTOP HERO WORKSPACE
          ===================================================================== */}
      {!state ? (
        <div className="flex h-screen items-center justify-center p-6">
          <div className="max-w-md rounded-2xl border border-white/15 bg-[#0c1322] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
              <Zap className="h-5 w-5" strokeWidth={2.2} />
            </div>
            <h1 className="mt-3 text-base font-bold text-white">
              Connecting to ChargeProof Liveware…
            </h1>
            {errorMsg && (
              <p className="mt-2 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
                {errorMsg}
              </p>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="relative h-[100dvh] min-h-[560px] w-full overflow-hidden bg-[#050811] md:h-screen md:min-h-[640px]">
            {/* FLOATING UNIFIED LEFT COCKPIT (Rail + Connected Drawer) */}
            <MapSidebar
              activeNav={activeNav}
              drawerOpen={drawerOpen}
              hasPlannedRoute={hasPlannedRoute}
              corridor={state.corridor}
              tripPlan={state.trip_plan}
              discoverableChargers={discoverableChargers}
              connectors={state.connectors}
              routeHistory={state.route_history ?? []}
              metrics={state.metrics}
              selectedStopIds={state.selected_stop_ids ?? []}
              selectedStationId={selectedStationId}
              loadingRoute={loadingRoute}
              autoMapsPopup={autoMapsPopup}
              avoidHighways={avoidHighways}
              avoidTolls={avoidTolls}
              navActive={navActive}
              searchQuery={searchQuery}
              searchCategory={searchCategory}
              externalOrigin={pickedOrigin}
              externalDest={pickedDest}
              externalRouteSeed={externalRouteSeed}
              onSelectNav={handleSelectNav}
              onToggleDrawer={() => {
                if (!isMapWorkspace) {
                  setActiveNav("directions");
                  setDrawerOpen(true);
                } else {
                  setDrawerOpen((o) => !o);
                }
              }}
              onCloseDrawer={() => setDrawerOpen(false)}
              onChangeSearchQuery={setSearchQuery}
              onSelectSearchCategory={setSearchCategory}
              onSelectStation={setSelectedStationId}
              onToggleRouteStop={handleToggleRouteStop}
              onPlanDestinationFromSearch={handlePlanDestinationFromSearch}
              onToggleAutoMapsPopup={() => setAutoMapsPopup((p) => !p)}
              onRequestMapPick={(target) => {
                setPickingOnMap(target);
                showToast(
                  `Click on the map to pin ${target === "origin" ? "Start (A)" : "Destination (B)"}`
                );
              }}
              onPlanRoute={handlePlanRoute}
              onSelectPreset={handleSelectPreset}
              onChangeAvoidFlags={(hwy, toll) => {
                setAvoidHighways(hwy);
                setAvoidTolls(toll);
              }}
              onSelectRecentRoute={handleSelectRecentRoute}
              onStartNavigation={startNavigation}
              onStopNavigation={stopNavigation}
            />

            {/* FULL-VIEWPORT DARK MAP CANVAS + SECONDARY WORKSPACES */}
            <main className="flex h-full w-full flex-col overflow-hidden bg-[#050811]">
              {errorMsg && (
                <div className="shrink-0 border-b border-rose-500/40 bg-rose-950/50 px-4 py-1.5 pl-3 text-xs text-rose-200 md:pl-[244px]">
                  {errorMsg}
                </div>
              )}

              {isMapWorkspace ? (
                <div className="relative h-full min-h-0 w-full flex-1">
                  {/* Full-Bleed Edge-to-Edge Interactive Map */}
                  <RoadMap
                    hasPlannedRoute={hasPlannedRoute}
                    corridor={state.corridor}
                    tripPlan={state.trip_plan}
                    routeGeometry={state.route_geometry ?? []}
                    routeSource={state.route_source}
                    discoverableChargers={discoverableChargers}
                    selectedStopIds={state.selected_stop_ids ?? []}
                    customWaypoints={state.custom_waypoints ?? []}
                    gmapsApiEnabled={state.gmaps_api_enabled}
                    selectedStationId={selectedStationId}
                    originAccuracyM={originAccuracyM}
                    pickingOnMap={pickingOnMap}
                    drawerOpen={drawerOpen}
                    searchQuery={activeNav === "search" ? searchQuery : ""}
                    searchCategory={activeNav === "search" ? searchCategory : null}
                    navState={navState}
                    onCancelPick={() => setPickingOnMap(null)}
                    onMapPick={handleMapPick}
                    onSelectStation={setSelectedStationId}
                    onToggleRouteStop={handleToggleRouteStop}
                    onSaveGmapsKey={handleSaveGmapsKey}
                    onToggleNavPause={() => setNavPaused((p) => !p)}
                    onStopNav={stopNavigation}
                    onRestartNav={startNavigation}
                    onChangeNavMultiplier={setNavMultiplier}
                    onSimulateChargeAtUpcoming={() => {
                      const ch = navUpcomingCharger?.charger;
                      const boost = ch ? Math.min(35, Math.max(15, Math.round((ch.effective_kw / Math.max(20, state.trip_plan.battery_kwh)) * 12))) : 25;
                      const addedKwh = ((boost / 100) * state.trip_plan.battery_kwh).toFixed(1);
                      const cost = ch ? Math.round(Number(addedKwh) * ch.tariff_inr_per_kwh * 1.18) : 0;
                      const nextSoc = Math.min(92, navSocRef.current + boost);
                      navSocRef.current = nextSoc;
                      setNavSimSoc(nextSoc);
                      setNavUpcomingCharger(null);
                      showToast(
                        ch
                          ? `Charged +${boost}% (+${addedKwh} kWh @ ${ch.effective_kw} kW, est. ₹${cost})`
                          : `Simulated fast-charge added +${boost}% SoC`
                      );
                    }}
                    onCompleteChargingNow={completeChargingNow}
                    onDismissUpcoming={() => setNavUpcomingCharger(null)}
                  />

                  {/* Floating Translucent Stat Cards over Bottom-Right Map */}
                  <JourneyBar
                    hasPlannedRoute={hasPlannedRoute}
                    drawerOpen={drawerOpen}
                    corridor={state.corridor}
                    tripPlan={state.trip_plan}
                    routeSource={state.route_source}
                    navActive={navActive}
                    liveEtaMinutes={navActive ? navEtaMinutes : null}
                    liveRemainingKm={navActive ? navRemainingKm : null}
                    liveSocPct={navActive ? navSimSoc : null}
                  />
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto space-y-5 px-3 pt-14 pb-24 md:py-6 md:pl-[244px] md:pr-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div>
                      <h1 className="text-lg font-bold text-white">
                        {activeNav === "chargers"
                          ? "Charger Health Ledger"
                          : activeNav === "condense"
                          ? "Reliability Benchmark & Condense Pipeline"
                          : "Interactive EV Navigation Demo Mode"}
                      </h1>
                      <p className="text-xs text-zinc-400">
                        {activeNav === "demo"
                          ? "Mumbai → Pune Precision Simulator (Standalone EV Physics Sandbox)"
                          : hasPlannedRoute
                          ? `${state.corridor.origin} → ${state.corridor.destination} (${state.corridor.distance_km} km)`
                          : "Select origin and destination to stream live corridor telemetry"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectNav("directions")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/15 px-3.5 py-1.5 text-xs font-semibold text-sky-200 transition hover:border-sky-300/70 hover:bg-sky-500/25"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.2} />
                      <span>Back to Map Workspace</span>
                    </button>
                  </div>

                  {activeNav === "chargers" && (
                    <ConnectorLedger
                      hasPlannedRoute={hasPlannedRoute}
                      connectors={state.connectors}
                      stations={state.stations}
                      selectedStopIds={state.selected_stop_ids ?? []}
                      onToggleRouteStop={handleToggleRouteStop}
                      onInjectScenario={handleInjectScenario}
                      onPlanRouteClick={() => handleSelectNav("directions")}
                    />
                  )}

                  {activeNav === "condense" &&
                    (!hasPlannedRoute ? (
                      <RouteRequiredEmptyState
                        title="Plan a route to show more"
                        onAction={() => handleSelectNav("directions")}
                        actionLabel="Open Route Planner"
                      />
                    ) : (
                      <div className="space-y-4">
                        <EvaluationPanel
                          benchmark={state.benchmark}
                          running={runningEval}
                          onRunBenchmark={handleRunBenchmark}
                        />
                        <AlertsAndPipelinePanel
                          alerts={state.alerts}
                          metrics={state.metrics}
                          recentStream={state.recent_stream}
                        />
                      </div>
                    ))}

                  {activeNav === "demo" && (
                    <DemoModeWorkspace
                      initialCorridor={state.corridor}
                      initialGeometry={state.route_geometry ?? []}
                      initialChargers={discoverableChargers}
                      initialSelectedStopIds={state.selected_stop_ids ?? []}
                    />
                  )}
                </div>
              )}
            </main>
          </div>

          {/* =====================================================================
              BELOW-THE-HERO SCROLLABLE DETAILS (Gated until a route is planned)
              ===================================================================== */}
          {isMapWorkspace && (
            <section className="border-t border-white/10 bg-[#050811] px-3 py-6 pb-24 md:px-6 md:py-8">
              <div className="mx-auto max-w-[1440px] space-y-8">
                {!hasPlannedRoute ? (
                  <div className="space-y-4">
                    <RouteRequiredEmptyState
                      title="Plan a route to show more"
                      onAction={() => {
                        setActiveNav("directions");
                        setDrawerOpen(true);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      actionLabel="Plan Route"
                    />
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={() => handleSelectNav("demo")}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-500/12 px-4 py-2 text-xs font-semibold text-sky-200 transition hover:border-sky-300/70 hover:bg-sky-500/20"
                      >
                        <span>Launch Mumbai → Pune Demo Mode</span>
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* 1. Along-Route Chargers Breakdown + Verified 4-Signal Inspector */}
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-base font-bold tracking-tight text-white">
                            Chargers Along Route &amp; 4-Signal Verification Inspector
                          </h2>
                          <p className="text-xs text-zinc-400">
                            Detailed OCPP hardware, BMS meter, payment gateway &amp; driver check-in telemetry plus live ₹ fare calculator
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <a
                            href="#below-health"
                            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-zinc-200 transition hover:border-white/30 hover:bg-white/10"
                          >
                            Charger Health
                          </a>
                          <a
                            href="#below-benchmark"
                            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-zinc-200 transition hover:border-white/30 hover:bg-white/10"
                          >
                            Benchmark &amp; Condense
                          </a>
                          <button
                            type="button"
                            onClick={() => handleSelectNav("demo")}
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-3 py-1.5 font-medium text-sky-200 transition hover:border-sky-300/70 hover:bg-sky-500/25"
                          >
                            <span>Launch Demo Mode</span>
                            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                          </button>
                        </div>
                      </div>

                      <StationInspectorCard
                        hasPlannedRoute={hasPlannedRoute}
                        station={activeStation}
                        connectors={state.connectors}
                        batteryKwh={state.trip_plan.battery_kwh}
                        startSoc={state.trip_plan.start_soc}
                        effectiveRangeKm={state.trip_plan.effective_range_km}
                        discoverableCharger={activeDiscoverable}
                        preferredStationIds={state.preferred_station_ids ?? []}
                        selectedStopIds={state.selected_stop_ids ?? []}
                        onTogglePreferred={handleTogglePreferred}
                        onToggleRouteStop={handleToggleRouteStop}
                      />

                      <ChoreographyDock
                        hasPlannedRoute={hasPlannedRoute}
                        tripPlan={state.trip_plan}
                        discoverableChargers={discoverableChargers}
                        selectedStopIds={state.selected_stop_ids ?? []}
                        onSelectStation={setSelectedStationId}
                        onToggleRouteStop={handleToggleRouteStop}
                      />
                    </div>

                    {/* 2. Charger Health Ledger */}
                    <div id="below-health" className="space-y-3 pt-2">
                      <ConnectorLedger
                        hasPlannedRoute={hasPlannedRoute}
                        connectors={state.connectors}
                        stations={state.stations}
                        selectedStopIds={state.selected_stop_ids ?? []}
                        onToggleRouteStop={handleToggleRouteStop}
                        onInjectScenario={handleInjectScenario}
                        onPlanRouteClick={() => {
                          setActiveNav("directions");
                          setDrawerOpen(true);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      />
                    </div>

                    {/* 3. Benchmark & Condense Pipeline */}
                    <div id="below-benchmark" className="space-y-4 pt-2">
                      <EvaluationPanel
                        benchmark={state.benchmark}
                        running={runningEval}
                        onRunBenchmark={handleRunBenchmark}
                      />
                      <AlertsAndPipelinePanel
                        alerts={state.alerts}
                        metrics={state.metrics}
                        recentStream={state.recent_stream}
                      />
                    </div>

                    {/* 4. Interactive Navigation Demo Mode Workspace */}
                    <div id="below-demo" className="space-y-3 pt-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="text-base font-bold tracking-tight text-white">
                            Interactive EV Navigation Simulator
                          </h2>
                          <p className="text-xs text-zinc-400">
                            Physics sandbox with battery drain, proximity stop triggers, and simulated DC charging
                          </p>
                        </div>
                      </div>
                      <DemoModeWorkspace
                        initialCorridor={state.corridor}
                        initialGeometry={state.route_geometry ?? []}
                        initialChargers={discoverableChargers}
                        initialSelectedStopIds={state.selected_stop_ids ?? []}
                      />
                    </div>
                  </>
                )}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
