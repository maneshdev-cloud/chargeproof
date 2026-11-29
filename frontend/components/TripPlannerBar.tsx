"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, ChevronDown, Crosshair, History, Navigation } from "lucide-react";
import { ModularCheckbox } from "@/components/ModularCheckbox";
import { EvModelSpec, INDIA_EV_CATALOG } from "@/lib/evCatalog";
import { INDIAN_EV_CITIES } from "@/lib/indianCities";
import { CorridorInfo, RouteHistoryItem } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://127.0.0.1:8008";

export interface RouteSearchPayload {
  origin: string;
  destination: string;
  originLat?: number;
  originLon?: number;
  destLat?: number;
  destLon?: number;
  originAccuracyM?: number | null;
  startSoc: number;
  batteryKwh: number;
  vehicleMaxKw?: number;
  evLabel?: string;
}

interface LocationOption {
  name: string;
  subtitle: string;
  lat?: number;
  lon?: number;
}

interface Props {
  corridor: CorridorInfo;
  loading: boolean;
  routeHistory?: RouteHistoryItem[];
  autoMapsPopup?: boolean;
  onToggleAutoMapsPopup?: () => void;
  showPresets?: boolean;
  submitLabel?: string;
  externalOrigin?: { label: string; lat: number; lon: number } | null;
  externalDest?: { label: string; lat: number; lon: number } | null;
  onRequestMapPick?: (target: "origin" | "dest") => void;
  onSearchRoute: (payload: RouteSearchPayload) => void;
  onSelectPreset?: (
    corridorId: string,
    startSoc: number,
    batteryKwh: number,
    vehicleMaxKw?: number
  ) => void;
}

const PRESETS = [
  { id: "pune-jalgaon", label: "Pune → Jalgaon (389 km)" },
  { id: "mumbai-pune", label: "Mumbai → Pune (145 km)" },
  { id: "delhi-jaipur", label: "Delhi → Jaipur (285 km)" },
];

