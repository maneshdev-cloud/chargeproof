"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertsAndPipelinePanel } from "@/components/AlertsAndPipelinePanel";
import { ChoreographyDock } from "@/components/ChoreographyDock";
import { ConnectorLedger } from "@/components/ConnectorLedger";
import { EvaluationPanel } from "@/components/EvaluationPanel";
import { StationInspectorCard } from "@/components/StationInspectorCard";
import { RouteSearchPayload, TripPlannerBar } from "@/components/TripPlannerBar";
import { RuntimeState } from "@/lib/types";

const RoadMap = dynamic(() => import("@/components/RoadMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] lg:h-[490px] items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950 text-xs text-zinc-400">
      Loading Charge Zone map…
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

type MainView = "trip" | "chargers" | "condense" | "demo";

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
  const [activeView, setActiveView] = useState<MainView>("trip");
  const [toast, setToast] = useState<string | null>(null);
  const [autoMapsPopup, setAutoMapsPopup] = useState(true);
  const [showGmapsModal, setShowGmapsModal] = useState(false);
  const [originAccuracyM, setOriginAccuracyM] = useState<number | null>(null);
  const [pickingOnMap, setPickingOnMap] = useState<"origin" | "dest" | null>(null);
  const [pickedOrigin, setPickedOrigin] = useState<{ label: string; lat: number; lon: number } | null>(null);
  const [pickedDest, setPickedDest] = useState<{ label: string; lat: number; lon: number } | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedStopStatesRef = useRef<Map<string, string>>(new Map());
  const lastVehicleMaxKwRef = useRef<number | undefined>(undefined);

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
            `⚠ Added stop ${ch.station_name} changed status to ${ch.truth_state.replaceAll("_", " ")}`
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
          setState(data);
          checkSelectedStopTransitions(data, false);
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
              setState(parsed.data);
              checkSelectedStopTransitions(parsed.data, true);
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
  }, [checkSelectedStopTransitions]);

  const handleSearchRoute = async (payload: RouteSearchPayload) => {
    setLoadingRoute(true);
    setPickingOnMap(null);
    setOriginAccuracyM(payload.originAccuracyM ?? null);
    lastVehicleMaxKwRef.current = payload.vehicleMaxKw;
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
          start_soc: payload.startSoc,
          battery_kwh: payload.batteryKwh,
          vehicle_max_kw: payload.vehicleMaxKw,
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
        }
      }
    } finally {
      setLoadingRoute(false);
    }
  };

  const handleSelectPreset = async (
    corridorId: string,
    startSoc: number,
    batteryKwh: number,
    vehicleMaxKw?: number
  ) => {
    setLoadingRoute(true);
    setPickingOnMap(null);
    setOriginAccuracyM(null);
    lastVehicleMaxKwRef.current = vehicleMaxKw;
    try {
      const res = await fetch(`${API_BASE}/api/corridor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          corridor_id: corridorId,
          start_soc: startSoc,
          battery_kwh: batteryKwh,
          vehicle_max_kw: vehicleMaxKw,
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
            `Route set: ${resp.state.corridor.origin} → ${resp.state.corridor.destination}`
          );
          if (autoMapsPopup) setShowGmapsModal(true);
        }
      }
    } finally {
      setLoadingRoute(false);
    }
  };

  const handleToggleRouteStop = async (stationId: string) => {
    const res = await fetch(`${API_BASE}/api/route/stops`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toggle_station_id: stationId }),
    });
    if (res.ok) {
      const payload = await res.json();
      if (payload.state) {
        setState(payload.state);
        const added = (payload.selected_stop_ids ?? []).includes(stationId);
        showToast(
          added
            ? `✓ Added ${stationId} as an explicit stop on your route`
            : `Removed ${stationId} from route stops`
        );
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
          isPref ? `★ Saved ${stationId} as preferred charger` : `Removed ${stationId} from saved chargers`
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
          ? "✓ Google Routes & Places Search Along Route active"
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
      // keep coords label
    }
    if (target === "origin") {
      setOriginAccuracyM(null);
      setPickedOrigin({ label, lat, lon });
      showToast(`✓ Start (A) pinned: ${label}`);
    } else {
      setPickedDest({ label, lat, lon });
      showToast(`✓ Destination (B) pinned: ${label}`);
    }

    if (hasPlannedRoute && state) {
      await handleSearchRoute({
        origin: target === "origin" ? label : state.corridor.origin,
        destination: target === "dest" ? label : state.corridor.destination,
        originLat: target === "origin" ? lat : state.corridor.origin_lat,
        originLon: target === "origin" ? lon : state.corridor.origin_lon,
        destLat: target === "dest" ? lat : state.corridor.dest_lat,
        destLon: target === "dest" ? lon : state.corridor.dest_lon,
        originAccuracyM: null,
        startSoc: state.trip_plan.start_soc,
        batteryKwh: state.trip_plan.battery_kwh,
        vehicleMaxKw: lastVehicleMaxKwRef.current,
      });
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

  const activeStation =
    state?.stations.find((s) => s.station_id === selectedStationId) ?? null;
  const discoverableChargers = state?.trip_plan?.discoverable_chargers ?? [];
  const activeDiscoverable =
    discoverableChargers.find((c) => c.station_id === selectedStationId) ?? null;

  return (
    <div className="min-h-screen bg-[#050811] px-4 py-4 sm:px-6">
      <div className="mx-auto max-w-[1360px] space-y-4">
        {/* MAIN HEADER */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-5 py-3.5 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-xl text-emerald-300">
              ⚡
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                ChargeProof – Powered by Condense
              </h1>
              <p className="text-xs font-medium text-zinc-400">
                EV Charger Liveware and Trip Planner
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <nav className="flex flex-wrap rounded-xl border border-zinc-800 bg-zinc-900 p-1 text-xs font-semibold">
              {(
                [
                  ["trip", "1. Trip & Charge Zone"],
                  ["chargers", "2. Charger Health"],
                  ["condense", "3. Benchmark & Condense"],
                  ["demo", "4. Demo Mode"],
                ] as [MainView, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setActiveView(id)}
                  className={`rounded-lg px-3.5 py-1.5 transition ${
                    activeView === id
                      ? id === "demo"
                        ? "bg-sky-500/25 text-sky-200"
                        : "bg-emerald-500/20 text-emerald-200"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>
        </header>

        {toast && (
          <div className="fixed bottom-5 right-5 z-[1000] rounded-xl border border-emerald-400/60 bg-zinc-950/95 px-4 py-2.5 text-xs font-semibold text-emerald-200 shadow-2xl">
            {toast}
          </div>
        )}

        {/* GOOGLE MAPS HANDOFF POPUP */}
        {showGmapsModal && state && hasPlannedRoute && (
          <div
            onClick={() => setShowGmapsModal(false)}
            className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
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
                    Est. Charging Fare:{" "}
                    <strong className="tabular-nums text-emerald-300">
                      ₹{state.trip_plan.total_fare_inr}
                    </strong>{" "}
                    • {state.trip_plan.verified_along_route_count ?? 0} verified chargers along route •{" "}
                    {formatDuration(state.trip_plan.total_trip_minutes)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGmapsModal(false)}
                  className="rounded-lg px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 text-xs text-zinc-300">
                <p className="font-semibold text-zinc-100">
                  {state.trip_plan.pit_stops.length > 0
                    ? `Selected Charging Stops (${state.trip_plan.pit_stops.length}):`
                    : "Direct Road Route (No Mandatory Charger Detours):"}
                </p>
                {state.trip_plan.pit_stops.length === 0 ? (
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    Your route goes straight from origin to destination. You can explore{" "}
                    <strong>{discoverableChargers.length} chargers</strong> inside Charge Zone and add one anytime.
                  </p>
                ) : (
                  <ul className="mt-1.5 space-y-1 text-xs">
                    {state.trip_plan.pit_stops.map((s) => (
                      <li key={s.station_id} className="flex items-center justify-between">
                        <span>
                          #{s.stop_number} {s.station_name}
                        </span>
                        <span className="font-semibold tabular-nums text-emerald-300">
                          ₹{s.total_payable_inr}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-4 flex flex-col gap-2">
                <a
                  href={state.trip_plan.google_maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setShowGmapsModal(false)}
                  className="inline-flex w-full items-center justify-center rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-sky-400"
                >
                  Continue on Google Maps ↗
                </a>
                <button
                  type="button"
                  onClick={() => setShowGmapsModal(false)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
                >
                  Explore Chargers in Charge Zone
                </button>
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* CONDENSE DRIVER EXPERIENCE — Empty Initial State Until Route Planned */}
        {state && activeView === "trip" && (
          <div className="space-y-4">
            <TripPlannerBar
              corridor={state.corridor}
              loading={loadingRoute}
              routeHistory={state.route_history ?? []}
              autoMapsPopup={autoMapsPopup}
              onToggleAutoMapsPopup={() => setAutoMapsPopup((prev) => !prev)}
              externalOrigin={pickedOrigin}
              externalDest={pickedDest}
              onRequestMapPick={(target) => {
                setPickingOnMap(target);
                showToast(`Click on the map to pin exact ${target === "origin" ? "Start (A)" : "Destination (B)"}`);
              }}
              onSearchRoute={handleSearchRoute}
              onSelectPreset={handleSelectPreset}
            />

            {/* PROMINENT SUMMARY METRICS */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
              <div className="col-span-2 rounded-2xl border border-emerald-500/45 bg-gradient-to-br from-emerald-950/35 to-zinc-950 px-5 py-3.5 shadow-lg">
                <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-200/90">
                  Estimated Charging Fare
                </p>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-display text-3xl font-bold tracking-tight tabular-nums text-emerald-300 sm:text-4xl">
                    {hasPlannedRoute ? `₹${state.trip_plan.total_fare_inr}` : "—"}
                  </p>
                  <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium tabular-nums text-emerald-200">
                    {hasPlannedRoute
                      ? `${state.trip_plan.estimated_trip_charge_kwh ?? 0} kWh est.`
                      : "Plan route to calculate"}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-4 py-3.5">
                <p className="text-xs font-medium text-zinc-400">Selected Stops</p>
                <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-white">
                  {hasPlannedRoute ? state.trip_plan.pit_stops_count : "—"}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {hasPlannedRoute
                    ? `${state.trip_plan.verified_along_route_count ?? 0} verified on route`
                    : "None added yet"}
                </p>
              </div>

              <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-4 py-3.5">
                <p className="text-xs font-medium text-zinc-400">Trip Wallet Avoided</p>
                <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-sky-300">
                  {hasPlannedRoute ? `₹${state.trip_plan.wallet_waste_avoided_inr}` : "—"}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">Wallet lock-in saved</p>
              </div>

              <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-4 py-3.5">
                <p className="text-xs font-medium text-zinc-400">Est. CO₂ Avoided</p>
                <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-emerald-200">
                  {hasPlannedRoute ? `${state.trip_plan.co2_saved_kg} kg` : "—"}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">vs petrol journey</p>
              </div>

              <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-4 py-3.5">
                <p className="text-xs font-medium text-zinc-400">Trip ETA &amp; Speed</p>
                <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-white">
                  {hasPlannedRoute ? formatDuration(state.trip_plan.total_trip_minutes) : "—"}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {hasPlannedRoute ? `Avg ${state.trip_plan.avg_speed_kph} km/h` : "Awaiting route"}
                </p>
              </div>
            </div>

            {/* CHARGE ZONE MAP + VERIFIED STATION INSPECTOR */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <RoadMap
                  hasPlannedRoute={hasPlannedRoute}
                  corridor={state.corridor}
                  tripPlan={state.trip_plan}
                  routeGeometry={state.route_geometry ?? []}
                  routeSource={state.route_source}
                  discoverableChargers={discoverableChargers}
                  selectedStopIds={state.selected_stop_ids ?? []}
                  gmapsApiEnabled={state.gmaps_api_enabled}
                  selectedStationId={selectedStationId}
                  originAccuracyM={originAccuracyM}
                  pickingOnMap={pickingOnMap}
                  onCancelPick={() => setPickingOnMap(null)}
                  onMapPick={handleMapPick}
                  onSelectStation={setSelectedStationId}
                  onSaveGmapsKey={handleSaveGmapsKey}
                />
              </div>
              <div className="lg:col-span-5">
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
              </div>
            </div>

            {/* ALONG-ROUTE CHARGER LIST + JOURNEY SUMMARY */}
            <ChoreographyDock
              hasPlannedRoute={hasPlannedRoute}
              tripPlan={state.trip_plan}
              discoverableChargers={discoverableChargers}
              selectedStopIds={state.selected_stop_ids ?? []}
              onSelectStation={setSelectedStationId}
              onToggleRouteStop={handleToggleRouteStop}
            />
          </div>
        )}

        {state && activeView === "chargers" && (
          <ConnectorLedger connectors={state.connectors} stations={state.stations} />
        )}

        {state && activeView === "condense" && (
          <div className="space-y-4">
            <EvaluationPanel
              benchmark={state.benchmark}
              running={runningEval}
              onRunBenchmark={handleRunBenchmark}
            />
            <AlertsAndPipelinePanel alerts={state.alerts} metrics={state.metrics} />
          </div>
        )}

        {/* ISOLATED INTERACTIVE NAVIGATION DEMO MODE */}
        {state && activeView === "demo" && (
          <DemoModeWorkspace
            initialCorridor={state.corridor}
            initialGeometry={state.route_geometry ?? []}
            initialChargers={discoverableChargers}
          />
        )}
      </div>
    </div>
  );
}
