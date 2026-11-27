"use client";

import L from "leaflet";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { attachChargeProofTiles } from "@/lib/leafletTiles";
import { RouteSearchPayload, TripPlannerBar } from "@/components/TripPlannerBar";
import { CorridorInfo, DiscoverableCharger, TruthState } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://127.0.0.1:8008";

interface Props {
  initialCorridor: CorridorInfo;
  initialGeometry: [number, number][];
  initialChargers: DiscoverableCharger[];
}

type SimStatus = "IDLE" | "DRIVING" | "PAUSED" | "DIVERTING" | "CHARGING" | "ARRIVED";

function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371.0;
  const p1 = (a[0] * Math.PI) / 180;
  const p2 = (b[0] * Math.PI) / 180;
  const dp = ((b[0] - a[0]) * Math.PI) / 180;
  const dl = ((b[1] - a[1]) * Math.PI) / 180;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, h)));
}

function buildPolylineMetrics(pts: [number, number][]) {
  const cum: number[] = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += haversineKm(pts[i - 1], pts[i]);
    cum.push(total);
  }
  return { cum, totalKm: Math.max(1, total) };
}

function interpolateAlongPolyline(
  pts: [number, number][],
  cum: number[],
  targetKm: number
): [number, number] {
  if (pts.length === 0) return [19.0, 73.8];
  if (pts.length === 1 || targetKm <= 0) return pts[0];
  const maxKm = cum[cum.length - 1];
  if (targetKm >= maxKm) return pts[pts.length - 1];

  for (let i = 1; i < cum.length; i++) {
    if (cum[i] >= targetKm) {
      const segLen = Math.max(1e-6, cum[i] - cum[i - 1]);
      const t = (targetKm - cum[i - 1]) / segLen;
      return [
        pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
        pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t,
      ];
    }
  }
  return pts[pts.length - 1];
}

const STATE_HEX: Record<TruthState, string> = {
  VERIFIED_AVAILABLE: "#10b981",
  OCCUPIED: "#38bdf8",
  POWER_LIMITED: "#f97316",
  UNVERIFIED: "#f59e0b",
  AT_RISK: "#f43f5e",
  UNAVAILABLE: "#71717a",
};

