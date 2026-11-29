"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  Check,
  Plus,
  X,
  Zap,
} from "lucide-react";
import { estimateStationArrival } from "@/lib/range";
import {
  ConnectorReadiness,
  DiscoverableCharger,
  StationInfo,
  TRUTH_BADGE_CLASS,
} from "@/lib/types";

interface Props {
  hasPlannedRoute: boolean;
  station: StationInfo | null;
  connectors: ConnectorReadiness[];
  batteryKwh: number;
  startSoc?: number;
  effectiveRangeKm?: number;
  discoverableCharger?: DiscoverableCharger | null;
  preferredStationIds: string[];
  selectedStopIds: string[];
  onTogglePreferred: (stationId: string) => void;
  onToggleRouteStop: (stationId: string) => void;
}

export function StationInspectorCard({
  hasPlannedRoute,
  station,
  connectors,
  batteryKwh,
  startSoc,
  effectiveRangeKm,
  discoverableCharger,
  preferredStationIds,
  selectedStopIds,
  onTogglePreferred,
  onToggleRouteStop,
}: Props) {
  const [chargePct, setChargePct] = useState<number>(60);

  if (!hasPlannedRoute || !station) {
    return (
      <div className="flex h-full min-h-[420px] lg:min-h-[490px] flex-col items-center justify-center rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-6 text-center shadow-xl">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
          <Zap className="h-5 w-5" strokeWidth={2.2} />
        </div>
        <h3 className="text-base font-semibold text-white">Verified Charger Details</h3>
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-zinc-400">
          Plan a route in Directions on the left, then click any charger on the map or route list to inspect its 4-signal verification, required app, and live ₹ fare calculator.
        </p>
      </div>
    );
  }

  const stConns = connectors.filter((c) => c.station_id === station.station_id);
  const primary =
    stConns.find((c) => c.truth_state === "VERIFIED_AVAILABLE") ??
    stConns.find((c) => c.truth_state === "AT_RISK") ??
    stConns[0];

  const signals = primary?.verification_signals ?? {
    ocpp_ok: true,
    bms_ok: true,
    gateway_ok: station.gateway_status === "ONLINE",
    driver_ok: station.driver_report_status === "WORKING",
    verified_count: 4,
  };

  const kwhNeeded = batteryKwh * (chargePct / 100);
  const baseFare = kwhNeeded * station.tariff_inr_per_kwh;
  const gst = station.gst_included ? 0 : baseFare * 0.18;
  const totalPayable = baseFare + gst;
  const usableKw = Math.max(5, primary?.effective_kw || 50);
  const estMinutes = (kwhNeeded / usableKw) * 60;
  const trappedWallet = station.supports_upi_roaming
    ? 0
    : Math.max(0, station.min_wallet_preload_inr - totalPayable);

  const isAddedStop = selectedStopIds.includes(station.station_id);
  const kmAlong = discoverableCharger?.km_along_route ?? station.km_from_origin;
  const arrival =
    startSoc !== undefined && effectiveRangeKm !== undefined
      ? estimateStationArrival(startSoc, effectiveRangeKm, kmAlong)
      : null;

  return (
    <div className="flex h-full flex-col justify-between gap-3 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
      <div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-medium text-zinc-400">
              {station.operator} • Km {discoverableCharger?.km_along_route ?? station.km_from_origin.toFixed(0)}
              {discoverableCharger && (
                <span className="ml-1.5 font-medium text-sky-300">
                  • Detour +{discoverableCharger.detour_km} km ({discoverableCharger.detour_minutes}m)
                </span>
              )}
            </p>
            <h3 className="mt-0.5 text-base font-semibold text-white">{station.name}</h3>
            {arrival && (
              <span
                className={`mt-1.5 inline-block rounded border px-2 py-0.5 text-[11px] font-medium tabular-nums ${arrival.badgeClass}`}
              >
                {arrival.label}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onTogglePreferred(station.station_id)}
              title="Bookmark as preferred charger"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                preferredStationIds.includes(station.station_id)
                  ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                  : "border-white/15 bg-zinc-900 text-zinc-300 hover:border-white/30 hover:text-white"
              }`}
            >
              <Bookmark
                className={`h-3 w-3 ${
                  preferredStationIds.includes(station.station_id) ? "fill-amber-300 text-amber-300" : ""
                }`}
                strokeWidth={2}
              />
              <span>{preferredStationIds.includes(station.station_id) ? "Saved" : "Save"}</span>
            </button>
            {primary && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  TRUTH_BADGE_CLASS[primary.truth_state]
                }`}
              >
                {primary.truth_state}
              </span>
            )}
          </div>
        </div>

        {/* Explicit Route Stop Control + Navigate Link */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {isAddedStop ? (
            <button
              type="button"
              onClick={() => onToggleRouteStop(station.station_id)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-400/55 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Cancel Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onToggleRouteStop(station.station_id)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Add to Route</span>
            </button>
          )}
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${station.lat},${station.lon}&travelmode=driving&dir_action=navigate`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:border-sky-300/70 hover:bg-sky-500/25"
          >
            <span>Navigate to Charger</span>
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
          </a>
        </div>

        {station.amenities && station.amenities.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {station.amenities.map((am) => (
              <span
                key={am}
                className="rounded-md border border-zinc-800 bg-zinc-900/80 px-2 py-0.5 text-[11px] text-zinc-300"
              >
                {am}
              </span>
            ))}
          </div>
        )}

        {/* Retained 4-Signal Live Verification Grid */}
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          {[
            [
              "1. OCPP Hardware",
              signals.ocpp_ok,
              primary?.heartbeat_age_sec !== null && primary?.heartbeat_age_sec !== undefined
                ? `${primary.heartbeat_age_sec.toFixed(0)}s HB`
                : "Stale",
            ],
            [
              "2. Vehicle BMS",
              signals.bms_ok,
              `${primary?.effective_kw.toFixed(0) ?? 0}/${primary?.rated_kw.toFixed(0) ?? 60} kW`,
            ],
            ["3. App Server", signals.gateway_ok, station.gateway_status],
            ["4. Driver Check-In", signals.driver_ok, station.driver_report_status],
          ].map(([label, ok, detail]) => (
            <div
              key={String(label)}
              className={`rounded-lg border px-2.5 py-2 ${
                ok
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                  : "border-rose-500/45 bg-rose-500/15 text-rose-200"
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{label}</span>
                {ok ? (
                  <Check className="h-3.5 w-3.5 text-emerald-300" strokeWidth={2.5} />
                ) : (
                  <X className="h-3.5 w-3.5 text-rose-300" strokeWidth={2.5} />
                )}
              </div>
              <p className="mt-0.5 text-[11px] font-medium tabular-nums opacity-85">{detail}</p>
            </div>
          ))}
        </div>

        {/* Retained App Required & Payment Warning */}
        <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">App / Payment Needed</span>
            <span className="font-semibold text-zinc-100">{station.app_name}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-zinc-400">Tariff Rate</span>
            <span className="font-semibold tabular-nums text-zinc-100">
              ₹{station.tariff_inr_per_kwh.toFixed(1)} / kWh{" "}
              <span className="font-normal text-zinc-400">(+18% GST)</span>
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-zinc-400">Wallet Rule</span>
            {station.supports_upi_roaming ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                <span>Direct UPI / Unified Pass (₹0 trapped)</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>Min ₹{station.min_wallet_preload_inr} wallet preload</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Interactive 10% - 100% Charge Calculator Slider */}
      <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/25 to-zinc-950 p-3.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-emerald-200">
            Charge Amount Calculator ({batteryKwh} kWh EV)
          </span>
          <span className="text-sm font-bold tabular-nums text-white">+{chargePct}%</span>
        </div>

        <input
          type="range"
          min={10}
          max={100}
          step={5}
          value={chargePct}
          onChange={(e) => setChargePct(Number(e.target.value))}
          className="mt-2.5 w-full accent-emerald-400"
        />

        <div className="mt-2 flex gap-1.5">
          {[10, 25, 60, 80, 100].map((pct) => (
            <button
              key={pct}
              onClick={() => setChargePct(pct)}
              className={`flex-1 rounded-md border py-1 text-xs tabular-nums transition ${
                chargePct === pct
                  ? "border-emerald-400 bg-emerald-500/20 font-semibold text-emerald-200"
                  : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {pct}%
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-zinc-800/80 pt-2.5 text-center">
          <div>
            <p className="text-[11px] text-zinc-400">Energy</p>
            <p className="text-base font-semibold tabular-nums text-zinc-100">{kwhNeeded.toFixed(1)} kWh</p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-400">Payable (incl. GST)</p>
            <p className="text-lg font-bold tabular-nums text-emerald-300">
              ₹{Math.round(totalPayable)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-400">Est. Time</p>
            <p className="text-base font-semibold tabular-nums text-zinc-100">
              {primary?.truth_state === "AT_RISK" ? "FAILS" : `${Math.round(estMinutes)} min`}
            </p>
          </div>
        </div>

        {trappedWallet > 0 && (
          <p className="mt-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-center text-xs text-amber-200">
            Proprietary wallet trap: ₹{Math.round(trappedWallet)} stays stuck after this charge!
          </p>
        )}
      </div>
    </div>
  );
}
