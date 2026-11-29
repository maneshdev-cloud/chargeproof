"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BatteryCharging,
  Car,
  Check,
  ChevronDown,
  Clock,
  Crosshair,
  ExternalLink,
  Navigation,
  Pencil,
  Plus,
  Route,
  SlidersHorizontal,
  X,
  Zap,
} from "lucide-react";
import { ChargerRouteCard } from "@/components/ChargerRouteCard";
import { EvBrandLogo } from "@/components/EvBrandLogo";
import { ModularCheckbox } from "@/components/ModularCheckbox";
import { EvModelSpec, INDIA_EV_CATALOG } from "@/lib/evCatalog";
import { INDIAN_EV_CITIES } from "@/lib/indianCities";
import { CorridorInfo, DiscoverableCharger, TripPlan } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://127.0.0.1:8008";

export interface WaypointInput {
  id: string;
  label: string;
  lat?: number;
  lon?: number;
}

export interface DirectionsPayload {
  origin: string;
  destination: string;
  originLat?: number;
  originLon?: number;
  destLat?: number;
  destLon?: number;
  originAccuracyM?: number | null;
  startSoc?: number;
  batteryKwh?: number;
  vehicleMaxKw?: number;
  hasVehicleSpecs: boolean;
  evModelShort?: string;
  avoidHighways: boolean;
  avoidTolls: boolean;
  waypoints: { label: string; lat?: number; lon?: number }[];
  departureOffsetLabel: string;
  departureOffsetMin: number;
}

interface LocationOption {
  name: string;
  subtitle: string;
  lat?: number;
  lon?: number;
}

export interface ExternalRouteSeed {
  seq: number;
  origin?: string;
  destination?: string;
  startSoc?: number;
  batteryKwh?: number;
  vehicleMaxKw?: number;
  collapseToSummary?: boolean;
}

interface Props {
  hasPlannedRoute: boolean;
  corridor: CorridorInfo;
  tripPlan: TripPlan;
  discoverableChargers: DiscoverableCharger[];
  selectedStopIds: string[];
  selectedStationId: string | null;
  loading: boolean;
  autoMapsPopup: boolean;
  avoidHighways: boolean;
  avoidTolls: boolean;
  navActive: boolean;
  externalOrigin?: { label: string; lat: number; lon: number } | null;
  externalDest?: { label: string; lat: number; lon: number } | null;
  externalRouteSeed?: ExternalRouteSeed | null;
  onToggleAutoMapsPopup: () => void;
  onRequestMapPick: (target: "origin" | "dest") => void;
  onPlanRoute: (payload: DirectionsPayload) => Promise<boolean>;
  onSelectPreset: (
    corridorId: string,
    startSoc?: number,
    batteryKwh?: number,
    vehicleMaxKw?: number,
    avoidHighways?: boolean,
    avoidTolls?: boolean,
    departureOffsetMin?: number,
    hasVehicleSpecs?: boolean
  ) => Promise<boolean>;
  onChangeAvoidFlags: (avoidHighways: boolean, avoidTolls: boolean) => void;
  onSelectStation: (stationId: string) => void;
  onToggleRouteStop: (stationId: string) => void;
  onStartNavigation: () => void;
  onStopNavigation: () => void;
  onCloseDrawer: () => void;
}

const PRESETS = [
  { id: "mumbai-pune", label: "Mumbai → Pune", meta: "145 km", origin: "Mumbai", dest: "Pune" },
  { id: "pune-jalgaon", label: "Pune → Jalgaon", meta: "389 km", origin: "Pune", dest: "Jalgaon" },
  { id: "delhi-jaipur", label: "Delhi → Jaipur", meta: "285 km", origin: "Delhi", dest: "Jaipur" },
];

const DEPARTURE_OPTIONS = [
  { label: "Now", offsetMin: 0 },
  { label: "In 15 mins", offsetMin: 15 },
  { label: "In 30 mins", offsetMin: 30 },
  { label: "In 1 hour", offsetMin: 60 },
  { label: "In 2 hours", offsetMin: 120 },
];