export function DemoModeWorkspace({
  initialCorridor,
  initialGeometry,
  initialChargers,
}: Props) {
  const [corridor, setCorridor] = useState<CorridorInfo>(initialCorridor);
  const [geometry, setGeometry] = useState<[number, number][]>(initialGeometry);
  const [chargers, setChargers] = useState<DiscoverableCharger[]>(initialChargers);
  const [loadingRoute, setLoadingRoute] = useState(false);

  // Selected Demo EV specs
  const [evName, setEvName] = useState("Demo 50 kWh EV");
  const [batteryKwh, setBatteryKwh] = useState(50);
  const [vehicleMaxKw, setVehicleMaxKw] = useState(60);
  const [startSoc, setStartSoc] = useState(25);

  // Simulation runtime state
  const [simStatus, setSimStatus] = useState<SimStatus>("IDLE");
  const [simMultiplier, setSimMultiplier] = useState<number>(5); // 1x, 2x, 5x, 10x, 25x
  const [cruiseKph, setCruiseKph] = useState<number>(70);
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [soc, setSoc] = useState<number>(25);
  const [chargingTarget, setChargingTarget] = useState<DiscoverableCharger | null>(null);
  const [chargeGoalSoc, setChargeGoalSoc] = useState<number>(80);
  const [kwhChargedSession, setKwhChargedSession] = useState<number>(0);
  const [sessionFareInr, setSessionFareInr] = useState<number>(0);
  const [proximityPrompt, setProximityPrompt] = useState<{
    charger: DiscoverableCharger;
    distKm: number;
  } | null>(null);

  // Strict per-session dedup for demo notifications (fires ONCE per station)
  const alertedStationsRef = useRef<Set<string>>(new Set());

  const polyInfo = useMemo(() => {
    const pts: [number, number][] =
      geometry.length >= 2
        ? geometry
        : [
            [corridor.origin_lat, corridor.origin_lon],
            [corridor.dest_lat, corridor.dest_lon],
          ];
    return { pts, ...buildPolylineMetrics(pts) };
  }, [geometry, corridor]);

  const totalRouteKm = Math.max(corridor.distance_km || polyInfo.totalKm, 1);
  const progressRatio = Math.min(1, Math.max(0, distanceKm / totalRouteKm));
  const vehiclePos = useMemo(() => {
    if ((simStatus === "CHARGING" || simStatus === "DIVERTING") && chargingTarget) {
      return [chargingTarget.lat, chargingTarget.lon] as [number, number];
    }
    return interpolateAlongPolyline(polyInfo.pts, polyInfo.cum, progressRatio * polyInfo.totalKm);
  }, [simStatus, chargingTarget, polyInfo, progressRatio]);

  // Real efficiency factor ~6.2 km per kWh
  const kmPerKwh = 6.2;
  const remainingKm = Math.max(0, Number((totalRouteKm - distanceKm).toFixed(1)));
  const etaMinutes = simStatus === "ARRIVED" ? 0 : Math.round((remainingKm / Math.max(20, cruiseKph)) * 60);
  const estRangeKm = Math.round((soc / 100) * batteryKwh * kmPerKwh);

  // Leaflet map management
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.LayerGroup | null>(null);
  const vehicleMarkerRef = useRef<L.Marker | null>(null);
  const lastBoundsKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, { zoomControl: true, attributionControl: false, preferCanvas: true }).setView(
      [corridor.origin_lat, corridor.origin_lon],
      7
    );
    attachChargeProofTiles(map);

    baseLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    const t = setTimeout(() => map.invalidateSize(), 150);

    return () => {
      clearTimeout(t);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      vehicleMarkerRef.current = null;
      lastBoundsKeyRef.current = null;
    };
  }, [corridor.origin_lat, corridor.origin_lon]);

  const handleStartChargingAt = useCallback(
    (ch: DiscoverableCharger) => {
      setProximityPrompt(null);
      alertedStationsRef.current.add(ch.station_id);
      setChargingTarget(ch);
      setDistanceKm(Math.min(totalRouteKm, Math.max(0, ch.km_along_route)));
      setKwhChargedSession(0);
      setSessionFareInr(0);
      setSimStatus("CHARGING");
    },
    [totalRouteKm]
  );

  // Draw route & discoverable chargers cleanly (without forcing chargers into route!)
  useEffect(() => {
    const map = mapRef.current;
    const group = baseLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    L.polyline(polyInfo.pts, { color: "#0f172a", weight: 9, opacity: 0.9 }).addTo(group);
    L.polyline(polyInfo.pts, { color: "#38bdf8", weight: 4.5, opacity: 0.95 }).addTo(group);

    const endIcon = (lbl: string, bg: string) =>
      L.divIcon({
        className: "",
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:${bg};color:#fff;font-weight:800;font-size:11px;display:flex;align-items:center;justify-content:center;border:2px solid #090e1a;box-shadow:0 2px 6px rgba(15,23,42,0.5);">${lbl}</div>`,
      });
    L.marker([corridor.origin_lat, corridor.origin_lon], { icon: endIcon("A", "#0284c7") }).addTo(group);
    L.marker([corridor.dest_lat, corridor.dest_lon], { icon: endIcon("B", "#059669") }).addTo(group);

    chargers.forEach((ch, idx) => {
      const col = STATE_HEX[ch.truth_state];
      const isTarget = chargingTarget?.station_id === ch.station_id;
      const dotSize = isTarget ? 18 : 13;
      const spotName = ch.station_name.split(" ").slice(0, 2).join(" ");
      const alignRight = idx % 2 === 0;
      const icon = L.divIcon({
        className: "",
        iconSize: [dotSize, dotSize],
        iconAnchor: [dotSize / 2, dotSize / 2],
        html: `<div style="position:relative;width:${dotSize}px;height:${dotSize}px;cursor:pointer;">
          <div style="width:${dotSize}px;height:${dotSize}px;border-radius:9999px;background:#ffffff;border:3px solid ${col};box-shadow:0 1px 5px rgba(15,23,42,0.5);"></div>
          <div style="position:absolute;top:50%;${alignRight ? `left:${dotSize + 5}px;` : `right:${dotSize + 5}px;`}transform:translateY(-50%);background:rgba(15,23,42,0.62);color:rgba(226,232,240,0.82);padding:2px 6px;border-radius:5px;font-size:10px;font-weight:500;white-space:nowrap;border:1px solid rgba(148,163,184,0.28);">
            Stop - ${spotName}
          </div>
        </div>`,
      });
      const marker = L.marker([ch.lat, ch.lon], { icon }).addTo(group);
      marker.on("click", () => handleStartChargingAt(ch));
    });

    const bKey = `${corridor.corridor_id}:${corridor.origin_lat.toFixed(3)}:${corridor.dest_lat.toFixed(3)}`;
    if (lastBoundsKeyRef.current !== bKey && polyInfo.pts.length >= 2) {
      map.invalidateSize();
      map.fitBounds(L.latLngBounds(polyInfo.pts), { padding: [50, 50], maxZoom: 12 });
      lastBoundsKeyRef.current = bKey;
    }
  }, [corridor, polyInfo, chargers, chargingTarget, handleStartChargingAt]);

  // Smoothly update simulated vehicle marker on map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const icon = L.divIcon({
      className: "",
      iconSize: [0, 0],
      html: `<div style="transform:translate(-50%,-50%);background:${
        simStatus === "CHARGING" ? "#0369a1" : "#065f46"
      };color:#fff;border:2px solid #fff;padding:3px 9px;border-radius:9999px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 0 14px rgba(56,189,248,0.8);">
        🚗 ${simStatus === "CHARGING" ? `⚡ ${soc.toFixed(1)}%` : `${soc.toFixed(0)}% • ${simStatus === "DRIVING" ? `${cruiseKph} km/h` : simStatus}`}
      </div>`,
    });

    if (!vehicleMarkerRef.current) {
      vehicleMarkerRef.current = L.marker(vehiclePos, { icon, zIndexOffset: 900 }).addTo(map);
    } else {
      vehicleMarkerRef.current.setLatLng(vehiclePos);
      vehicleMarkerRef.current.setIcon(icon);
    }
  }, [vehiclePos, simStatus, soc, cruiseKph]);

  // Simulation physics loop (battery drain along road + active charging climb)
  useEffect(() => {
    if (simStatus !== "DRIVING" && simStatus !== "CHARGING") return;

    const interval = setInterval(() => {
      const dtSec = 0.25;
      if (simStatus === "DRIVING") {
        // Real simulated km increment scaled by speed multiplier (with readable demo pacing)
        const kmStep = (cruiseKph / 3600) * dtSec * simMultiplier * 60; // 1x = 1 sim min/sec for smooth demo visibility
        setDistanceKm((prevKm) => {
          const nextKm = Math.min(totalRouteKm, prevKm + kmStep);
          const actualDelta = nextKm - prevKm;
          const kwhUsed = actualDelta / kmPerKwh;
          const pctDrop = (kwhUsed / Math.max(10, batteryKwh)) * 100;

          setSoc((prevSoc) => {
            const nextSoc = Math.max(2.0, prevSoc - pctDrop);
            // Event-driven deduplicated proximity check ONLY inside <= 5 km of an upcoming verified charger
            const nearby = chargers.find(
              (c) =>
                !alertedStationsRef.current.has(c.station_id) &&
                c.verified_available &&
                Math.abs(c.km_along_route - nextKm) <= 5.0 &&
                c.km_along_route >= nextKm - 0.5 &&
                nextSoc < 75
            );
            if (nearby) {
              alertedStationsRef.current.add(nearby.station_id);
              setProximityPrompt({
                charger: nearby,
                distKm: Math.max(0.4, Number(Math.abs(nearby.km_along_route - nextKm).toFixed(1))),
              });
            }
            return nextSoc;
          });

          if (nextKm >= totalRouteKm) {
            setSimStatus("ARRIVED");
          }
          return nextKm;
        });
      } else if (simStatus === "CHARGING" && chargingTarget) {
        const powerKw = Math.min(vehicleMaxKw, Math.max(10, chargingTarget.effective_kw));
        const kwhAdded = (powerKw / 3600) * dtSec * simMultiplier * 60;
        const pctAdded = (kwhAdded / Math.max(10, batteryKwh)) * 100;
        setKwhChargedSession((prev) => prev + kwhAdded);
        setSessionFareInr((prev) => prev + kwhAdded * chargingTarget.tariff_inr_per_kwh * 1.18);
        setSoc((prevSoc) => {
          const nextSoc = Math.min(chargeGoalSoc, prevSoc + pctAdded);
          if (nextSoc >= chargeGoalSoc) {
            setChargingTarget(null);
            setSimStatus("DRIVING");
          }
          return nextSoc;
        });
      }
    }, 250);

    return () => clearInterval(interval);
  }, [
    simStatus,
    cruiseKph,
    simMultiplier,
    totalRouteKm,
    batteryKwh,
    vehicleMaxKw,
    chargingTarget,
    chargeGoalSoc,
    chargers,
  ]);

  const handlePlanDemoRoute = async (payload: RouteSearchPayload) => {
    setLoadingRoute(true);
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
        const data = await res.json();
        const st = data.state;
        setCorridor(st.corridor);
        setGeometry(st.route_geometry ?? []);
        setChargers(st.trip_plan?.discoverable_chargers ?? []);
        setBatteryKwh(payload.batteryKwh);
        setVehicleMaxKw(payload.vehicleMaxKw ?? 60);
        setStartSoc(payload.startSoc);
        setSoc(payload.startSoc);
        setEvName(payload.evLabel ?? `${payload.batteryKwh} kWh EV`);
        setDistanceKm(0);
        setChargingTarget(null);
        setProximityPrompt(null);
        alertedStationsRef.current.clear();
        setKwhChargedSession(0);
        setSessionFareInr(0);
        setSimStatus("DRIVING");
      }
    } finally {
      setLoadingRoute(false);
    }
  };

  const handleRestart = () => {
    setDistanceKm(0);
    setSoc(startSoc);
    setChargingTarget(null);
    setProximityPrompt(null);
    alertedStationsRef.current.clear();
    setKwhChargedSession(0);
    setSessionFareInr(0);
    setSimStatus("DRIVING");
  };

  return (
    <div className="space-y-4">
      {/* Demo Setup Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/40 bg-sky-950/20 px-5 py-3">
        <div>
          <span className="rounded-md bg-sky-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-sky-300">
            Interactive Navigation Demo Mode
          </span>
          <h2 className="mt-1 text-base font-bold text-white">
            Simulated Road Journey: {corridor.origin} → {corridor.destination} ({evName})
          </h2>
          <p className="text-xs text-zinc-400">
            Watch the simulated EV travel along the calculated road route with real battery consumption, optional manual charging sessions, and zero forced stops.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setSimStatus((s) =>
                s === "DRIVING" ? "PAUSED" : s === "PAUSED" || s === "IDLE" || s === "ARRIVED" ? "DRIVING" : s
              )
            }
            className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-sky-400"
          >
            {simStatus === "DRIVING" ? "⏸ Pause" : simStatus === "PAUSED" ? "▶ Resume" : "▶ Start Demo"}
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
          >
            ↺ Restart
          </button>
          <select
            value={simMultiplier}
            onChange={(e) => setSimMultiplier(Number(e.target.value))}
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-sky-200 outline-none"
          >
            <option value={1}>1x Sim Speed</option>
            <option value={2}>2x Sim Speed</option>
            <option value={5}>5x Sim Speed</option>
            <option value={10}>10x Sim Speed</option>
            <option value={25}>25x Fast Demo</option>
          </select>
          <select
            value={cruiseKph}
            onChange={(e) => setCruiseKph(Number(e.target.value))}
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-zinc-200 outline-none"
          >
            <option value={50}>50 km/h Cruise</option>
            <option value={70}>70 km/h Cruise</option>
            <option value={85}>85 km/h Highway</option>
            <option value={100}>100 km/h Express</option>
          </select>
        </div>
      </div>

      {/* Custom Route + EV Inputs Dedicated to Demo Mode */}
      <TripPlannerBar
        corridor={corridor}
        loading={loadingRoute}
        showPresets={false}
        submitLabel="Start Demo"
        onSearchRoute={handlePlanDemoRoute}
      />

      {/* Live Dynamic Vehicle Simulation Telemetry Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 px-4 py-3">
          <p className="text-[11px] text-zinc-400">Simulated Battery</p>
          <p className={`mt-1 font-mono text-2xl font-extrabold ${soc < 20 ? "text-rose-400" : "text-emerald-300"}`}>
            {soc.toFixed(1)}%
          </p>
          <p className="text-[10px] text-zinc-400">~{estRangeKm} km range left</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 px-4 py-3">
          <p className="text-[11px] text-zinc-400">Distance Travelled</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-white">
            {distanceKm.toFixed(1)} <span className="text-xs font-normal text-zinc-400">km</span>
          </p>
          <p className="text-[10px] text-zinc-400">{Math.round(progressRatio * 100)}% complete</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 px-4 py-3">
          <p className="text-[11px] text-zinc-400">Distance Remaining</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-sky-300">
            {remainingKm} <span className="text-xs font-normal text-zinc-400">km</span>
          </p>
          <p className="text-[10px] text-zinc-400">of {totalRouteKm.toFixed(1)} km route</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 px-4 py-3">
          <p className="text-[11px] text-zinc-400">Live Speed</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-white">
            {simStatus === "DRIVING" ? cruiseKph : 0} <span className="text-xs font-normal text-zinc-400">km/h</span>
          </p>
          <p className="text-[10px] text-zinc-400">{simStatus}</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 px-4 py-3">
          <p className="text-[11px] text-zinc-400">Remaining ETA</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-white">{etaMinutes} min</p>
          <p className="text-[10px] text-zinc-400">to {corridor.destination}</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 px-4 py-3">
          <p className="text-[11px] text-zinc-400">Vehicle Position</p>
          <p className="mt-1 font-mono text-xs font-bold text-zinc-200">
            {vehiclePos[0].toFixed(4)}, {vehiclePos[1].toFixed(4)}
          </p>
          <p className="text-[10px] text-zinc-400">{evName}</p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-950/90 px-4 py-2.5">
        <div className="mb-1 flex justify-between text-[11px] text-zinc-400">
          <span>Route Progress ({corridor.origin})</span>
          <span className="font-mono font-bold text-sky-300">{Math.round(progressRatio * 100)}%</span>
          <span>{corridor.destination}</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-200"
            style={{ width: `${Math.round(progressRatio * 100)}%` }}
          />
        </div>
      </div>

      {/* Single-Fire Event-Driven Demo Proximity Alert */}
      {proximityPrompt && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/50 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-100">
          <div>
            <strong>Nearby Verified Charger ({proximityPrompt.distKm} km ahead):</strong>{" "}
            {proximityPrompt.charger.station_name} ({proximityPrompt.charger.effective_kw} kW • ₹
            {proximityPrompt.charger.tariff_inr_per_kwh}/kWh)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleStartChargingAt(proximityPrompt.charger)}
              className="rounded-lg bg-emerald-500 px-3 py-1 font-bold text-zinc-950 hover:bg-emerald-400"
            >
              ⚡ Stop &amp; Simulate Charge Here
            </button>
            <button
              type="button"
              onClick={() => setProximityPrompt(null)}
              className="rounded-lg border border-zinc-700 px-2.5 py-1 text-zinc-300 hover:bg-zinc-800"
            >
              Continue Direct
            </button>
          </div>
        </div>
      )}

      {/* Active Charging Session Panel */}
      {simStatus === "CHARGING" && chargingTarget && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-400/60 bg-sky-950/35 p-4 text-xs">
          <div>
            <p className="text-sm font-bold text-sky-200">
              ⚡ Charging Session Active at {chargingTarget.station_name}
            </p>
            <p className="mt-0.5 text-zinc-300">
              Delivering <strong className="text-white">{Math.min(vehicleMaxKw, chargingTarget.effective_kw)} kW</strong>{" "}
              • Added <strong className="text-emerald-300">+{kwhChargedSession.toFixed(1)} kWh</strong> • Cost{" "}
              <strong className="text-emerald-300">₹{Math.round(sessionFareInr)}</strong> • Auto-resuming at {chargeGoalSoc}%
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-zinc-300">
              Target %:
              <input
                type="number"
                min={30}
                max={100}
                value={chargeGoalSoc}
                onChange={(e) => setChargeGoalSoc(Number(e.target.value))}
                className="w-14 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 font-mono text-white"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setChargingTarget(null);
                setSimStatus("DRIVING");
              }}
              className="rounded-xl bg-emerald-500 px-3.5 py-2 font-bold text-zinc-950 hover:bg-emerald-400"
            >
              Resume Journey Now →
            </button>
          </div>
        </div>
      )}

      {/* Map + Manual Charger Selection List */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-3 shadow-xl">
          <div ref={mapContainerRef} className="h-[420px] w-full overflow-hidden rounded-xl border border-zinc-800" />
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 shadow-xl">
          <h3 className="text-sm font-bold text-white">Route Chargers (Click to Simulate Stop)</h3>
          <p className="mb-3 text-xs text-zinc-400">
            Chargers along route are optional — pick any station to simulate diverting and charging.
          </p>
          <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
            {chargers.map((ch) => (
              <div
                key={ch.station_id}
                className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-100">{ch.station_name}</span>
                  <span className="font-mono text-emerald-300">{ch.effective_kw} kW</span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Km {ch.km_along_route} • Detour +{ch.detour_km} km •{" "}
                  {ch.verified_available ? "✓ Verified" : ch.truth_state}
                </p>
                <button
                  type="button"
                  onClick={() => handleStartChargingAt(ch)}
                  className="mt-2 w-full rounded-lg border border-sky-400/50 bg-sky-500/15 py-1.5 font-semibold text-sky-200 hover:bg-sky-500/25"
                >
                  ⚡ Divert &amp; Simulate Charge Here
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
