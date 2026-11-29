"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ParkingSquare,
  PlugZap,
  Search,
  ShieldCheck,
  Utensils,
  X,
  Zap,
} from "lucide-react";
import { ChargerRouteCard } from "@/components/ChargerRouteCard";
import { INDIAN_EV_CITIES } from "@/lib/indianCities";
import { DiscoverableCharger } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://127.0.0.1:8008";

export type SearchCategory =
  | "fast_dc"
  | "ccs2"
  | "verified"
  | "food"
  | "parking"
  | "hotels"
  | "at_risk";

interface CategoryDef {
  id: SearchCategory;
  label: string;
  sub: string;
  accent: string;
  iconBg: string;
  wide?: boolean;
  icon: React.ReactNode;
}

const DISCOVERY_TILES: CategoryDef[] = [
  {
    id: "fast_dc",
    label: "Fast DC 60kW+",
    sub: "High-speed bays",
    accent: "hover:border-cyan-400/55",
    iconBg: "border-cyan-400/40 bg-cyan-500/15 text-cyan-300",
    icon: <Zap className="h-3.5 w-3.5" strokeWidth={2.2} />,
  },
  {
    id: "ccs2",
    label: "CCS2 Hubs",
    sub: "Universal DC port",
    accent: "hover:border-emerald-400/55",
    iconBg: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",
    icon: <PlugZap className="h-3.5 w-3.5" strokeWidth={2.2} />,
  },
  {
    id: "verified",
    label: "Verified Live",
    sub: "4-signal green",
    accent: "hover:border-teal-400/55",
    iconBg: "border-teal-400/40 bg-teal-500/15 text-teal-300",
    icon: <Check className="h-3.5 w-3.5" strokeWidth={2.5} />,
  },
  {
    id: "food",
    label: "Food & Restrooms",
    sub: "Amenities nearby",
    accent: "hover:border-amber-400/55",
    iconBg: "border-amber-400/40 bg-amber-500/15 text-amber-300",
    icon: <Utensils className="h-3.5 w-3.5" strokeWidth={2.1} />,
  },
  {
    id: "parking",
    label: "Highway Plazas",
    sub: "Low detour bays",
    accent: "hover:border-sky-400/55",
    iconBg: "border-sky-400/40 bg-sky-500/15 text-sky-300",
    icon: <ParkingSquare className="h-3.5 w-3.5" strokeWidth={2.1} />,
  },
  {
    id: "hotels",
    label: "24x7 Security",
    sub: "Night-safe stops",
    accent: "hover:border-indigo-400/55",
    iconBg: "border-indigo-400/40 bg-indigo-500/15 text-indigo-300",
    icon: <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2.1} />,
  },
  {
    id: "at_risk",
    label: "Flagged Unreliable Hubs",
    sub: "Ghost / offline / zero-power alerts to avoid",
    accent: "border-rose-500/30 bg-rose-950/20 hover:border-rose-400/60",
    iconBg: "border-rose-400/45 bg-rose-500/15 text-rose-300",
    wide: true,
    icon: <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2.2} />,
  },
];

export function matchesSearchCategory(
  charger: DiscoverableCharger,
  cat: SearchCategory | null
): boolean {
  if (!cat) return true;
  const amenitiesJoined = (charger.amenities ?? []).join(" ").toLowerCase();
  if (cat === "fast_dc") return charger.effective_kw >= 60;
  if (cat === "ccs2") return charger.connector_types.includes("CCS2");
  if (cat === "verified") return charger.verified_available;
  if (cat === "food") {
    return /food|cafe|dhaba|restroom|washroom|toilet|tea|coffee/.test(amenitiesJoined);
  }
  if (cat === "parking") {
    return /parking|plaza|mall|hub|ev/.test(amenitiesJoined) || charger.detour_km <= 3.0;
  }
  if (cat === "hotels") {
    return /hotel|security|24|resort|stay|lounge/.test(amenitiesJoined);
  }
  if (cat === "at_risk") {
    return (
      charger.truth_state === "AT_RISK" ||
      charger.truth_state === "UNAVAILABLE" ||
      charger.truth_state === "UNVERIFIED"
    );
  }
  return true;
}

