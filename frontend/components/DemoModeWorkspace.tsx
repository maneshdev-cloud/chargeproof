"use client";

import L from "leaflet";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Pause, Play, Plus, RotateCcw, X, Zap } from "lucide-react";
import { attachChargeProofTiles } from "@/lib/leafletTiles";
import {
  buildPolylineMetrics,
  interpolateAlongPolylineWithBearing,
} from "@/lib/range";
import { RouteSearchPayload, TripPlannerBar } from "@/components/TripPlannerBar";
import { CorridorInfo, DiscoverableCharger, TruthState } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://127.0.0.1:8008";

interface Props {
  initialCorridor: CorridorInfo;
  initialGeometry: [number, number][];
  initialChargers: DiscoverableCharger[];
  initialSelectedStopIds?: string[];
}

type SimStatus = "IDLE" | "DRIVING" | "PAUSED" | "CHARGING" | "ARRIVED";

const STATE_HEX: Record<TruthState, string> = {
  VERIFIED_AVAILABLE: "#10b981",
  OCCUPIED: "#0284c7",
  POWER_LIMITED: "#f97316",
  UNVERIFIED: "#f59e0b",
  AT_RISK: "#f43f5e",
  UNAVAILABLE: "#71717a",
};

const CHARGE_DWELL_MS = 6000; // 6-second real-time charging stop visual

