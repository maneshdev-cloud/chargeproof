"use client";

import React from "react";
import {
  CheckCircle2,
  Clock,
  Gauge,
  Leaf,
  Route,
  Zap,
} from "lucide-react";
import { CorridorInfo, TripPlan } from "@/lib/types";

interface Props {
  hasPlannedRoute: boolean;
  drawerOpen?: boolean;
  corridor: CorridorInfo;
  tripPlan: TripPlan;
  routeSource?: string;
  navActive: boolean;
  liveEtaMinutes?: number | null;
  liveRemainingKm?: number | null;
  liveSocPct?: number | null;
}

function fmtDuration(minutes?: number | null): string {
  const m = Math.max(0, Math.round(minutes ?? 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

function friendlyTraffic(level: string): { label: string; cls: string } {
  const up = level.toUpperCase();
  if (up === "CLEAR") return { label: "Light", cls: "text-emerald-300" };
  if (up === "MODERATE") return { label: "Moderate", cls: "text-amber-300" };
  return { label: up === "HEAVY" ? "Heavy" : level, cls: "text-rose-300" };
}

export function JourneyBar({
  hasPlannedRoute,
  drawerOpen = true,
  corridor,
  tripPlan,
  routeSource = "osrm",
  navActive,
  liveEtaMinutes,
  liveRemainingKm,
  liveSocPct,
}: Props) {
  const traffic = friendlyTraffic(tripPlan.traffic_level || "CLEAR");
  const etaVal =
    navActive && liveEtaMinutes !== null && liveEtaMinutes !== undefined
      ? liveEtaMinutes
      : tripPlan.total_trip_minutes;

  const sourceBadge =
    routeSource === "google_routes"
      ? "Google Routes"
      : routeSource === "valhalla_avoid"
      ? "OSM Avoid Route"
      : "OSRM Road";

  return (
    <div
      className={`pointer-events-none absolute bottom-[68px] left-2 right-12 z-[455] flex-col gap-2 transition-all duration-300 md:bottom-3 md:flex md:right-16 ${
        drawerOpen ? "hidden md:left-[608px]" : "flex md:left-[244px]"
      }`}
    >
      {/* Compact Floating Header Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto inline-flex flex-wrap items-center gap-2 rounded-full border border-white/20 bg-[#0b1222]/90 px-3 py-1 shadow-[0_10px_28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md">
          <span className="text-[11px] font-semibold tracking-tight text-white">
            Journey Summary
          </span>
          {hasPlannedRoute && (
            <span className="border-l border-white/15 pl-2 text-[10px] font-medium tabular-nums text-zinc-300">
              {corridor.origin} → {corridor.destination} · {corridor.distance_km} km
              <span className="hidden sm:inline"> · {sourceBadge}</span>
            </span>
          )}
          {navActive && (
            <span className="inline-flex items-center gap-1.5 border-l border-white/15 pl-2 text-[10px] font-semibold text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Live · {(liveSocPct ?? tripPlan.start_soc).toFixed(0)}% SoC ·{" "}
              {(liveRemainingKm ?? corridor.distance_km).toFixed(1)} km left
            </span>
          )}
        </div>

        {hasPlannedRoute && (
          <span className="pointer-events-auto hidden items-center gap-1.5 rounded-full border border-emerald-400/40 bg-[#0b1222]/90 px-2.5 py-1 text-[10px] font-medium text-emerald-300 shadow-[0_10px_28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md sm:inline-flex">
            <CheckCircle2 className="h-3 w-3" strokeWidth={2.2} />
            <span>{tripPlan.verified_along_route_count ?? 0} verified hubs along route</span>
          </span>
        )}
      </div>

      {/* 5 Floating Dark-Glass Cards (2 cols on phone, 5 cols on desktop) */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-5 md:gap-2">
        {/* Trip ETA */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-white/20 bg-[#0b1222]/90 px-3 py-2 shadow-[0_12px_32px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-sky-400/35 bg-sky-500/15 text-sky-300">
            <Clock className="h-3.5 w-3.5" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-zinc-400">Trip ETA</p>
            <p className="truncate text-sm font-bold tabular-nums text-white">
              {hasPlannedRoute ? fmtDuration(etaVal) : "—"}
            </p>
          </div>
        </div>

        {/* Direct Drive */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-white/20 bg-[#0b1222]/90 px-3 py-2 shadow-[0_12px_32px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-zinc-200">
            <Route className="h-3.5 w-3.5" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-zinc-400">Direct Drive</p>
            <p className="truncate text-sm font-bold tabular-nums text-zinc-100">
              {hasPlannedRoute ? fmtDuration(tripPlan.drive_minutes) : "—"}
            </p>
          </div>
        </div>

        {/* Energy */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-white/20 bg-[#0b1222]/90 px-3 py-2 shadow-[0_12px_32px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
            <Zap className="h-3.5 w-3.5" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-zinc-400">Energy</p>
            <p className="truncate text-sm font-bold tabular-nums text-white">
              {hasPlannedRoute ? `${tripPlan.estimated_trip_charge_kwh ?? 0} kWh` : "—"}
            </p>
          </div>
        </div>

        {/* Traffic */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-white/20 bg-[#0b1222]/90 px-3 py-2 shadow-[0_12px_32px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-zinc-200">
            <Gauge className="h-3.5 w-3.5" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-zinc-400">Traffic</p>
            <p className={`truncate text-sm font-bold ${hasPlannedRoute ? traffic.cls : "text-zinc-500"}`}>
              {hasPlannedRoute ? traffic.label : "—"}
            </p>
          </div>
        </div>

        {/* Avoided CO2 */}
        <div className="pointer-events-auto col-span-2 flex items-center gap-2.5 rounded-xl border border-white/20 bg-[#0b1222]/90 px-3 py-2 shadow-[0_12px_32px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md sm:col-span-1">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
            <Leaf className="h-3.5 w-3.5" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-zinc-400">Avoided CO₂</p>
            <p className="truncate text-sm font-bold tabular-nums text-emerald-200">
              {hasPlannedRoute ? `${tripPlan.co2_saved_kg}kg` : "—"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