export function DirectionsPanel({
  hasPlannedRoute,
  corridor,
  tripPlan,
  discoverableChargers,
  selectedStopIds,
  selectedStationId,
  loading,
  autoMapsPopup,
  avoidHighways,
  avoidTolls,
  navActive,
  externalOrigin = null,
  externalDest = null,
  externalRouteSeed = null,
  onToggleAutoMapsPopup,
  onRequestMapPick,
  onPlanRoute,
  onSelectPreset,
  onChangeAvoidFlags,
  onSelectStation,
  onToggleRouteStop,
  onStartNavigation,
  onStopNavigation,
  onCloseDrawer,
}: Props) {
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [originCoords, setOriginCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [destCoords, setDestCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [originAccuracyM, setOriginAccuracyM] = useState<number | null>(null);
  const [waypoints, setWaypoints] = useState<WaypointInput[]>([]);

  const [startSocStr, setStartSocStr] = useState("");
  const [batteryKwhStr, setBatteryKwhStr] = useState("");
  const [selectedModelId, setSelectedModelId] = useState("");
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [vehicleMaxKw, setVehicleMaxKw] = useState<number | undefined>(undefined);
  const [plannedEvLabel, setPlannedEvLabel] = useState<string>("");
  const [plannedEvBrand, setPlannedEvBrand] = useState<string>("");

  const [editingInputs, setEditingInputs] = useState(true);
  const [departureOpt, setDepartureOpt] = useState(DEPARTURE_OPTIONS[0]);
  const [openMenu, setOpenMenu] = useState<"now" | "avoid" | "presets" | null>(null);
  const [openLocDropdown, setOpenLocDropdown] = useState<string | null>(null);
  const [remoteOpts, setRemoteOpts] = useState<LocationOption[]>([]);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [formHint, setFormHint] = useState<string | null>(null);

  const [prevExtOrigin, setPrevExtOrigin] = useState(externalOrigin);
  if (externalOrigin !== prevExtOrigin) {
    setPrevExtOrigin(externalOrigin);
    if (externalOrigin) {
      setOrigin(externalOrigin.label);
      setOriginCoords({ lat: externalOrigin.lat, lon: externalOrigin.lon });
      setOriginAccuracyM(null);
      setEditingInputs(true);
      setFormHint(null);
    }
  }

  const [prevExtDest, setPrevExtDest] = useState(externalDest);
  if (externalDest !== prevExtDest) {
    setPrevExtDest(externalDest);
    if (externalDest) {
      setDestination(externalDest.label);
      setDestCoords({ lat: externalDest.lat, lon: externalDest.lon });
      setEditingInputs(true);
      setFormHint(null);
    }
  }

  const [prevSeedSeq, setPrevSeedSeq] = useState<number | null>(null);
  if (externalRouteSeed && externalRouteSeed.seq !== prevSeedSeq) {
    setPrevSeedSeq(externalRouteSeed.seq);
    if (externalRouteSeed.origin !== undefined) {
      setOrigin(externalRouteSeed.origin);
      setOriginCoords(null);
    }
    if (externalRouteSeed.destination !== undefined) {
      setDestination(externalRouteSeed.destination);
      setDestCoords(null);
    }
    if (externalRouteSeed.startSoc !== undefined) {
      setStartSocStr(String(Math.round(externalRouteSeed.startSoc)));
    }
    if (externalRouteSeed.batteryKwh !== undefined) {
      setBatteryKwhStr(String(externalRouteSeed.batteryKwh));
    }
    if (externalRouteSeed.vehicleMaxKw !== undefined) {
      setVehicleMaxKw(externalRouteSeed.vehicleMaxKw);
    }
    setEditingInputs(!externalRouteSeed.collapseToSummary);
    setFormHint(null);
  }

  const groupedBrands = useMemo(() => {
    const map = new Map<string, EvModelSpec[]>();
    for (const item of INDIA_EV_CATALOG) {
      const list = map.get(item.brand) ?? [];
      list.push(item);
      map.set(item.brand, list);
    }
    return Array.from(map.entries());
  }, []);

  const selectedModel = useMemo(
    () => INDIA_EV_CATALOG.find((m) => m.id === selectedModelId) ?? null,
    [selectedModelId]
  );

  const activeSearchQuery = useMemo(() => {
    if (openLocDropdown === "origin") return origin;
    if (openLocDropdown === "dest") return destination;
    if (openLocDropdown) {
      return waypoints.find((w) => w.id === openLocDropdown)?.label ?? "";
    }
    return "";
  }, [openLocDropdown, origin, destination, waypoints]);

  useEffect(() => {
    const q = activeSearchQuery.trim();
    if (!openLocDropdown || q.length < 3) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/location/search?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          setRemoteOpts(
            (data.results ?? []).map(
              (r: { name: string; display_name: string; lat: number; lon: number }) => ({
                name: r.name,
                subtitle: r.display_name,
                lat: r.lat,
                lon: r.lon,
              })
            )
          );
        }
      } catch {
        // ignore search errors
      }
    }, 240);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [activeSearchQuery, openLocDropdown]);

  const filteredLocMatches: LocationOption[] = useMemo(() => {
    const q = activeSearchQuery.trim().toLowerCase();
    const local = (q
      ? INDIAN_EV_CITIES.filter(
          (c) => c.name.toLowerCase().includes(q) || c.state.toLowerCase().includes(q)
        )
      : INDIAN_EV_CITIES.slice(0, 8)
    ).map((c) => ({ name: c.name, subtitle: c.state }));
    if (q.length >= 3 && remoteOpts.length > 0) {
      const merged = [...remoteOpts];
      for (const l of local) {
        if (!merged.some((m) => m.name.toLowerCase() === l.name.toLowerCase())) {
          merged.push(l);
        }
      }
      return merged.slice(0, 7);
    }
    return local.slice(0, 7);
  }, [activeSearchQuery, remoteOpts]);

  const handleUseGpsLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setFormHint("GPS unavailable in this browser — pick a city or pin on map.");
      return;
    }
    setGpsBusy(true);
    setFormHint(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const accM = pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null;
        let label = `My Location (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
        try {
          const res = await fetch(`${API_BASE}/api/location/reverse?lat=${lat}&lon=${lon}`);
          if (res.ok) {
            const data = await res.json();
            if (data.label) label = `${data.label} (GPS)`;
          }
        } catch {
          // keep coord fallback
        }
        setOrigin(label);
        setOriginCoords({ lat, lon });
        setOriginAccuracyM(accM);
        setOpenLocDropdown(null);
        setGpsBusy(false);
      },
      () => {
        setGpsBusy(false);
        setFormHint("Location permission denied — choose a city or pin on map.");
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 0 }
    );
  };

  const handleModelChange = (modelId: string) => {
    setSelectedModelId(modelId);
    setFormHint(null);
    const model = INDIA_EV_CATALOG.find((m) => m.id === modelId);
    if (!model || model.variants.length === 0) {
      setSelectedVariantId("");
      setVehicleMaxKw(undefined);
      return;
    }
    const first = model.variants[0];
    setSelectedVariantId(first.id);
    setBatteryKwhStr(String(first.batteryKwh));
    setVehicleMaxKw(first.maxDcKw);
  };

  const handleVariantChange = (variantId: string) => {
    setSelectedVariantId(variantId);
    setFormHint(null);
    const variant = selectedModel?.variants.find((v) => v.id === variantId);
    if (variant) {
      setBatteryKwhStr(String(variant.batteryKwh));
      setVehicleMaxKw(variant.maxDcKw);
    }
  };

  const handleSwapLocations = () => {
    setOrigin(destination);
    setDestination(origin);
    setOriginCoords(destCoords);
    setDestCoords(originCoords);
    setOriginAccuracyM(null);
    setOpenLocDropdown(null);
  };

  const handleAddWaypoint = () => {
    if (waypoints.length >= 2) return;
    setWaypoints((prev) => [...prev, { id: `wp-${Date.now()}`, label: "" }]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const o = origin.trim();
    const d = destination.trim();
    const rawKwh = batteryKwhStr.trim();
    const rawSoc = startSocStr.trim();
    const kwh = rawKwh ? Number(rawKwh) : undefined;
    const soc = rawSoc ? Number(rawSoc) : undefined;

    if (!o || !d) {
      setFormHint("Enter both starting point and destination.");
      return;
    }
    if (kwh !== undefined && (Number.isNaN(kwh) || kwh < 12 || kwh > 160)) {
      setFormHint("EV pack capacity must be between 12 and 160 kWh (or leave blank).");
      return;
    }
    if (soc !== undefined && (Number.isNaN(soc) || soc < 5 || soc > 100)) {
      setFormHint("Battery percentage must be between 5% and 100% (or leave blank).");
      return;
    }

    const hasSpecs = kwh !== undefined || soc !== undefined;
    setFormHint(null);
    const modelShort = selectedModel
      ? selectedModel.model
      : kwh !== undefined
      ? `${kwh} kWh EV`
      : "Standard EV (40 kWh est.)";
    setPlannedEvLabel(modelShort);
    setPlannedEvBrand(selectedModel?.brand ?? "");

    const ok = await onPlanRoute({
      origin: o,
      destination: d,
      originLat: originCoords?.lat,
      originLon: originCoords?.lon,
      destLat: destCoords?.lat,
      destLon: destCoords?.lon,
      originAccuracyM,
      startSoc: soc,
      batteryKwh: kwh,
      vehicleMaxKw,
      hasVehicleSpecs: hasSpecs,
      evModelShort: modelShort,
      avoidHighways,
      avoidTolls,
      waypoints: waypoints
        .filter((w) => w.label.trim().length > 0)
        .map((w) => ({ label: w.label.trim(), lat: w.lat, lon: w.lon })),
      departureOffsetLabel: departureOpt.label,
      departureOffsetMin: departureOpt.offsetMin,
    });
    if (ok) {
      setEditingInputs(false);
      setOpenMenu(null);
      setOpenLocDropdown(null);
    }
  };

  const handleQuickPreset = async (preset: (typeof PRESETS)[number]) => {
    setOrigin(preset.origin);
    setDestination(preset.dest);
    setOriginCoords(null);
    setDestCoords(null);
    setOpenMenu(null);
    const rawKwh = batteryKwhStr.trim();
    const rawSoc = startSocStr.trim();
    const kwh = rawKwh ? Number(rawKwh) : undefined;
    const soc = rawSoc ? Number(rawSoc) : undefined;
    const hasSpecs = kwh !== undefined || soc !== undefined;
    const modelShort = selectedModel
      ? selectedModel.model
      : kwh !== undefined
      ? `${kwh} kWh EV`
      : "Standard EV (40 kWh est.)";
    setPlannedEvLabel(modelShort);
    setPlannedEvBrand(selectedModel?.brand ?? "");
    const ok = await onSelectPreset(
      preset.id,
      soc,
      kwh,
      vehicleMaxKw,
      avoidHighways,
      avoidTolls,
      departureOpt.offsetMin,
      hasSpecs
    );
    if (ok) {
      setEditingInputs(false);
    }
  };

  const selectedSet = useMemo(() => new Set(selectedStopIds), [selectedStopIds]);
  const bothPlacesFilled = origin.trim().length > 0 && destination.trim().length > 0;
  const avoidCount = (avoidHighways ? 1 : 0) + (avoidTolls ? 1 : 0);

  // =========================================================================
  // STAGE 3: ACTIVE TRIP CARD + RANGE FEASIBILITY + ROUTE CHARGERS + NAVIGATION
  // =========================================================================
  if (hasPlannedRoute && !editingInputs) {
    const chipEvName = plannedEvLabel || selectedModel?.model || `${tripPlan.battery_kwh} kWh EV`;
    const stopsCount = tripPlan.pit_stops_count;
    const estDestSoc =
      tripPlan.dest_arrival_soc_pct ??
      Math.round(
        tripPlan.start_soc -
          (corridor.distance_km / Math.max(100, tripPlan.effective_range_km)) * 100
      );
    const clampedBar = Math.max(0, Math.min(100, estDestSoc));
    const rangeHealthy = estDestSoc >= 15;
    const rangeCritical = estDestSoc < 5;

    return (
      <div className="flex h-full min-h-0 max-h-[58dvh] flex-col p-3 md:max-h-[calc(100vh-26px)] md:p-4">
        {/* Header Bar */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
              <Zap className="h-3.5 w-3.5" strokeWidth={2.2} />
            </span>
            <h2 className="text-base font-bold tracking-tight text-white">Active Trip Plan</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEditingInputs(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-emerald-400/50 hover:bg-emerald-500/10 hover:text-white"
            >
              <Pencil className="h-3 w-3" strokeWidth={2} />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={onCloseDrawer}
              title="Collapse drawer and stretch map"
              aria-label="Close Directions drawer"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-zinc-300 transition hover:border-white/30 hover:bg-white/15 hover:text-white"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Clickable Collapsed Route Chip with Dedicated Company Brand Logo */}
        <button
          type="button"
          onClick={() => setEditingInputs(true)}
          title="Click to edit origin, destination, EV pack, or avoid rules"
          className="mb-2.5 flex w-full items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#0f1728]/90 px-3 py-2 text-left transition hover:border-emerald-400/50 hover:bg-[#131e33]"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-cyan-400/40 bg-cyan-500/15 text-cyan-200">
              <ArrowRight className="h-3 w-3" strokeWidth={2.2} />
            </span>
            <span className="truncate text-xs font-medium text-zinc-100">
              {corridor.origin} → {corridor.destination} · {chipEvName} ·{" "}
              {Math.round(tripPlan.start_soc)}%
            </span>
          </div>
          <EvBrandLogo brand={plannedEvBrand || selectedModel?.brand} size={18} showLabel />
        </button>

        {/* Active Avoid / Departure Badges */}
        {(avoidHighways || avoidTolls || departureOpt.offsetMin > 0) && (
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {departureOpt.offsetMin > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-200">
                <Clock className="h-3 w-3" strokeWidth={2} />
                Depart {departureOpt.label}
              </span>
            )}
            {avoidHighways && (
              <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-200">
                No Highways
              </span>
            )}
            {avoidTolls && (
              <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-200">
                No Tolls
              </span>
            )}
          </div>
        )}

        {/* EV Battery Range Feasibility Bar (ChargeProof Telemetry Signature) */}
        <div className="mb-3 rounded-xl border border-white/12 bg-[#0d1424] px-3 py-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1 font-medium text-zinc-300">
              <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" strokeWidth={2.1} />
              <span>Est. Arrival SoC</span>
            </span>
            <span
              className={`font-bold tabular-nums ${
                rangeHealthy
                  ? "text-emerald-300"
                  : rangeCritical
                  ? "text-rose-300"
                  : "text-amber-300"
              }`}
            >
              {estDestSoc <= 0 ? "0% (Add Stop)" : `${Math.round(estDestSoc)}% at dest`}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className={`h-full transition-all duration-300 ${
                rangeHealthy
                  ? "bg-gradient-to-r from-cyan-400 to-emerald-400"
                  : rangeCritical
                  ? "bg-rose-500"
                  : "bg-amber-400"
              }`}
              style={{ width: `${Math.max(4, clampedBar)}%` }}
            />
          </div>
        </div>

        {/* 3 Bordered Key Metrics */}
        <div className="mb-3 grid grid-cols-3 gap-1.5 text-center sm:gap-2">
          <div className="rounded-xl border border-white/15 bg-[#0e1628] py-2 px-1.5">
            <p className="text-sm font-bold tabular-nums text-white sm:text-base">
              ₹{Math.round(tripPlan.total_fare_inr)}
            </p>
            <p className="text-[10px] font-medium text-zinc-400">Est. Charging Fare</p>
          </div>
          <div className="rounded-xl border border-emerald-400/25 bg-[#0e1a24] py-2 px-1.5">
            <p className="text-sm font-bold tabular-nums text-emerald-300 sm:text-base">
              ₹{Math.round(tripPlan.wallet_waste_avoided_inr)}
            </p>
            <p className="text-[10px] font-medium text-zinc-400">Money Saved</p>
          </div>
          <div className="rounded-xl border border-cyan-400/25 bg-[#0e172a] py-2 px-1.5">
            <p className="text-sm font-bold tabular-nums text-cyan-300 sm:text-base">
              {stopsCount} {stopsCount === 1 ? "Stop" : "Stops"}
            </p>
            <p className="text-[10px] font-medium text-zinc-400">Selected Stops</p>
          </div>
        </div>

        {/* Scrollable Charger Cards */}
        <div className="mb-2 flex items-center justify-between text-[11px] text-zinc-400">
          <span className="font-semibold text-zinc-200">
            Chargers Along Route ({discoverableChargers.length})
          </span>
          <span className="text-emerald-300/90 tabular-nums">
            {tripPlan.verified_along_route_count ?? 0} verified
          </span>
        </div>

        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
          {discoverableChargers.map((ch) => (
            <ChargerRouteCard
              key={ch.station_id}
              charger={ch}
              startSoc={tripPlan.start_soc}
              effectiveRangeKm={tripPlan.effective_range_km}
              avgSpeedKph={tripPlan.avg_speed_kph}
              isAdded={selectedSet.has(ch.station_id)}
              isSelected={selectedStationId === ch.station_id}
              onSelect={onSelectStation}
              onToggleStop={onToggleRouteStop}
            />
          ))}
        </div>

        {/* Bottom Sticky CTA */}
        <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={navActive ? onStopNavigation : onStartNavigation}
            className={`flex-1 rounded-xl border px-4 py-2 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] transition ${
              navActive
                ? "border-rose-300/60 bg-rose-500 text-white hover:bg-rose-400"
                : "border-emerald-300/70 bg-gradient-to-r from-emerald-500 to-teal-400 text-zinc-950 shadow-[0_8px_22px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.35)] hover:from-emerald-400 hover:to-teal-300"
            }`}
          >
            <span className="inline-flex items-center justify-center gap-1.5 text-sm font-bold leading-tight">
              <Navigation className="h-3.5 w-3.5" strokeWidth={2.3} />
              <span>{navActive ? "Stop Navigation" : "Start Navigation"}</span>
            </span>
            <span className="block text-[10px] font-medium opacity-80">
              {navActive ? "Simulated Drive Active" : "Live Tracked EV Route"}
            </span>
          </button>

          {tripPlan.google_maps_url && (
            <a
              href={tripPlan.google_maps_url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open in Google Maps"
              className="inline-flex h-[46px] items-center justify-center gap-1 rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-3 text-xs font-semibold text-cyan-200 transition hover:border-cyan-300/70 hover:bg-cyan-500/25"
            >
              <span>Maps</span>
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={2.1} />
            </a>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // STAGE 1 & STAGE 2: CHARGEPROOF CORRIDOR ROUTE BUILDER
  // =========================================================================
  return (
    <div className="flex h-full min-h-0 max-h-[58dvh] flex-col p-3 md:max-h-[calc(100vh-26px)] md:p-4">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-white">Route Planner</h2>
          <p className="text-[11px] text-zinc-400">Configure endpoints, avoid rules &amp; EV pack</p>
        </div>
        <div className="flex items-center gap-1.5">
          {hasPlannedRoute && tripPlan.google_maps_url && (
            <a
              href={tripPlan.google_maps_url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open in Google Maps"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-zinc-200 transition hover:border-white/30 hover:bg-white/15"
            >
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
            </a>
          )}
          <button
            type="button"
            onClick={onCloseDrawer}
            title="Collapse drawer and stretch map"
            aria-label="Close Directions drawer"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-zinc-300 transition hover:border-white/30 hover:bg-white/15 hover:text-white"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {/* Mode & Presets Bar */}
      <div className="relative mb-3 grid grid-cols-3 gap-1.5">
        <button
          type="button"
          className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/50 bg-gradient-to-r from-emerald-500/25 to-cyan-500/15 py-2 text-xs font-semibold text-emerald-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]"
        >
          <Car className="h-3.5 w-3.5 text-emerald-300" strokeWidth={2.2} />
          <span>EV Drive</span>
        </button>

        <button
          type="button"
          onClick={() => setOpenMenu((cur) => (cur === "presets" ? null : "presets"))}
          className="flex items-center justify-center gap-1 rounded-xl border border-white/15 bg-[#0e1628] py-2 text-xs font-medium text-zinc-200 transition hover:border-white/30 hover:bg-[#131e33]"
        >
          <Route className="h-3.5 w-3.5 text-cyan-300" strokeWidth={2} />
          <span>Presets</span>
          <ChevronDown className="h-3 w-3 text-zinc-400" strokeWidth={2.2} />
        </button>

        <button
          type="button"
          onClick={handleSwapLocations}
          disabled={!origin && !destination}
          className="flex items-center justify-center gap-1 rounded-xl border border-white/15 bg-[#0e1628] py-2 text-xs font-medium text-zinc-200 transition hover:border-white/30 hover:bg-[#131e33] disabled:opacity-40"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={2} />
          <span>Swap</span>
        </button>

        {openMenu === "presets" && (
          <div className="absolute left-0 right-0 top-full z-[950] mt-1.5 rounded-xl border border-white/20 bg-[#090f1d]/95 p-1.5 shadow-2xl backdrop-blur-md">
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Verified Highway Corridors
            </p>
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => void handleQuickPreset(p)}
                className="flex w-full items-center justify-between rounded-lg border border-transparent px-2.5 py-2 text-left text-xs text-zinc-200 transition hover:border-emerald-400/35 hover:bg-emerald-500/10"
              >
                <span className="font-medium">{p.label}</span>
                <span className="text-[10px] text-zinc-400">{p.meta}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        autoComplete="off"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpenLocDropdown(null);
            setOpenMenu(null);
          }
        }}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-4 pr-0.5"
      >
        {/* Waypoints Builder Card (Distinct A / S1 / B Tags) */}
        <div className="relative rounded-xl border border-white/15 bg-[#0e1628] divide-y divide-white/10">
          {/* FROM row */}
          <div className="relative flex items-center gap-2.5 px-3 py-2.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-cyan-400/55 bg-cyan-500/20 text-[10px] font-extrabold text-cyan-200">
              A
            </span>
            <input
              value={origin}
              onFocus={() => setOpenLocDropdown("origin")}
              onClick={() => setOpenLocDropdown("origin")}
              onBlur={() =>
                setTimeout(() => setOpenLocDropdown((cur) => (cur === "origin" ? null : cur)), 180)
              }
              onChange={(e) => {
                setOrigin(e.target.value);
                setOriginCoords(null);
                setOpenLocDropdown("origin");
                setFormHint(null);
              }}
              placeholder="Starting point or GPS"
              className="w-full bg-transparent text-xs font-medium text-white placeholder:text-zinc-500 outline-none"
            />
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleUseGpsLocation();
                }}
                title="Use GPS Location"
                className="flex h-6 w-6 items-center justify-center rounded-md border border-white/12 bg-white/[0.04] text-zinc-300 transition hover:border-emerald-400/50 hover:bg-emerald-500/15 hover:text-emerald-300"
              >
                {gpsBusy ? (
                  <span className="text-[10px]">…</span>
                ) : (
                  <Navigation className="h-3 w-3" strokeWidth={2.1} />
                )}
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setOpenLocDropdown(null);
                  onRequestMapPick("origin");
                }}
                title="Pin Start on Map"
                className="flex h-6 w-6 items-center justify-center rounded-md border border-white/12 bg-white/[0.04] text-zinc-300 transition hover:border-cyan-400/50 hover:bg-cyan-500/15 hover:text-cyan-300"
              >
                <Crosshair className="h-3 w-3" strokeWidth={2.1} />
              </button>
            </div>

            {openLocDropdown === "origin" && (
              <div className="absolute left-0 right-0 top-full z-[960] mt-1 max-h-56 overflow-y-auto rounded-xl border border-white/20 bg-[#080e1b] p-1.5 shadow-2xl">
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleUseGpsLocation();
                  }}
                  className="mb-1 flex w-full items-center gap-2 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1.5 text-left text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                >
                  <Navigation className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
                  <span>{gpsBusy ? "Fetching GPS…" : "Your Location (GPS)"}</span>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setOpenLocDropdown(null);
                    onRequestMapPick("origin");
                  }}
                  className="mb-1 flex w-full items-center gap-2 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1.5 text-left text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25"
                >
                  <Crosshair className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
                  <span>Pin Start (A) on map</span>
                </button>
                {filteredLocMatches.map((city) => (
                  <button
                    key={`o-${city.name}-${city.subtitle}`}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setOrigin(city.lat ? city.subtitle.split(",").slice(0, 2).join(", ") : city.name);
                      setOriginCoords(city.lat && city.lon ? { lat: city.lat, lon: city.lon } : null);
                      setOriginAccuracyM(null);
                      setOpenLocDropdown(null);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-200 hover:bg-white/10"
                  >
                    <span className="truncate font-medium">{city.name}</span>
                    <span className="max-w-[110px] truncate text-[10px] text-zinc-500">
                      {city.subtitle}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Optional Intermediate Stop rows */}
          {waypoints.map((wp, idx) => (
            <div key={wp.id} className="relative flex items-center gap-2.5 px-3 py-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-amber-400/50 bg-amber-500/20 text-[10px] font-bold text-amber-200">
                S{idx + 1}
              </span>
              <input
                value={wp.label}
                onFocus={() => setOpenLocDropdown(wp.id)}
                onBlur={() =>
                  setTimeout(() => setOpenLocDropdown((cur) => (cur === wp.id ? null : cur)), 180)
                }
                onChange={(e) => {
                  const val = e.target.value;
                  setWaypoints((prev) =>
                    prev.map((item) =>
                      item.id === wp.id ? { ...item, label: val, lat: undefined, lon: undefined } : item
                    )
                  );
                  setOpenLocDropdown(wp.id);
                }}
                placeholder="Intermediate city or stop…"
                className="w-full bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none"
              />
              <button
                type="button"
                onClick={() => setWaypoints((prev) => prev.filter((item) => item.id !== wp.id))}
                aria-label="Remove stop"
                className="flex h-5 w-5 items-center justify-center rounded border border-white/12 bg-white/5 text-zinc-400 hover:border-rose-400/50 hover:text-rose-300"
              >
                <X className="h-3 w-3" strokeWidth={2.2} />
              </button>

              {openLocDropdown === wp.id && (
                <div className="absolute left-0 right-0 top-full z-[960] mt-1 max-h-48 overflow-y-auto rounded-xl border border-white/20 bg-[#080e1b] p-1.5 shadow-2xl">
                  {filteredLocMatches.map((city) => (
                    <button
                      key={`w-${wp.id}-${city.name}-${city.subtitle}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        const lbl = city.lat ? city.subtitle.split(",").slice(0, 2).join(", ") : city.name;
                        setWaypoints((prev) =>
                          prev.map((item) =>
                            item.id === wp.id
                              ? { ...item, label: lbl, lat: city.lat, lon: city.lon }
                              : item
                          )
                        );
                        setOpenLocDropdown(null);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-200 hover:bg-white/10"
                    >
                      <span className="truncate font-medium">{city.name}</span>
                      <span className="max-w-[110px] truncate text-[10px] text-zinc-500">
                        {city.subtitle}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {/* TO row */}
          <div className="relative flex items-center gap-2.5 px-3 py-2.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-emerald-300/60 bg-emerald-500 text-[10px] font-extrabold text-zinc-950">
              B
            </span>
            <input
              value={destination}
              onFocus={() => setOpenLocDropdown("dest")}
              onClick={() => setOpenLocDropdown("dest")}
              onBlur={() =>
                setTimeout(() => setOpenLocDropdown((cur) => (cur === "dest" ? null : cur)), 180)
              }
              onChange={(e) => {
                setDestination(e.target.value);
                setDestCoords(null);
                setOpenLocDropdown("dest");
                setFormHint(null);
              }}
              placeholder="Destination city or address"
              className="w-full bg-transparent text-xs font-medium text-white placeholder:text-zinc-500 outline-none"
            />
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setOpenLocDropdown(null);
                onRequestMapPick("dest");
              }}
              title="Pin Destination on Map"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/12 bg-white/[0.04] text-zinc-300 transition hover:border-emerald-400/50 hover:bg-emerald-500/15 hover:text-emerald-300"
            >
              <Crosshair className="h-3 w-3" strokeWidth={2.1} />
            </button>

            {openLocDropdown === "dest" && (
              <div className="absolute left-0 right-0 top-full z-[960] mt-1 max-h-56 overflow-y-auto rounded-xl border border-white/20 bg-[#080e1b] p-1.5 shadow-2xl">
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setOpenLocDropdown(null);
                    onRequestMapPick("dest");
                  }}
                  className="mb-1 flex w-full items-center gap-2 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1.5 text-left text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/25"
                >
                  <Crosshair className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
                  <span>Pin Destination (B) on map</span>
                </button>
                {filteredLocMatches.map((city) => (
                  <button
                    key={`d-${city.name}-${city.subtitle}`}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setDestination(city.lat ? city.subtitle.split(",").slice(0, 2).join(", ") : city.name);
                      setDestCoords(city.lat && city.lon ? { lat: city.lat, lon: city.lon } : null);
                      setOpenLocDropdown(null);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-200 hover:bg-white/10"
                  >
                    <span className="truncate font-medium">{city.name}</span>
                    <span className="max-w-[110px] truncate text-[10px] text-zinc-500">
                      {city.subtitle}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* + Add Stop */}
          {waypoints.length < 2 && (
            <button
              type="button"
              onClick={handleAddWaypoint}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-zinc-400 transition hover:bg-white/5 hover:text-emerald-200"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-md border border-white/15 bg-white/5 text-zinc-300">
                <Plus className="h-3 w-3" strokeWidth={2.6} />
              </span>
              <span>Add Waypoint</span>
            </button>
          )}
        </div>

        {/* Departure & Routing Rules */}
        <div className="relative mt-3 flex flex-wrap items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((cur) => (cur === "now" ? null : "now"))}
              className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#0e1628] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/35"
            >
              <Clock className="h-3 w-3 text-cyan-300" strokeWidth={2} />
              <span>{departureOpt.label}</span>
              <ChevronDown className="h-3 w-3 text-zinc-400" strokeWidth={2.2} />
            </button>

            {openMenu === "now" && (
              <div className="absolute left-0 top-full z-[950] mt-1 w-36 rounded-xl border border-white/20 bg-[#080e1b] p-1 shadow-2xl">
                {DEPARTURE_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setDepartureOpt(opt);
                      setOpenMenu(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                      departureOpt.label === opt.label
                        ? "bg-emerald-500/20 font-semibold text-emerald-200"
                        : "text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {departureOpt.label === opt.label && <Check className="h-3 w-3" strokeWidth={2.4} />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((cur) => (cur === "avoid" ? null : "avoid"))}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                avoidCount > 0
                  ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                  : "border-white/20 bg-[#0e1628] text-zinc-200 hover:border-white/35"
              }`}
            >
              <SlidersHorizontal className="h-3 w-3 opacity-80" strokeWidth={2} />
              <span>{avoidCount > 0 ? `Avoid (${avoidCount})` : "Avoid Rules"}</span>
              <ChevronDown className="h-3 w-3 opacity-80" strokeWidth={2.2} />
            </button>

            {openMenu === "avoid" && (
              <div className="absolute left-0 top-full z-[950] mt-1 w-60 space-y-1.5 rounded-xl border border-white/20 bg-[#080e1b] p-2.5 shadow-2xl">
                <div className="flex items-center justify-between gap-2 px-0.5 pb-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Routing Constraints
                  </p>
                  <button
                    type="button"
                    onClick={() => setOpenMenu(null)}
                    aria-label="Close routing constraints"
                    className="flex h-5 w-5 items-center justify-center rounded-md border border-white/15 bg-white/[0.06] text-zinc-300 transition hover:border-white/35 hover:bg-white/15 hover:text-white"
                  >
                    <X className="h-3 w-3" strokeWidth={2.3} />
                  </button>
                </div>
                <ModularCheckbox
                  checked={avoidHighways}
                  onChange={(v) => onChangeAvoidFlags(v, avoidTolls)}
                  label="Avoid Highways"
                  accent="amber"
                />
                <ModularCheckbox
                  checked={avoidTolls}
                  onChange={(v) => onChangeAvoidFlags(avoidHighways, v)}
                  label="Avoid Tolls"
                  accent="amber"
                />
              </div>
            )}
          </div>
        </div>

        {/* STAGE 2: OPTIONAL EV DETAILS & INSTANT PLAN ROUTE WHEN FROM & TO FILLED */}
        {bothPlacesFilled && (
          <div className="mt-4 space-y-3 rounded-xl border border-emerald-400/35 bg-[#0d1626] p-3.5 shadow-lg">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                Vehicle &amp; Battery Profile
              </p>
              <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[9px] font-medium text-zinc-300">
                Optional
              </span>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="text-[11px] font-medium text-zinc-400">
                  EV Model
                </label>
                {selectedModel && <EvBrandLogo brand={selectedModel.brand} size={14} showLabel />}
              </div>
              <select
                value={selectedModelId}
                onChange={(e) => handleModelChange(e.target.value)}
                className="h-9 w-full rounded-lg border border-white/15 bg-[#070b14] px-2.5 text-xs font-medium text-white outline-none focus:border-emerald-400"
              >
                <option value="">Select your EV model…</option>
                {groupedBrands.map(([brand, models]) => (
                  <optgroup key={brand} label={brand}>
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.brand} {m.model}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                Variant
              </label>
              <select
                value={selectedVariantId}
                disabled={!selectedModel}
                onChange={(e) => handleVariantChange(e.target.value)}
                className="h-9 w-full rounded-lg border border-white/15 bg-[#070b14] px-2.5 text-xs font-medium text-white outline-none focus:border-emerald-400 disabled:opacity-50"
              >
                <option value="">
                  {selectedModel ? "Choose variant…" : "Or enter kWh pack manually"}
                </option>
                {selectedModel?.variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  EV Pack (kWh)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={12}
                  max={160}
                  value={batteryKwhStr}
                  onChange={(e) => {
                    setBatteryKwhStr(e.target.value);
                    setFormHint(null);
                  }}
                  placeholder="e.g. 35"
                  className="h-9 w-full rounded-lg border border-white/15 bg-[#070b14] px-2.5 text-xs font-semibold tabular-nums text-white outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  Battery (%)
                </label>
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={startSocStr}
                  onChange={(e) => {
                    setStartSocStr(e.target.value);
                    setFormHint(null);
                  }}
                  placeholder="e.g. 60"
                  className="h-9 w-full rounded-lg border border-white/15 bg-[#070b14] px-2.5 text-xs font-semibold tabular-nums text-white outline-none focus:border-emerald-400"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-zinc-500">SoC:</span>
              {[20, 40, 60, 80].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setStartSocStr(String(pct))}
                  className={`flex-1 rounded-md border py-1 text-[11px] tabular-nums transition ${
                    Number(startSocStr) === pct
                      ? "border-emerald-400 bg-emerald-500/20 font-semibold text-emerald-200"
                      : "border-white/15 bg-[#070b14] text-zinc-400 hover:border-white/30 hover:text-white"
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>

            <ModularCheckbox
              checked={autoMapsPopup}
              onChange={onToggleAutoMapsPopup}
              label="Google Maps handoff popup"
              description="Open external export prompt after planning"
              accent="cyan"
            />

            {formHint && (
              <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                {formHint}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="h-10 w-full rounded-xl border border-emerald-300/70 bg-gradient-to-r from-emerald-500 to-teal-400 text-sm font-bold text-zinc-950 shadow-[0_8px_22px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.35)] transition hover:from-emerald-400 hover:to-teal-300 disabled:opacity-50"
            >
              {loading ? "Calculating EV Route…" : "Plan Route"}
            </button>
          </div>
        )}

        {!bothPlacesFilled && (
          <div className="mt-3 rounded-xl border border-white/10 bg-[#0d1424]/70 p-3 text-center text-xs text-zinc-400">
            Enter <strong className="text-zinc-200">A (From)</strong> &amp;{" "}
            <strong className="text-zinc-200">B (To)</strong> above — or choose{" "}
            <strong className="text-cyan-300">Presets</strong> — to plan your route.
          </div>
        )}
      </form>
    </div>
  );
}