export function DemoModeWorkspace({
  initialCorridor,
  initialGeometry,
  initialChargers,
  initialSelectedStopIds = [],
}: Props) {
  const [corridor, setCorridor] = useState<CorridorInfo>(initialCorridor);
  const [geometry, setGeometry] = useState<[number, number][]>(initialGeometry);
  const [chargers, setChargers] = useState<DiscoverableCharger[]>(initialChargers);
  const [addedStopIds, setAddedStopIds] = useState<string[]>(initialSelectedStopIds);
  const [loadingRoute, setLoadingRoute] = useState(false);

  // Sync external corridor/stops if updated when idle
  const [prevInitIds, setPrevInitIds] = useState(initialSelectedStopIds);
  if (initialSelectedStopIds !== prevInitIds) {
    setPrevInitIds(initialSelectedStopIds);
    setAddedStopIds(initialSelectedStopIds);
  }

  // Selected Demo EV specs
  const [evName, setEvName] = useState("Standard 40 kWh EV");
  const [batteryKwh, setBatteryKwh] = useState(40);
  const [vehicleMaxKw, setVehicleMaxKw] = useState(60);
  const [startSoc, setStartSoc] = useState(45);

  // Simulation runtime state
  const [simStatus, setSimStatus] = useState<SimStatus>("IDLE");
  const [simMultiplier, setSimMultiplier] = useState<number>(1); // 1x = calm smooth 0.25 km/sec
  const [cruiseKph, setCruiseKph] = useState<number>(64);
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [soc, setSoc] = useState<number>(45);
  const [chargingTarget, setChargingTarget] = useState<DiscoverableCharger | null>(null);
  const [chargeStartSoc, setChargeStartSoc] = useState<number>(45);
  const [chargeGoalSoc, setChargeGoalSoc] = useState<number>(80);
  const [chargeElapsedMs, setChargeElapsedMs] = useState<number>(0);
  const [kwhChargedSession, setKwhChargedSession] = useState<number>(0);
  const [sessionFareInr, setSessionFareInr] = useState<number>(0);
  const [proximityPrompt, setProximityPrompt] = useState<{
    charger: DiscoverableCharger;
    distKm: number;
  } | null>(null);

  const alertedStationsRef = useRef<Set<string>>(new Set());
  const chargedStationsRef = useRef<Set<string>>(new Set());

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

  const vehicleInterp = useMemo(() => {
    if (simStatus === "CHARGING" && chargingTarget) {
      return {
        position: [chargingTarget.lat, chargingTarget.lon] as [number, number],
        headingDeg: 0,
      };
    }
    return interpolateAlongPolylineWithBearing(
      polyInfo.pts,
      polyInfo.cum,
      progressRatio * polyInfo.totalKm
    );
  }, [simStatus, chargingTarget, polyInfo, progressRatio]);

  const vehiclePos = vehicleInterp.position;
  const headingDeg = vehicleInterp.headingDeg;

  const kmPerKwh = 6.2;
  const remainingKm = Math.max(0, Number((totalRouteKm - distanceKm).toFixed(1)));
  const etaMinutes =
    simStatus === "ARRIVED" ? 0 : Math.round((remainingKm / Math.max(20, cruiseKph)) * 60);
  const estRangeKm = Math.round((soc / 100) * batteryKwh * kmPerKwh);

  // Leaflet map refs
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
      8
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
    (ch: DiscoverableCharger, currentSocVal?: number) => {
      const baseSoc = currentSocVal ?? soc;
      const goal = Math.max(Math.min(90, Math.round(baseSoc) + 22), 80);
      setProximityPrompt(null);
      alertedStationsRef.current.add(ch.station_id);
      chargedStationsRef.current.add(ch.station_id);
      setChargingTarget(ch);
      setChargeStartSoc(baseSoc);
      setChargeGoalSoc(goal);
      setChargeElapsedMs(0);
      setDistanceKm(Math.min(totalRouteKm, Math.max(0, ch.km_along_route)));
      setKwhChargedSession(0);
      setSessionFareInr(0);
      setSimStatus("CHARGING");
    },
    [totalRouteKm, soc]
  );

  const toggleDemoStop = (sid: string) => {
    setAddedStopIds((prev) =>
      prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]
    );
  };

  // Draw route & discoverable chargers
  useEffect(() => {
    const map = mapRef.current;
    const group = baseLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    L.polyline(polyInfo.pts, { color: "#052e2b", weight: 9, opacity: 0.85 }).addTo(group);
    L.polyline(polyInfo.pts, { color: "#10b981", weight: 5, opacity: 0.96 }).addTo(group);

    const endIcon = (lbl: string, bg: string) =>
      L.divIcon({
        className: "",
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `<div style="width:24px;height:24px;border-radius:7px;background:${bg};color:#fff;font-weight:800;font-size:11px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,0.5);">${lbl}</div>`,
      });
    L.marker([corridor.origin_lat, corridor.origin_lon], { icon: endIcon("A", "#0284c7") }).addTo(group);
    L.marker([corridor.dest_lat, corridor.dest_lon], { icon: endIcon("B", "#059669") }).addTo(group);

    const addedSet = new Set(addedStopIds);
    chargers.forEach((ch, idx) => {
      const col = STATE_HEX[ch.truth_state];
      const isAdded = addedSet.has(ch.station_id);
      const isTarget = chargingTarget?.station_id === ch.station_id;
      const dotSize = isTarget || isAdded ? 17 : 13;
      const spotName = ch.station_name.split(" ").slice(0, 2).join(" ");
      const alignRight = idx % 2 === 0;
      const icon = L.divIcon({
        className: "",
        iconSize: [dotSize, dotSize],
        iconAnchor: [dotSize / 2, dotSize / 2],
        html: `<div style="position:relative;width:${dotSize}px;height:${dotSize}px;cursor:pointer;">
          <div style="width:${dotSize}px;height:${dotSize}px;border-radius:9999px;background:${isAdded ? "#0ea5e9" : "#ffffff"};border:3px solid ${isAdded ? "#38bdf8" : col};box-shadow:0 1px 5px rgba(15,23,42,0.5);"></div>
          <div style="position:absolute;top:50%;${alignRight ? `left:${dotSize + 5}px;` : `right:${dotSize + 5}px;`}transform:translateY(-50%);background:rgba(11,17,30,0.85);color:#f8fafc;padding:2px 6px;border-radius:5px;font-size:10px;font-weight:600;white-space:nowrap;border:1px solid ${isAdded ? "rgba(56,189,248,0.6)" : "rgba(255,255,255,0.18)"};">
            ${isAdded ? "[STOP] " : ""}${spotName}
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
  }, [corridor, polyInfo, chargers, addedStopIds, chargingTarget, handleStartChargingAt]);

  // Smoothly update simulated vehicle marker on map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const icon = L.divIcon({
      className: "",
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      html: `<div style="position:relative;width:34px;height:34px;display:flex;align-items:center;justify-content:center;">
        <div style="width:26px;height:26px;border-radius:9999px;background:${
          simStatus === "CHARGING" ? "#0ea5e9" : "#10b981"
        };border:2.5px solid #fff;display:flex;align-items:center;justify-content:center;box-shadow:0 0 14px rgba(16,185,129,0.75);transform:rotate(${Math.round(
        headingDeg
      )}deg);">
          ${
            simStatus === "CHARGING"
              ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="#fff"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`
              : `<svg width="13" height="13" viewBox="0 0 24 24" fill="#052e16"><path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/></svg>`
          }
        </div>
        <div style="position:absolute;top:30px;left:50%;transform:translateX(-50%);background:#080d18;color:${
          simStatus === "CHARGING" ? "#7dd3fc" : "#6ee7b7"
        };border:1px solid rgba(255,255,255,0.22);padding:1px 7px;border-radius:9999px;font-size:10px;font-weight:700;white-space:nowrap;">
          ${simStatus === "CHARGING" ? `CHARGING ${soc.toFixed(0)}%` : `${soc.toFixed(0)}% · ${simStatus === "DRIVING" ? `${cruiseKph} km/h` : simStatus}`}
        </div>
      </div>`,
    });

    if (!vehicleMarkerRef.current) {
      vehicleMarkerRef.current = L.marker(vehiclePos, { icon, zIndexOffset: 900 }).addTo(map);
    } else {
      vehicleMarkerRef.current.setLatLng(vehiclePos);
      vehicleMarkerRef.current.setIcon(icon);
    }
  }, [vehiclePos, headingDeg, simStatus, soc, cruiseKph]);

  // Smooth 20 FPS (50ms) accurate movement + auto-stop-and-charge on Added Stops
  useEffect(() => {
    if (simStatus !== "DRIVING" && simStatus !== "CHARGING") return;

    const tickMs = 50;
    const interval = setInterval(() => {
      if (simStatus === "DRIVING") {
        // Calm accurate speed: 1x = 0.25 km/sec (~15 km per minute) so Expressway curves & hubs are clear
        const kmStep = (cruiseKph / 60) * 0.22 * (tickMs / 1000) * simMultiplier;
        setDistanceKm((prevKm) => {
          const nextKm = Math.min(totalRouteKm, prevKm + kmStep);
          const actualDelta = nextKm - prevKm;
          const kwhUsed = actualDelta / kmPerKwh;
          const pctDrop = (kwhUsed / Math.max(10, batteryKwh)) * 100;
          const approxNextSoc = Math.max(2.0, soc - pctDrop);
          setSoc(approxNextSoc);

          // Check if we reached any ADDED STOP first — automatically park & charge!
          const addedSet = new Set(addedStopIds);
          const addedHit = chargers.find(
            (c) =>
              addedSet.has(c.station_id) &&
              !chargedStationsRef.current.has(c.station_id) &&
              prevKm <= c.km_along_route + 0.1 &&
              nextKm >= c.km_along_route - 0.15
          );
          if (addedHit) {
            chargedStationsRef.current.add(addedHit.station_id);
            alertedStationsRef.current.add(addedHit.station_id);
            const goal = Math.max(Math.min(90, Math.round(approxNextSoc) + 22), 80);
            setChargingTarget(addedHit);
            setChargeStartSoc(approxNextSoc);
            setChargeGoalSoc(goal);
            setChargeElapsedMs(0);
            setKwhChargedSession(0);
            setSessionFareInr(0);
            setProximityPrompt(null);
            setSimStatus("CHARGING");
            return Math.min(totalRouteKm, addedHit.km_along_route);
          }

          // Otherwise check upcoming verified hub proximity (only if not yet added)
          const nearby = chargers.find(
            (c) =>
              !addedSet.has(c.station_id) &&
              !alertedStationsRef.current.has(c.station_id) &&
              c.verified_available &&
              c.km_along_route >= nextKm &&
              c.km_along_route - nextKm <= 6.0 &&
              approxNextSoc < 75
          );
          if (nearby) {
            alertedStationsRef.current.add(nearby.station_id);
            setProximityPrompt({
              charger: nearby,
              distKm: Math.max(0.3, Number((nearby.km_along_route - nextKm).toFixed(1))),
            });
          }

          if (nextKm >= totalRouteKm) {
            setSimStatus("ARRIVED");
          }
          return nextKm;
        });
      } else if (simStatus === "CHARGING" && chargingTarget) {
        setChargeElapsedMs((prevElapsed) => {
          const nextElapsed = prevElapsed + tickMs;
          const frac = Math.min(1, nextElapsed / CHARGE_DWELL_MS);
          const nextSoc = chargeStartSoc + (chargeGoalSoc - chargeStartSoc) * frac;
          const kwhNow = batteryKwh * ((nextSoc - chargeStartSoc) / 100);
          const fareNow = kwhNow * chargingTarget.tariff_inr_per_kwh * 1.18;

          setSoc(nextSoc);
          setKwhChargedSession(kwhNow);
          setSessionFareInr(fareNow);

          if (frac >= 1) {
            setChargingTarget(null);
            setSimStatus("DRIVING");
          }
          return nextElapsed;
        });
      }
    }, tickMs);

    return () => clearInterval(interval);
  }, [
    simStatus,
    cruiseKph,
    simMultiplier,
    totalRouteKm,
    batteryKwh,
    soc,
    addedStopIds,
    chargers,
    chargingTarget,
    chargeStartSoc,
    chargeGoalSoc,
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
        setAddedStopIds(st.selected_stop_ids ?? []);
        setBatteryKwh(payload.batteryKwh);
        setVehicleMaxKw(payload.vehicleMaxKw ?? 60);
        setStartSoc(payload.startSoc);
        setSoc(payload.startSoc);
        setEvName(payload.evLabel ?? `${payload.batteryKwh} kWh EV`);
        setDistanceKm(0);
        setChargingTarget(null);
        setProximityPrompt(null);
        alertedStationsRef.current.clear();
        chargedStationsRef.current.clear();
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
    chargedStationsRef.current.clear();
    setKwhChargedSession(0);
    setSessionFareInr(0);
    setSimStatus("DRIVING");
  };

  const chargePctProgress = Math.min(100, Math.round((chargeElapsedMs / CHARGE_DWELL_MS) * 100));

  return (
    <div className="space-y-4">
      {/* Demo Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-500/35 bg-[#0b1424] px-5 py-3.5 shadow-xl">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-cyan-200">
            Mumbai – Pune Precision Route Demo
          </span>
          <h2 className="mt-1.5 text-base font-bold text-white">
            Simulated Road Journey: {corridor.origin} → {corridor.destination} ({evName})
          </h2>
          <p className="text-xs text-zinc-400">
            Smooth 20 FPS telemetry along the road polyline — add any stop below to auto-park &amp; watch real-time charging.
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300/60 bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
          >
            {simStatus === "DRIVING" ? (
              <>
                <Pause className="h-3.5 w-3.5" strokeWidth={2.4} />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" strokeWidth={2.4} />
                <span>{simStatus === "PAUSED" ? "Resume" : "Start Demo"}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-white/35 hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.2} />
            <span>Restart</span>
          </button>
          <select
            value={simMultiplier}
            onChange={(e) => setSimMultiplier(Number(e.target.value))}
            className="rounded-xl border border-white/15 bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-cyan-200 outline-none"
          >
            <option value={1}>1x Smooth Live</option>
            <option value={2}>2x Steady</option>
            <option value={5}>5x Fast</option>
            <option value={10}>10x Express</option>
          </select>
          <select
            value={cruiseKph}
            onChange={(e) => setCruiseKph(Number(e.target.value))}
            className="rounded-xl border border-white/15 bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-zinc-200 outline-none"
          >
            <option value={50}>50 km/h Cruise</option>
            <option value={64}>64 km/h Standard</option>
            <option value={80}>80 km/h Highway</option>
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

      {/* Telemetry Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-white/12 bg-[#0b111e] px-4 py-3">
          <p className="text-[11px] text-zinc-400">Simulated Battery</p>
          <p className={`mt-1 font-mono text-2xl font-extrabold ${soc < 20 ? "text-rose-400" : "text-emerald-300"}`}>
            {soc.toFixed(1)}%
          </p>
          <p className="text-[10px] text-zinc-400">~{estRangeKm} km range left</p>
        </div>
        <div className="rounded-2xl border border-white/12 bg-[#0b111e] px-4 py-3">
          <p className="text-[11px] text-zinc-400">Distance Travelled</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-white">
            {distanceKm.toFixed(1)} <span className="text-xs font-normal text-zinc-400">km</span>
          </p>
          <p className="text-[10px] text-zinc-400">{Math.round(progressRatio * 100)}% complete</p>
        </div>
        <div className="rounded-2xl border border-white/12 bg-[#0b111e] px-4 py-3">
          <p className="text-[11px] text-zinc-400">Distance Remaining</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-cyan-300">
            {remainingKm} <span className="text-xs font-normal text-zinc-400">km</span>
          </p>
          <p className="text-[10px] text-zinc-400">of {totalRouteKm.toFixed(1)} km route</p>
        </div>
        <div className="rounded-2xl border border-white/12 bg-[#0b111e] px-4 py-3">
          <p className="text-[11px] text-zinc-400">Live Speed</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-white">
            {simStatus === "DRIVING" ? cruiseKph : 0} <span className="text-xs font-normal text-zinc-400">km/h</span>
          </p>
          <p className="text-[10px] text-zinc-400">{simStatus}</p>
        </div>
        <div className="rounded-2xl border border-white/12 bg-[#0b111e] px-4 py-3">
          <p className="text-[11px] text-zinc-400">Remaining ETA</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-white">{etaMinutes} min</p>
          <p className="text-[10px] text-zinc-400">to {corridor.destination}</p>
        </div>
        <div className="rounded-2xl border border-white/12 bg-[#0b111e] px-4 py-3">
          <p className="text-[11px] text-zinc-400">GPS Coordinate</p>
          <p className="mt-1 font-mono text-xs font-bold text-zinc-200">
            {vehiclePos[0].toFixed(4)}, {vehiclePos[1].toFixed(4)}
          </p>
          <p className="text-[10px] text-zinc-400">{evName}</p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="rounded-xl border border-white/12 bg-[#0b111e] px-4 py-2.5">
        <div className="mb-1 flex justify-between text-[11px] text-zinc-400">
          <span>Route Progress ({corridor.origin})</span>
          <span className="font-mono font-bold text-emerald-300">{Math.round(progressRatio * 100)}%</span>
          <span>{corridor.destination}</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-100"
            style={{ width: `${Math.round(progressRatio * 100)}%` }}
          />
        </div>
      </div>

      {/* Upcoming Verified Hub Prompt */}
      {proximityPrompt && simStatus === "DRIVING" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/45 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-100">
          <div>
            <strong>Nearby Verified Charger ({proximityPrompt.distKm} km ahead):</strong>{" "}
            {proximityPrompt.charger.station_name} ({proximityPrompt.charger.effective_kw} kW · ₹
            {proximityPrompt.charger.tariff_inr_per_kwh}/kWh)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleStartChargingAt(proximityPrompt.charger)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300/60 bg-emerald-500 px-3 py-1 font-bold text-zinc-950 hover:bg-emerald-400"
            >
              <Zap className="h-3.5 w-3.5" strokeWidth={2.3} />
              <span>Stop &amp; Charge Here</span>
            </button>
            <button
              type="button"
              onClick={() => setProximityPrompt(null)}
              className="rounded-lg border border-white/20 px-2.5 py-1 text-zinc-300 hover:bg-white/10"
            >
              Continue Direct
            </button>
          </div>
        </div>
      )}

      {/* Active Charging Session Panel */}
      {simStatus === "CHARGING" && chargingTarget && (
        <div className="rounded-2xl border border-sky-400/60 bg-sky-950/40 p-4 text-xs shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-sm font-bold text-sky-200">
                <Zap className="h-4 w-4 animate-pulse text-emerald-300" strokeWidth={2.2} />
                <span>Stopped &amp; Charging at {chargingTarget.station_name}</span>
              </p>
              <p className="mt-0.5 text-zinc-300">
                Delivering{" "}
                <strong className="text-white">
                  {Math.min(vehicleMaxKw, chargingTarget.effective_kw)} kW
                </strong>{" "}
                · Added{" "}
                <strong className="text-emerald-300">+{kwhChargedSession.toFixed(1)} kWh</strong> ·
                Est. Fare{" "}
                <strong className="text-emerald-300">₹{Math.round(sessionFareInr)}</strong> · Goal{" "}
                {chargeGoalSoc}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSoc(chargeGoalSoc);
                setChargingTarget(null);
                setSimStatus("DRIVING");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300/60 bg-emerald-500 px-3.5 py-2 font-bold text-zinc-950 hover:bg-emerald-400"
            >
              <span>Complete &amp; Resume Journey</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.4} />
            </button>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-900">
            <div
              className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-75"
              style={{ width: `${chargePctProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Map + Station Stop Selection */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-2xl border border-white/12 bg-[#0b111e] p-3 shadow-xl">
          <div
            ref={mapContainerRef}
            className="h-[300px] w-full overflow-hidden rounded-xl border border-white/10 sm:h-[380px] md:h-[430px]"
          />
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-white/12 bg-[#0b111e] p-4 shadow-xl">
          <h3 className="text-sm font-bold text-white">Route Stations (Auto-Stop on Added)</h3>
          <p className="mb-3 text-xs text-zinc-400">
            Add a station to auto-park &amp; charge as the EV drives past it, or click Charge Now to test immediately.
          </p>
          <div className="max-h-[370px] space-y-2.5 overflow-y-auto pr-1">
            {chargers.map((ch) => {
              const isAdded = addedStopIds.includes(ch.station_id);
              return (
                <div
                  key={ch.station_id}
                  className={`rounded-xl border p-3 text-xs transition ${
                    isAdded
                      ? "border-sky-400/50 bg-[#111d30]"
                      : "border-white/10 bg-[#080d18]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-zinc-100">{ch.station_name}</span>
                    <span className="font-mono text-emerald-300">{ch.effective_kw} kW</span>
                  </div>
                  <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-zinc-400">
                    <span>Km {ch.km_along_route} · ₹{ch.tariff_inr_per_kwh}/kWh ·</span>
                    {ch.verified_available ? (
                      <span className="inline-flex items-center gap-0.5 text-emerald-300">
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                        <span>Verified</span>
                      </span>
                    ) : (
                      <span>{ch.truth_state}</span>
                    )}
                  </p>
                  <div className="mt-2.5 flex items-center gap-1.5">
                    {isAdded ? (
                      <button
                        type="button"
                        onClick={() => toggleDemoStop(ch.station_id)}
                        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-rose-400/50 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
                      >
                        <X className="h-3 w-3" strokeWidth={2.4} />
                        <span>Cancel Stop</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleDemoStop(ch.station_id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 hover:border-emerald-400/50 hover:text-emerald-200"
                      >
                        <Plus className="h-3 w-3" strokeWidth={2.4} />
                        <span>Add to Route</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleStartChargingAt(ch)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
                    >
                      <Zap className="h-3 w-3" strokeWidth={2.2} />
                      <span>Charge Now</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