interface OsmPlace {
  name: string;
  display_name: string;
  lat: number;
  lon: number;
}

interface Props {
  hasPlannedRoute: boolean;
  discoverableChargers: DiscoverableCharger[];
  searchQuery: string;
  activeCategory: SearchCategory | null;
  selectedStopIds: string[];
  selectedStationId: string | null;
  startSoc: number;
  effectiveRangeKm: number;
  onChangeQuery: (q: string) => void;
  onSelectCategory: (cat: SearchCategory | null) => void;
  onSelectStation: (stationId: string) => void;
  onToggleRouteStop: (stationId: string) => void;
  onPlanDestination: (name: string, lat?: number, lon?: number) => void;
  onCloseDrawer: () => void;
}

export function SearchPanel({
  hasPlannedRoute,
  discoverableChargers,
  searchQuery,
  activeCategory,
  selectedStopIds,
  selectedStationId,
  startSoc,
  effectiveRangeKm,
  onChangeQuery,
  onSelectCategory,
  onSelectStation,
  onToggleRouteStop,
  onPlanDestination,
  onCloseDrawer,
}: Props) {
  const [osmMatches, setOsmMatches] = useState<OsmPlace[]>([]);
  const selectedSet = useMemo(() => new Set(selectedStopIds), [selectedStopIds]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 3) {
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/location/search?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setOsmMatches(data.results ?? []);
      } catch {
        // ignore network errors
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [searchQuery]);

  const routeScopedChargers = useMemo(
    () => (hasPlannedRoute ? discoverableChargers : []),
    [hasPlannedRoute, discoverableChargers]
  );

  const filteredChargers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return routeScopedChargers.filter((c) => {
      if (!matchesSearchCategory(c, activeCategory)) return false;
      if (!q) return true;
      const blob = `${c.station_name} ${c.operator} ${(c.amenities ?? []).join(" ")} ${c.connector_types.join(" ")}`.toLowerCase();
      return blob.includes(q);
    });
  }, [routeScopedChargers, searchQuery, activeCategory]);

  const cityMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const local = INDIAN_EV_CITIES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.state.toLowerCase().includes(q)
    ).map((c) => ({
      name: c.name,
      display_name: `${c.name}, ${c.state}`,
      lat: undefined as number | undefined,
      lon: undefined as number | undefined,
    }));
    const merged: { name: string; display_name: string; lat?: number; lon?: number }[] = [
      ...osmMatches,
    ];
    for (const l of local) {
      if (!merged.some((m) => m.name.toLowerCase() === l.name.toLowerCase())) {
        merged.push(l);
      }
    }
    return merged.slice(0, 4);
  }, [searchQuery, osmMatches]);

  const showResultsView = Boolean(activeCategory || searchQuery.trim().length > 0);
  const activeCatDef = DISCOVERY_TILES.find((c) => c.id === activeCategory);

  return (
    <div className="flex h-full min-h-0 max-h-[58dvh] flex-col justify-between p-3 md:max-h-[calc(100vh-26px)] md:p-4">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Header */}
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">Discover Hubs</h2>
            <p className="text-[11px] text-zinc-400">
              Corridor chargers, amenities &amp; city lookup
            </p>
          </div>
          <button
            type="button"
            onClick={onCloseDrawer}
            title="Collapse drawer and stretch map"
            aria-label="Close Search drawer"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-zinc-300 transition hover:border-white/30 hover:bg-white/15 hover:text-white"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
        </div>

        {/* Search Input */}
        <div className="relative mb-4">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
            strokeWidth={2}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onChangeQuery(e.target.value)}
            placeholder="Search charger, operator, or Indian city…"
            className="h-9 w-full rounded-xl border border-white/15 bg-[#070b14] pl-9 pr-8 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-cyan-400/70"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-md border border-white/15 bg-white/5 text-zinc-300 hover:border-white/30 hover:text-white"
            >
              <X className="h-3 w-3" strokeWidth={2.2} />
            </button>
          )}
        </div>

        {/* Tactical 2-Column Discovery Grid OR Filtered Results */}
        {!showResultsView ? (
          <div className="flex-1 overflow-y-auto pr-1">
            {!hasPlannedRoute && (
              <div className="mb-3 rounded-xl border border-amber-400/25 bg-amber-500/10 p-3 text-[11px] text-amber-100">
                No trip planned yet — search any Indian city above to start a route, or plan a route in Directions to filter corridor chargers.
              </div>
            )}
            <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Corridor Quick Filters
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DISCOVERY_TILES.map((cat) => {
                const count = routeScopedChargers.filter((c) =>
                  matchesSearchCategory(c, cat.id)
                ).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    disabled={!hasPlannedRoute}
                    onClick={() => onSelectCategory(cat.id)}
                    className={`${
                      cat.wide ? "col-span-2" : ""
                    } flex flex-col justify-between gap-2 rounded-xl border border-white/12 bg-[#0f1728] p-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition ${cat.accent} hover:bg-[#131e33] disabled:cursor-not-allowed disabled:opacity-45`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-lg border ${cat.iconBg}`}
                      >
                        {cat.icon}
                      </span>
                      <span className="rounded-md border border-white/12 bg-black/30 px-2 py-0.5 text-[10px] font-bold tabular-nums text-zinc-200">
                        {hasPlannedRoute ? count : "—"}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-white">{cat.label}</p>
                      <p className="text-[10px] text-zinc-400">{cat.sub}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {activeCatDef && (
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-lg border ${activeCatDef.iconBg}`}
                  >
                    {activeCatDef.icon}
                  </span>
                )}
                <p className="text-xs font-semibold text-zinc-200">
                  {activeCatDef ? activeCatDef.label : "Matches"} ({filteredChargers.length})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectCategory(null);
                  onChangeQuery("");
                }}
                className="rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-white/30 hover:bg-white/10"
              >
                Reset
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
              {cityMatches.length > 0 && (
                <div className="space-y-1.5 pb-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Route To City / Place
                  </p>
                  {cityMatches.map((place, idx) => (
                    <button
                      key={`${place.name}-${idx}`}
                      type="button"
                      onClick={() => onPlanDestination(place.name, place.lat, place.lon)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-2 text-left text-xs transition hover:border-emerald-400/65 hover:bg-emerald-500/20"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-white">{place.name}</p>
                        <p className="truncate text-[10px] text-emerald-200/80">{place.display_name}</p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-emerald-300">
                        Plan To
                        <ArrowRight className="h-3 w-3" strokeWidth={2.2} />
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {filteredChargers.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#0f1728] p-4 text-center text-xs text-zinc-400">
                  {hasPlannedRoute
                    ? "No chargers along this corridor match that filter."
                    : "Plan a route to show more."}
                </div>
              ) : (
                filteredChargers.map((ch) => (
                  <ChargerRouteCard
                    key={ch.station_id}
                    charger={ch}
                    startSoc={startSoc}
                    effectiveRangeKm={effectiveRangeKm}
                    isAdded={selectedSet.has(ch.station_id)}
                    isSelected={selectedStationId === ch.station_id}
                    onSelect={onSelectStation}
                    onToggleStop={onToggleRouteStop}
                  />
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Telemetry Footer */}
      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[10px] text-zinc-500">
        <span>ChargeProof Corridor Index</span>
        <span className="text-emerald-400/80">OCPP + BMS Live</span>
      </div>
    </div>
  );
}
