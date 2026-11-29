"use client";

import React from "react";
import { Clock, Plus, X, Zap } from "lucide-react";
import { estimateStationArrival } from "@/lib/range";
import { DiscoverableCharger, TRUTH_BADGE_CLASS } from "@/lib/types";

interface Props {
  charger: DiscoverableCharger;
  startSoc: number;
  effectiveRangeKm: number;
  avgSpeedKph?: number;
  isAdded: boolean;
  isSelected: boolean;
  onSelect: (stationId: string) => void;
  onToggleStop: (stationId: string) => void;
}

export function ChargerRouteCard({
  charger,
  startSoc,
  effectiveRangeKm,
  avgSpeedKph = 64,
  isAdded,
  isSelected,
  onSelect,
  onToggleStop,
}: Props) {
  const arrival = estimateStationArrival(
    startSoc,
    effectiveRangeKm,
    charger.km_along_route,
    avgSpeedKph
  );

  const badgeLabel =
    charger.truth_state === "VERIFIED_AVAILABLE"
      ? "Verified Available"
      : charger.truth_state.replaceAll("_", " ");

  const facilities = (charger.amenities ?? []).slice(0, 3);

  return (
    <div
      onClick={() => onSelect(charger.station_id)}
      className={`cursor-pointer rounded-xl border p-3 transition shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] ${
        isSelected
          ? "border-emerald-400/70 bg-[#142034]/90 shadow-lg shadow-emerald-950/30"
          : isAdded
          ? "border-sky-400/50 bg-[#111c2e]/85 hover:border-sky-400/75"
          : "border-white/12 bg-[#101828]/80 hover:border-white/25 hover:bg-[#141d30]/90"
      }`}
    >
      {/* Top Row: Station Name + Verification Badge */}
      <div className="flex items-start justify-between gap-2">
        <h4 className="text-[13px] font-semibold leading-snug text-white">
          {charger.station_name}
        </h4>
        <span
          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
            TRUTH_BADGE_CLASS[charger.truth_state]
          }`}
        >
          {badgeLabel}
        </span>
      </div>

      {/* Concise Metadata Line */}
      <p className="mt-1 text-[11px] text-zinc-400">
        {charger.operator} • {charger.km_along_route} km along route
      </p>

      {/* Left: Big Range Status + Reaching Time | Right: 3 Facilities Stacked Below One Another */}
      <div className="mt-2.5 flex items-stretch gap-2">
        <div
          className={`flex flex-1 flex-col justify-between rounded-xl border px-2.5 py-2 ${arrival.badgeClass}`}
        >
          <div>
            <p className="text-xs font-extrabold tracking-tight leading-tight">
              {arrival.statusTitle}
            </p>
            <p className="mt-0.5 text-[11px] font-semibold tabular-nums opacity-95">
              {arrival.arrivalSocPct}% arrival SoC
            </p>
          </div>
          <p className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium opacity-90">
            <Clock className="h-3 w-3 shrink-0" strokeWidth={2.2} />
            <span className="tabular-nums">Est. reach ~{arrival.reachLabel}</span>
          </p>
        </div>

        <div className="flex w-[108px] shrink-0 flex-col justify-between gap-1 sm:w-[124px]">
          {facilities.length > 0 ? (
            facilities.map((am) => (
              <span
                key={am}
                title={am}
                className="truncate rounded-md border border-white/12 bg-black/30 px-2 py-0.5 text-[10px] font-medium text-zinc-200"
              >
                {am}
              </span>
            ))
          ) : (
            <span className="rounded-md border border-white/10 bg-black/25 px-2 py-0.5 text-[10px] text-zinc-400">
              EV Charging Plaza
            </span>
          )}
        </div>
      </div>

      {/* Bottom Action Row */}
      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
        <div className="flex min-w-0 items-center gap-2 whitespace-nowrap text-[11px]">
          <span className="inline-flex items-center gap-1 font-semibold text-zinc-200">
            <Zap className="h-3 w-3 shrink-0 text-emerald-400" strokeWidth={2.2} />
            {charger.effective_kw} kW {charger.connector_types[0] ?? "CCS2"}
          </span>
          <span className="font-bold tabular-nums text-emerald-300">
            ₹{charger.tariff_inr_per_kwh}/kWh
          </span>
        </div>

        {isAdded ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleStop(charger.station_id);
            }}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-rose-400/55 bg-rose-500/18 px-2.5 py-1 text-[11px] font-semibold text-rose-200 transition hover:border-rose-300/75 hover:bg-rose-500/30"
          >
            <X className="h-3 w-3 shrink-0" strokeWidth={2.5} />
            <span>Cancel</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleStop(charger.station_id);
            }}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/20 bg-white/[0.08] px-2.5 py-1 text-[11px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition hover:border-emerald-400/60 hover:bg-emerald-500/15 hover:text-emerald-200"
          >
            <Plus className="h-3 w-3 shrink-0" strokeWidth={2.4} />
            <span>Add to Route</span>
          </button>
        )}
      </div>
    </div>
  );
}
