"use client";

import React from "react";
import { AlertTriangle, ArrowUpRight, Award, Plus, X } from "lucide-react";
import { estimateStationArrival } from "@/lib/range";
import { DiscoverableCharger, TRUTH_BADGE_CLASS, TripPlan } from "@/lib/types";

interface Props {
  hasPlannedRoute: boolean;
  tripPlan: TripPlan;
  discoverableChargers: DiscoverableCharger[];
  selectedStopIds: string[];
  onSelectStation: (sid: string) => void;
  onToggleRouteStop: (sid: string) => void;
}

function fmtDuration(minutes?: number): string {
  const m = Math.max(0, Math.round(minutes ?? 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

export function ChoreographyDock({
  hasPlannedRoute,
  tripPlan,
  discoverableChargers,
  selectedStopIds,
  onSelectStation,
  onToggleRouteStop,
}: Props) {
  if (!hasPlannedRoute) {
    return null;
  }

  const selectedSet = new Set(selectedStopIds);
  const addedStops = tripPlan.pit_stops;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* LEFT 7 COLS: Selected Stops (if any) + Discovered Chargers Along Original Route */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Chargers Along Route ({tripPlan.origin} → {tripPlan.destination})
              </h3>
              <p className="text-xs text-zinc-400">
                Original route stays unchanged unless you explicitly click &ldquo;+ Add to Route&rdquo;.
              </p>
            </div>
            {tripPlan.google_maps_url && (
              <a
                href={tripPlan.google_maps_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-sky-400/50 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-200 transition hover:border-sky-300/70 hover:bg-sky-500/25"
              >
                <span>
                  {addedStops.length > 0
                    ? `Open Route (${addedStops.length} Stop${addedStops.length > 1 ? "s" : ""}) in Google Maps`
                    : "Open Direct Route in Google Maps"}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
              </a>
            )}
          </div>

          {addedStops.length > 0 && (
            <div className="mb-3 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                Added Route Stops ({addedStops.length})
              </p>
              <div className="space-y-1.5">
                {addedStops.map((stop) => (
                  <div
                    key={stop.station_id}
                    onClick={() => onSelectStation(stop.station_id)}
                    className="flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-zinc-950/80 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-white">
                        Stop #{stop.stop_number}: {stop.station_name}
                      </span>
                      <span className="ml-2 text-zinc-400">
                        Km {stop.km_from_origin} • {stop.effective_kw} kW • {stop.app_name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold tabular-nums text-emerald-300">₹{stop.total_payable_inr}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleRouteStop(stop.station_id);
                        }}
                        className="rounded border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
            {discoverableChargers.map((ch) => {
              const isAdded = selectedSet.has(ch.station_id);
              const arrival = estimateStationArrival(
                tripPlan.start_soc,
                tripPlan.effective_range_km,
                ch.km_along_route
              );
              return (
                <div
                  key={ch.station_id}
                  onClick={() => onSelectStation(ch.station_id)}
                  className="flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5 text-xs transition hover:border-emerald-500/50"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-zinc-100">{ch.station_name}</p>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                          TRUTH_BADGE_CLASS[ch.truth_state]
                        }`}
                      >
                        {ch.verified_available ? "Verified Available" : ch.truth_state.replaceAll("_", " ")}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${arrival.badgeClass}`}
                      >
                        {arrival.label}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      {ch.operator} • Km {ch.km_along_route} along route •{" "}
                      <strong className="font-semibold text-sky-300">
                        +{ch.detour_km} km ({ch.detour_minutes}m detour)
                      </strong>{" "}
                      • {ch.connector_types.join(", ")} ({ch.effective_kw} kW)
                    </p>
                    {ch.amenities && ch.amenities.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {ch.amenities.map((a) => (
                          <span
                            key={a}
                            className="rounded border border-zinc-700/70 bg-zinc-950/70 px-2 py-0.5 text-[11px] text-zinc-300"
                          >
                            {a}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex w-full flex-row items-center justify-between gap-2 border-t border-white/10 pt-2 sm:w-auto sm:flex-col sm:items-end sm:border-t-0 sm:pt-0 sm:text-right">
                    <p className="text-sm font-semibold tabular-nums text-emerald-300">
                      ₹{ch.tariff_inr_per_kwh}/kWh
                    </p>
                    <div className="flex items-center gap-1.5">
                      {isAdded ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleRouteStop(ch.station_id);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-rose-400/50 bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
                        >
                          <X className="h-3 w-3" strokeWidth={2.5} />
                          <span>Cancel</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleRouteStop(ch.station_id);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                        >
                          <Plus className="h-3 w-3" strokeWidth={2.4} />
                          <span>Add to Route</span>
                        </button>
                      )}
                      <a
                        href={ch.google_maps_stop_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/20"
                      >
                        <span>Navigate</span>
                        <ArrowUpRight className="h-3 w-3" strokeWidth={2.2} />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT 5 COLS: Journey Readiness & Avoided Unreliable Stations */}
      <div className="lg:col-span-5 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Journey Feasibility Summary</h3>
            <p className="text-xs text-zinc-400">
              Real road distance &amp; verified charger insights
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Award className="h-3.5 w-3.5" strokeWidth={2} />
            <span>{tripPlan.badge.title}</span>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
            <p className="text-xs text-zinc-400">Direct Road Drive Time</p>
            <p className="mt-1 text-base font-semibold tabular-nums text-white">
              {fmtDuration(tripPlan.drive_minutes)}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
            <p className="text-xs text-zinc-400">Verified Along Route</p>
            <p className="mt-1 text-base font-semibold tabular-nums text-emerald-300">
              {tripPlan.verified_along_route_count ?? 0} Stations Ready
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
            <p className="text-xs text-zinc-400">Est. Energy Needed</p>
            <p className="mt-1 text-base font-semibold tabular-nums text-sky-300">
              {tripPlan.estimated_trip_charge_kwh ?? 0} kWh
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
            <p className="text-xs text-zinc-400">Road &amp; Traffic</p>
            <p className="mt-1 font-semibold text-zinc-100">
              {tripPlan.traffic_level} ({tripPlan.weather})
            </p>
          </div>
        </div>

        {tripPlan.skipped_traps.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-300">
              Flagged Chargers to Watch Out For ({tripPlan.skipped_traps.length})
            </p>
            {tripPlan.skipped_traps.map((trap) => (
              <div
                key={trap.station_id}
                onClick={() => onSelectStation(trap.station_id)}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-rose-500/40 bg-rose-950/25 px-3 py-2 text-xs text-rose-200"
              >
                <span className="inline-flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" strokeWidth={2.2} />
                  <strong>{trap.station_name}</strong> (App shows {trap.reported_status})
                </span>
                <span className="tabular-nums text-[11px]">Km {trap.km_from_origin}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
