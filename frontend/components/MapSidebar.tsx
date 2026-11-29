"use client";

import React from "react";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Car,
  Compass,
  History,
  PanelLeft,
  Route,
  Search,
  Zap,
} from "lucide-react";
import { SearchCategory, SearchPanel } from "@/components/SearchPanel";
import {
  DirectionsPanel,
  DirectionsPayload,
  ExternalRouteSeed,
} from "@/components/DirectionsPanel";
import {
  ConnectorReadiness,
  CorridorInfo,
  DiscoverableCharger,
  RouteHistoryItem,
  RuntimeState,
  TripPlan,
} from "@/lib/types";

export type RailNavTab = "search" | "directions" | "chargers" | "condense" | "demo";

interface Props {
  activeNav: RailNavTab;
  drawerOpen: boolean;
  hasPlannedRoute: boolean;
  corridor: CorridorInfo;
  tripPlan: TripPlan;
  discoverableChargers: DiscoverableCharger[];
  connectors: ConnectorReadiness[];
  routeHistory: RouteHistoryItem[];
  metrics: RuntimeState["metrics"];
  selectedStopIds: string[];
  selectedStationId: string | null;
  loadingRoute: boolean;
  autoMapsPopup: boolean;
  avoidHighways: boolean;
  avoidTolls: boolean;
  navActive: boolean;
  searchQuery: string;
  searchCategory: SearchCategory | null;
  externalOrigin?: { label: string; lat: number; lon: number } | null;
  externalDest?: { label: string; lat: number; lon: number } | null;
  externalRouteSeed?: ExternalRouteSeed | null;
  onSelectNav: (tab: RailNavTab) => void;
  onToggleDrawer: () => void;
  onCloseDrawer: () => void;
  onChangeSearchQuery: (q: string) => void;
  onSelectSearchCategory: (cat: SearchCategory | null) => void;
  onSelectStation: (sid: string) => void;
  onToggleRouteStop: (sid: string) => void;
  onPlanDestinationFromSearch: (name: string, lat?: number, lon?: number) => void;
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
  onSelectRecentRoute: (item: RouteHistoryItem) => void;
  onStartNavigation: () => void;
  onStopNavigation: () => void;
}