export function TripPlannerBar({
  corridor,
  loading,
  routeHistory = [],
  autoMapsPopup = false,
  onToggleAutoMapsPopup,
  showPresets = true,
  submitLabel = "Plan Route",
  externalOrigin = null,
  externalDest = null,
  onRequestMapPick,
  onSearchRoute,
  onSelectPreset,
}: Props) {
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [originCoords, setOriginCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [destCoords, setDestCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [originAccuracyM, setOriginAccuracyM] = useState<number | null>(null);
  const [startSocStr, setStartSocStr] = useState("");
  const [batteryKwhStr, setBatteryKwhStr] = useState("");
  const [selectedModelId, setSelectedModelId] = useState("");
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [vehicleMaxKw, setVehicleMaxKw] = useState<number | undefined>(undefined);
  const [openDropdown, setOpenDropdown] = useState<"origin" | "dest" | null>(null);
  const [remoteOriginOpts, setRemoteOriginOpts] = useState<LocationOption[]>([]);
  const [remoteDestOpts, setRemoteDestOpts] = useState<LocationOption[]>([]);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [formHint, setFormHint] = useState<string | null>(null);

  const [prevExtOrigin, setPrevExtOrigin] = useState(externalOrigin);
  if (externalOrigin !== prevExtOrigin) {
    setPrevExtOrigin(externalOrigin);
    if (externalOrigin) {
      setOrigin(externalOrigin.label);
      setOriginCoords({ lat: externalOrigin.lat, lon: externalOrigin.lon });
      setOriginAccuracyM(null);
      setFormHint(null);
    }
  }

  const [prevExtDest, setPrevExtDest] = useState(externalDest);
  if (externalDest !== prevExtDest) {
    setPrevExtDest(externalDest);
    if (externalDest) {
      setDestination(externalDest.label);
      setDestCoords({ lat: externalDest.lat, lon: externalDest.lon });
      setFormHint(null);
    }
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

  // Debounced backend Nominatim lookup when user searches beyond quick cities list
  useEffect(() => {
    const q = origin.trim();
    if (openDropdown !== "origin" || q.length < 3) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/location/search?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const data = await res.json();
        setRemoteOriginOpts(
          (data.results ?? []).map((r: { name: string; display_name: string; lat: number; lon: number }) => ({
            name: r.name,
            subtitle: r.display_name,
            lat: r.lat,
            lon: r.lon,
          }))
        );
      } catch {
        // Ignore network errors
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [origin, openDropdown]);

  useEffect(() => {
    const q = destination.trim();
    if (openDropdown !== "dest" || q.length < 3) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/location/search?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const data = await res.json();
        setRemoteDestOpts(
          (data.results ?? []).map((r: { name: string; display_name: string; lat: number; lon: number }) => ({
            name: r.name,
            subtitle: r.display_name,
            lat: r.lat,
            lon: r.lon,
          }))
        );
      } catch {
        // Ignore network errors
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [destination, openDropdown]);

  const originMatches: LocationOption[] = useMemo(() => {
    const q = origin.trim().toLowerCase();
    const local = (q
      ? INDIAN_EV_CITIES.filter((c) => c.name.toLowerCase().includes(q) || c.state.toLowerCase().includes(q))
      : INDIAN_EV_CITIES.slice(0, 10)
    ).map((c) => ({ name: c.name, subtitle: c.state }));
    if (q.length >= 3 && remoteOriginOpts.length > 0) {
      const merged = [...remoteOriginOpts];
      for (const l of local) {
        if (!merged.some((m) => m.name.toLowerCase() === l.name.toLowerCase())) {
          merged.push(l);
        }
      }
      return merged.slice(0, 8);
    }
    return local.slice(0, 8);
  }, [origin, remoteOriginOpts]);

  const destMatches: LocationOption[] = useMemo(() => {
    const q = destination.trim().toLowerCase();
    const local = (q
      ? INDIAN_EV_CITIES.filter((c) => c.name.toLowerCase().includes(q) || c.state.toLowerCase().includes(q))
      : INDIAN_EV_CITIES.slice(0, 10)
    ).map((c) => ({ name: c.name, subtitle: c.state }));
    if (q.length >= 3 && remoteDestOpts.length > 0) {
      const merged = [...remoteDestOpts];
      for (const l of local) {
        if (!merged.some((m) => m.name.toLowerCase() === l.name.toLowerCase())) {
          merged.push(l);
        }
      }
      return merged.slice(0, 8);
    }
    return local.slice(0, 8);
  }, [destination, remoteDestOpts]);

  const handleUseGpsLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setFormHint("GPS location is unavailable in this browser — search or pick a city instead.");
      return;
    }
    setGpsBusy(true);
    setFormHint(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const accM = pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null;
        let label = `Your location (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
        try {
          const res = await fetch(`${API_BASE}/api/location/reverse?lat=${lat}&lon=${lon}`);
          if (res.ok) {
            const data = await res.json();
            if (data.label) label = `${data.label} (GPS)`;
          }
        } catch {
          // Fallback to coordinates label
        }
        setOrigin(label);
        setOriginCoords({ lat, lon });
        setOriginAccuracyM(accM);
        setOpenDropdown(null);
        setGpsBusy(false);
        if (accM && accM > 350) {
          setFormHint(
            `Browser Wi-Fi/IP location is approximate (±${(accM / 1000).toFixed(1)} km). Type your exact locality or use "Pin Start (A) on map" for street-level accuracy.`
          );
        }
      },
      () => {
        setGpsBusy(false);
        setFormHint("Location permission denied — please search or choose a city from the dropdown.");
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
    setOpenDropdown(null);
    setFormHint(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const o = origin.trim();
    const d = destination.trim();
    const rawSoc = startSocStr.trim();
    const rawKwh = batteryKwhStr.trim();
    const soc = rawSoc ? Number(rawSoc) : 75;
    const kwh = rawKwh ? Number(rawKwh) : 40;

    if (!o || !d) {
      setFormHint("Please select both a starting location and destination.");
      return;
    }
    if (rawSoc && (Number.isNaN(soc) || soc < 5 || soc > 100)) {
      setFormHint("Battery percentage must be between 5% and 100%.");
      return;
    }
    if (rawKwh && (Number.isNaN(kwh) || kwh < 12 || kwh > 160)) {
      setFormHint("EV pack capacity must be between 12 and 160 kWh.");
      return;
    }
    setFormHint(null);
    const variantObj = selectedModel?.variants.find((v) => v.id === selectedVariantId);
    onSearchRoute({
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
      evLabel: selectedModel
        ? `${selectedModel.brand} ${selectedModel.model} (${variantObj?.batteryKwh ?? kwh} kWh)`
        : rawKwh
        ? `${kwh} kWh EV`
        : "Standard EV (40 kWh)",
    });
  };

  return (
    <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
      <form
        onSubmit={handleSubmit}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpenDropdown(null);
        }}
        autoComplete="off"
        className="space-y-3"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          {/* From Location Dropdown (GPS "Your location" + Searchable Cities) */}
          <div className="relative md:col-span-4">
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
              From
            </label>
            <div className="relative">
              <input
                value={origin}
                onFocus={() => setOpenDropdown("origin")}
                onClick={() => setOpenDropdown("origin")}
                onBlur={() => setTimeout(() => setOpenDropdown((cur) => (cur === "origin" ? null : cur)), 180)}
                onChange={(e) => {
                  setOrigin(e.target.value);
                  setOriginCoords(null);
                  setOpenDropdown("origin");
                  setFormHint(null);
                }}
                placeholder="Your location"
                autoComplete="off"
                className="h-[38px] w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 pr-7 text-sm text-white placeholder:text-zinc-500/70 outline-none focus:border-emerald-400"
              />
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setOpenDropdown((cur) => (cur === "origin" ? null : "origin"));
              }}
              aria-label="Toggle From location dropdown"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
            >
              <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.2} />
            </button>
          </div>

          {openDropdown === "origin" && (
            <div className="absolute left-0 right-0 top-full z-[950] mt-1 max-h-72 min-w-[260px] overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-950 p-1.5 shadow-2xl">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleUseGpsLocation();
                }}
                className="mb-1 flex w-full items-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-2 text-left text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20"
              >
                <Navigation className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>{gpsBusy ? "Fetching GPS coordinates…" : "Your location (Use current GPS)"}</span>
              </button>
              {onRequestMapPick && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setOpenDropdown(null);
                    onRequestMapPick("origin");
                  }}
                  className="mb-1 flex w-full items-center gap-2 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1.5 text-left text-xs font-medium text-sky-200 hover:bg-sky-500/20"
                >
                  <Crosshair className="h-3.5 w-3.5" strokeWidth={2.2} />
                  <span>Pin Start (A) on map</span>
                </button>
              )}
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                Or select / search location
              </p>
              {originMatches.map((city) => (
                <button
                  key={`${city.name}-${city.subtitle}-${city.lat ?? "loc"}`}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setOrigin(city.lat ? city.subtitle.split(",").slice(0, 2).join(", ") : city.name);
                    setOriginCoords(city.lat && city.lon ? { lat: city.lat, lon: city.lon } : null);
                    setOriginAccuracyM(null);
                    setOpenDropdown(null);
                    setFormHint(null);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800/80 hover:text-white"
                >
                  <span className="font-medium truncate">{city.name}</span>
                  <span className="max-w-[130px] truncate text-[10px] text-zinc-500">{city.subtitle}</span>
                </button>
              ))}
              </div>
            )}
          </div>

          {/* Swap Origin & Destination */}
          <div className="flex justify-center md:col-span-1">
            <button
              type="button"
              onClick={handleSwapLocations}
              disabled={!origin.trim() && !destination.trim()}
              title="Swap origin and destination"
              aria-label="Swap origin and destination"
              className="flex h-[38px] w-full items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 px-2.5 text-zinc-300 transition hover:border-emerald-400/70 hover:text-emerald-200 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeftRight className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>

          {/* To Destination Searchable Dropdown */}
          <div className="relative md:col-span-4">
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
              Destination
            </label>
            <div className="relative">
              <input
                value={destination}
                onFocus={() => setOpenDropdown("dest")}
                onClick={() => setOpenDropdown("dest")}
                onBlur={() => setTimeout(() => setOpenDropdown((cur) => (cur === "dest" ? null : cur)), 180)}
                onChange={(e) => {
                  setDestination(e.target.value);
                  setDestCoords(null);
                  setOpenDropdown("dest");
                  setFormHint(null);
                }}
                placeholder="Your destination"
                autoComplete="off"
                className="h-[38px] w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 pr-7 text-sm text-white placeholder:text-zinc-500/70 outline-none focus:border-emerald-400"
              />
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setOpenDropdown((cur) => (cur === "dest" ? null : "dest"));
              }}
              aria-label="Toggle Destination dropdown"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
            >
              <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.2} />
            </button>
          </div>

          {openDropdown === "dest" && (destMatches.length > 0 || onRequestMapPick) && (
            <div className="absolute left-0 right-0 top-full z-[950] mt-1 max-h-64 min-w-[260px] overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-950 p-1.5 shadow-2xl">
              {onRequestMapPick && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setOpenDropdown(null);
                    onRequestMapPick("dest");
                  }}
                  className="mb-1 flex w-full items-center gap-2 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1.5 text-left text-xs font-medium text-sky-200 hover:bg-sky-500/20"
                >
                  <Crosshair className="h-3.5 w-3.5" strokeWidth={2.2} />
                  <span>Pin Destination (B) on map</span>
                </button>
              )}
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                Select or search destination
              </p>
              {destMatches.map((city) => (
                <button
                  key={`${city.name}-${city.subtitle}-${city.lat ?? "loc"}`}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setDestination(city.lat ? city.subtitle.split(",").slice(0, 2).join(", ") : city.name);
                    setDestCoords(city.lat && city.lon ? { lat: city.lat, lon: city.lon } : null);
                    setOpenDropdown(null);
                    setFormHint(null);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800/80 hover:text-white"
                >
                  <span className="font-medium truncate">{city.name}</span>
                  <span className="max-w-[130px] truncate text-[10px] text-zinc-500">{city.subtitle}</span>
                </button>
              ))}
              </div>
            )}
          </div>

          {/* Indian 4W EV Model Selector */}
          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              EV Model (India)
            </label>
            <select
              value={selectedModelId}
              autoComplete="off"
              onChange={(e) => handleModelChange(e.target.value)}
              className="h-[38px] w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm font-medium text-white outline-none focus:border-emerald-400"
            >
              <option value="">Select your EV</option>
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
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          {/* Variant Selector */}
          <div className="md:col-span-4">
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Variant
            </label>
            <select
              value={selectedVariantId}
              autoComplete="off"
              disabled={!selectedModel}
              onChange={(e) => handleVariantChange(e.target.value)}
              className="h-[38px] w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm font-medium text-white outline-none focus:border-emerald-400 disabled:opacity-50"
            >
              <option value="">{selectedModel ? "Choose variant" : "Select EV first"}</option>
              {selectedModel?.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          {/* EV Pack (kWh) */}
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              EV Pack (kWh)
            </label>
            <input
              type="number"
              step="0.1"
              min={12}
              max={160}
              value={batteryKwhStr}
              autoComplete="off"
              onChange={(e) => {
                setBatteryKwhStr(e.target.value);
                setFormHint(null);
              }}
              placeholder="Your EV pack"
              className="h-[38px] w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm font-medium tabular-nums text-white placeholder:text-xs placeholder:font-normal placeholder:text-zinc-500/75 outline-none focus:border-emerald-400"
            />
          </div>

          {/* Battery Percentage */}
          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Battery (%)
            </label>
            <input
              type="number"
              min={5}
              max={100}
              value={startSocStr}
              autoComplete="off"
              onChange={(e) => {
                setStartSocStr(e.target.value);
                setFormHint(null);
              }}
              placeholder="Your battery percentage"
              className="h-[38px] w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm font-medium tabular-nums text-white placeholder:text-xs placeholder:font-normal placeholder:text-zinc-500/75 outline-none focus:border-emerald-400"
            />
          </div>

          {/* Submit */}
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="h-[38px] w-full rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {loading ? "…" : submitLabel}
            </button>
          </div>
        </div>
      </form>

      {formHint && (
        <p className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200">
          {formHint}
        </p>
      )}

      {showPresets && onSelectPreset && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-zinc-500">Quick routes:</span>
            {PRESETS.map((p) => {
              const active = corridor.corridor_id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    const [o, d] = p.label.split(" (")[0].split(" → ");
                    setOrigin(o);
                    setDestination(d);
                    setOriginCoords(null);
                    setDestCoords(null);
                    setOriginAccuracyM(null);
                    setOpenDropdown(null);
                    setFormHint(null);
                    const soc = Number(startSocStr) >= 5 ? Number(startSocStr) : 25;
                    const kwh = Number(batteryKwhStr) >= 12 ? Number(batteryKwhStr) : 50;
                    if (!startSocStr) setStartSocStr(String(soc));
                    if (!batteryKwhStr) setBatteryKwhStr(String(kwh));
                    onSelectPreset(p.id, soc, kwh, vehicleMaxKw);
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-200"
                      : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {onToggleAutoMapsPopup && (
            <div className="w-60">
              <ModularCheckbox
                checked={autoMapsPopup}
                onChange={() => onToggleAutoMapsPopup()}
                label="Google Maps handoff popup"
                accent="cyan"
              />
            </div>
          )}
        </div>
      )}

      {showPresets && routeHistory.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-zinc-800/70 pt-2">
          <span className="text-[11px] text-zinc-500">Recent trips:</span>
          {routeHistory.slice(0, 4).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setOrigin(item.origin);
                setDestination(item.destination);
                setStartSocStr(String(Math.round(item.start_soc)));
                setBatteryKwhStr(String(item.battery_kwh));
                setOriginCoords(null);
                setDestCoords(null);
                setFormHint(null);
                onSearchRoute({
                  origin: item.origin,
                  destination: item.destination,
                  startSoc: item.start_soc,
                  batteryKwh: item.battery_kwh,
                  vehicleMaxKw,
                });
              }}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900/70 px-2 py-0.5 text-[11px] text-zinc-300 transition hover:border-emerald-500/50 hover:text-white"
            >
              <History className="h-3 w-3" strokeWidth={2} />
              <span>{item.origin} → {item.destination} (₹{Math.round(item.total_fare_inr)})</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