export function MapSidebar({
  activeNav,
  drawerOpen,
  hasPlannedRoute,
  corridor,
  tripPlan,
  discoverableChargers,
  connectors,
  routeHistory,
  metrics,
  selectedStopIds,
  selectedStationId,
  loadingRoute,
  autoMapsPopup,
  avoidHighways,
  avoidTolls,
  navActive,
  searchQuery,
  searchCategory,
  externalOrigin,
  externalDest,
  externalRouteSeed,
  onSelectNav,
  onToggleDrawer,
  onCloseDrawer,
  onChangeSearchQuery,
  onSelectSearchCategory,
  onSelectStation,
  onToggleRouteStop,
  onPlanDestinationFromSearch,
  onToggleAutoMapsPopup,
  onRequestMapPick,
  onPlanRoute,
  onSelectPreset,
  onChangeAvoidFlags,
  onSelectRecentRoute,
  onStartNavigation,
  onStopNavigation,
}: Props) {
  const showMiddleDrawer =
    drawerOpen && (activeNav === "search" || activeNav === "directions");

  const atRiskCount = connectors.filter(
    (c) => c.truth_state === "AT_RISK" || c.truth_state === "UNAVAILABLE"
  ).length;
  const healthyCount = connectors.filter(
    (c) => c.truth_state === "VERIFIED_AVAILABLE"
  ).length;

  const isMapWorkspace = activeNav === "search" || activeNav === "directions";

  return (
    <>
      {/* PHONE TOP-LEFT COMPACT BRAND & DRAWER TOGGLE */}
      <button
        type="button"
        onClick={() => {
          if (!isMapWorkspace) {
            onSelectNav("directions");
          } else {
            onToggleDrawer();
          }
        }}
        className="absolute left-2 top-2.5 z-[465] flex h-8 items-center gap-1.5 rounded-xl border border-white/15 bg-[#080d18]/88 px-2.5 text-xs font-bold text-white shadow-xl backdrop-blur-md transition hover:border-emerald-400/50 md:hidden"
      >
        <Zap className="h-3.5 w-3.5 text-emerald-400" strokeWidth={2.3} />
        <span>ChargeProof</span>
        {isMapWorkspace && (
          <PanelLeft className="ml-0.5 h-3.5 w-3.5 text-zinc-400" strokeWidth={2} />
        )}
      </button>

      {/* UNIFIED FLOATING COCKPIT (Phone: Bottom Sheet + Dock | Desktop: Left Rail + Drawer) */}
      <aside className="pointer-events-auto absolute bottom-2 inset-x-2 z-[470] flex max-h-[82dvh] flex-col-reverse select-none overflow-hidden rounded-2xl border border-white/15 bg-[#070d1a]/88 shadow-[0_24px_64px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl md:bottom-auto md:inset-x-auto md:left-3 md:top-3 md:max-h-[calc(100vh-24px)] md:flex-row">
        {/* PHONE COMPACT 5-TAB BOTTOM BAR */}
        <nav className="grid grid-cols-5 gap-1 border-t border-white/12 bg-[#060b16]/80 p-1.5 md:hidden">
          {[
            { id: "directions" as RailNavTab, label: "Route", icon: Route, badge: 0 },
            { id: "search" as RailNavTab, label: "Search", icon: Search, badge: 0 },
            {
              id: "chargers" as RailNavTab,
              label: "Health",
              icon: Activity,
              badge: hasPlannedRoute ? atRiskCount : 0,
            },
            { id: "condense" as RailNavTab, label: "Benchmark", icon: BarChart3, badge: 0 },
            { id: "demo" as RailNavTab, label: "Demo", icon: Car, badge: 0 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeNav === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectNav(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl border py-1.5 text-[10px] font-semibold transition ${
                  active
                    ? "border-emerald-400/55 bg-emerald-500/18 text-emerald-200"
                    : "border-transparent text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={2.1} />
                <span className="truncate">{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="absolute right-1.5 top-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-rose-500 px-1 text-[8px] font-bold text-white">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* DESKTOP FAR-LEFT CHARGEPROOF TELEMETRY RAIL */}
        <div className="hidden w-[220px] shrink-0 flex-col justify-between overflow-y-auto bg-[#060b16]/45 p-2.5 md:flex">
        <div>
          {/* Top Brand + Live CTF Status */}
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-[#0b1222]/80 px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-400/50 bg-gradient-to-br from-emerald-500/25 to-cyan-500/20 text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.2)]">
                <Zap className="h-3.5 w-3.5" strokeWidth={2.3} />
              </span>
              <div>
                <p className="text-[13px] font-bold tracking-tight text-white leading-none">
                  ChargeProof
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  Live Engine
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleDrawer}
              title={drawerOpen ? "Collapse drawer" : "Expand drawer"}
              aria-label="Toggle sidebar drawer"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] text-zinc-300 transition hover:border-emerald-400/50 hover:bg-emerald-500/10 hover:text-emerald-200"
            >
              <PanelLeft className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>

          {/* Primary Cockpit Navigation */}
          <nav className="space-y-1.5">
            <button
              type="button"
              onClick={() => onSelectNav("directions")}
              className={`group relative flex w-full items-center gap-2.5 overflow-hidden rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition ${
                activeNav === "directions"
                  ? "border-emerald-400/50 bg-gradient-to-r from-emerald-500/18 via-emerald-500/10 to-transparent text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                  : "border-white/10 bg-[#0b1222]/65 text-zinc-300 hover:border-white/25 hover:bg-[#10192d]/85 hover:text-white"
              }`}
            >
              {activeNav === "directions" && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-emerald-400" />
              )}
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-lg border ${
                  activeNav === "directions"
                    ? "border-emerald-300/60 bg-emerald-500 text-zinc-950"
                    : "border-white/15 bg-white/[0.05] text-zinc-300 group-hover:text-emerald-300"
                }`}
              >
                <Route className="h-3.5 w-3.5" strokeWidth={2.2} />
              </span>
              <span>Directions</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectNav("search")}
              className={`group relative flex w-full items-center gap-2.5 overflow-hidden rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition ${
                activeNav === "search"
                  ? "border-cyan-400/50 bg-gradient-to-r from-cyan-500/18 via-cyan-500/10 to-transparent text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                  : "border-white/10 bg-[#0b1222]/65 text-zinc-300 hover:border-white/25 hover:bg-[#10192d]/85 hover:text-white"
              }`}
            >
              {activeNav === "search" && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-cyan-400" />
              )}
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-lg border ${
                  activeNav === "search"
                    ? "border-cyan-300/60 bg-cyan-400 text-zinc-950"
                    : "border-white/15 bg-white/[0.05] text-zinc-300 group-hover:text-cyan-300"
                }`}
              >
                <Search className="h-3.5 w-3.5" strokeWidth={2.2} />
              </span>
              <span>Search Hubs</span>
            </button>
          </nav>

          {/* Telemetry & Analysis Views */}
          <div className="mt-3.5 border-t border-white/10 pt-2.5">
            <div className="mb-1.5 flex items-center justify-between px-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Verification Suite
              </p>
              {hasPlannedRoute && (
                <span className="text-[10px] font-medium tabular-nums text-emerald-300/80">
                  {healthyCount}/{connectors.length} OK
                </span>
              )}
            </div>
            <nav className="space-y-1.5">
              <button
                type="button"
                onClick={() => onSelectNav("chargers")}
                className={`relative flex w-full items-center justify-between overflow-hidden rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition ${
                  activeNav === "chargers"
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-100"
                    : "border-white/10 bg-[#0b1222]/65 text-zinc-300 hover:border-white/25 hover:bg-[#10192d]/85 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                    <Activity className="h-3.5 w-3.5" strokeWidth={2} />
                  </span>
                  <span>Charger Health</span>
                </div>
                {hasPlannedRoute && atRiskCount > 0 && (
                  <span className="rounded-md border border-rose-400/40 bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
                    {atRiskCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onSelectNav("condense")}
                className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition ${
                  activeNav === "condense"
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-100"
                    : "border-white/10 bg-[#0b1222]/65 text-zinc-300 hover:border-white/25 hover:bg-[#10192d]/85 hover:text-white"
                }`}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-teal-400/35 bg-teal-500/15 text-teal-300">
                  <BarChart3 className="h-3.5 w-3.5" strokeWidth={2} />
                </span>
                <span>Benchmark &amp; Condense</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectNav("demo")}
                className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition ${
                  activeNav === "demo"
                    ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-100"
                    : "border-white/10 bg-[#0b1222]/65 text-zinc-300 hover:border-white/25 hover:bg-[#10192d]/85 hover:text-white"
                }`}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-cyan-400/35 bg-cyan-500/15 text-cyan-300">
                  <Car className="h-3.5 w-3.5" strokeWidth={2} />
                </span>
                <span>Demo Mode</span>
              </button>
            </nav>
          </div>

          {/* RECENT CORRIDORS */}
          <div className="mt-3.5 border-t border-white/10 pt-2.5">
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                <Compass className="h-3 w-3 text-zinc-400" strokeWidth={2} />
                <span>Recent Corridors</span>
              </span>
              <span className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] tabular-nums text-zinc-400">
                {routeHistory.length}
              </span>
            </div>
            <div className="max-h-[132px] space-y-1.5 overflow-y-auto pr-0.5">
              {routeHistory.length === 0 ? (
                <p className="px-1.5 text-[11px] text-zinc-400">
                  Planned EV routes appear here.
                </p>
              ) : (
                routeHistory.slice(0, 4).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectRecentRoute(item)}
                    className="flex w-full items-center gap-2 rounded-xl border border-white/10 bg-[#0b1222]/65 px-2.5 py-1.5 text-left transition hover:border-emerald-400/45 hover:bg-[#10192d]/85"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/[0.04] text-zinc-300">
                      <History className="h-3 w-3" strokeWidth={2} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold text-zinc-200">
                        {item.origin} → {item.destination}
                      </p>
                      <p className="truncate text-[10px] tabular-nums text-zinc-400">
                        {Math.round(item.distance_km)} km · ₹{Math.round(item.total_fare_inr)}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Bottom Condense Live Pipeline Card */}
        <button
          type="button"
          onClick={() => onSelectNav("condense")}
          className="mt-3 rounded-xl border border-emerald-500/30 bg-[#0d1728]/75 p-2.5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition hover:border-emerald-400/55"
        >
          <div className="flex items-center justify-between text-[10px] font-medium text-zinc-400">
            <span>Condense Python CTF</span>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          </div>
          <p className="mt-1 flex items-center justify-between text-[11px] font-semibold text-zinc-100">
            <span className="tabular-nums">{metrics.events_processed} Events</span>
            <span className="inline-flex items-center gap-0.5 text-emerald-300 tabular-nums">
              {metrics.noise_reduction_pct}% clean
              <ArrowUpRight className="h-3 w-3" strokeWidth={2.2} />
            </span>
          </p>
        </button>
      </div>

      {/* EXPANDABLE CONNECTED COCKPIT DRAWER (Phone Bottom Sheet / Desktop Middle Drawer) */}
      {showMiddleDrawer && (
        <div className="flex max-h-[58dvh] w-full shrink-0 flex-col border-white/12 bg-[#091020]/65 md:max-h-[calc(100vh-24px)] md:w-[368px] md:border-l">
          {activeNav === "search" && (
            <SearchPanel
              hasPlannedRoute={hasPlannedRoute}
              discoverableChargers={discoverableChargers}
              searchQuery={searchQuery}
              activeCategory={searchCategory}
              selectedStopIds={selectedStopIds}
              selectedStationId={selectedStationId}
              startSoc={tripPlan.start_soc}
              effectiveRangeKm={tripPlan.effective_range_km}
              onChangeQuery={onChangeSearchQuery}
              onSelectCategory={onSelectSearchCategory}
              onSelectStation={onSelectStation}
              onToggleRouteStop={onToggleRouteStop}
              onPlanDestination={onPlanDestinationFromSearch}
              onCloseDrawer={onCloseDrawer}
            />
          )}

          {activeNav === "directions" && (
            <DirectionsPanel
              hasPlannedRoute={hasPlannedRoute}
              corridor={corridor}
              tripPlan={tripPlan}
              discoverableChargers={discoverableChargers}
              selectedStopIds={selectedStopIds}
              selectedStationId={selectedStationId}
              loading={loadingRoute}
              autoMapsPopup={autoMapsPopup}
              avoidHighways={avoidHighways}
              avoidTolls={avoidTolls}
              navActive={navActive}
              externalOrigin={externalOrigin}
              externalDest={externalDest}
              externalRouteSeed={externalRouteSeed}
              onToggleAutoMapsPopup={onToggleAutoMapsPopup}
              onRequestMapPick={onRequestMapPick}
              onPlanRoute={onPlanRoute}
              onSelectPreset={onSelectPreset}
              onChangeAvoidFlags={onChangeAvoidFlags}
              onSelectStation={onSelectStation}
              onToggleRouteStop={onToggleRouteStop}
              onStartNavigation={onStartNavigation}
              onStopNavigation={onStopNavigation}
              onCloseDrawer={onCloseDrawer}
            />
          )}
        </div>
      )}
    </aside>
    </>
  );
}
