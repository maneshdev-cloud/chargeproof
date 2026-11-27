"use client";

import React, { useState } from "react";
import { ConnectorReadiness, StationInfo, TRUTH_BADGE_CLASS, TruthState } from "@/lib/types";

interface Props {
  connectors: ConnectorReadiness[];
  stations?: StationInfo[];
}

const FRIENDLY_LABELS: Record<TruthState, string> = {
  VERIFIED_AVAILABLE: "Ready to Charge",
  OCCUPIED: "In Use Now",
  POWER_LIMITED: "Charging Slowly",
  UNVERIFIED: "Status Unclear",
  AT_RISK: "Issue Reported",
  UNAVAILABLE: "Out of Service",
};

const FILTERS: { id: "ALL" | TruthState; label: string }[] = [
  { id: "ALL", label: "All Chargers" },
  { id: "VERIFIED_AVAILABLE", label: "Ready to Charge" },
  { id: "POWER_LIMITED", label: "Charging Slowly" },
  { id: "AT_RISK", label: "Issue Reported" },
  { id: "OCCUPIED", label: "In Use" },
  { id: "UNVERIFIED", label: "Unclear" },
  { id: "UNAVAILABLE", label: "Out of Service" },
];

export function ConnectorLedger({ connectors, stations = [] }: Props) {
  const [filter, setFilter] = useState<"ALL" | TruthState>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visible =
    filter === "ALL" ? connectors : connectors.filter((c) => c.truth_state === filter);

  const inspected =
    connectors.find((c) => c.connector_id === selectedId) ??
    visible.find((c) => c.truth_state === "AT_RISK") ??
    visible[0] ??
    null;

  const stationName = (sid: string) =>
    stations.find((s) => s.station_id === sid)?.name ?? sid;

  const friendlySummary = (c: ConnectorReadiness): string => {
    if (c.truth_state === "VERIFIED_AVAILABLE") {
      return `Working smoothly at up to ${c.effective_kw.toFixed(0)} kW. Online checks, recent EV sessions, and payment system are all green.`;
    }
    if (c.truth_state === "POWER_LIMITED") {
      return `Delivering reduced power (${c.effective_kw.toFixed(0)} kW instead of ${c.rated_kw.toFixed(0)} kW), so charging will take longer than normal.`;
    }
    if (c.truth_state === "OCCUPIED") {
      return `Another EV is currently charging here (${c.effective_kw.toFixed(0)} kW). Estimated free in ~${c.expected_release_min.toFixed(0)} mins.`;
    }
    if (c.truth_state === "AT_RISK") {
      return "Standard apps may still show this bay as free, but recent vehicles reported failed starts, zero power, or a downed payment app.";
    }
    if (c.truth_state === "UNVERIFIED") {
      return "Live status from this charger has gone quiet. Check an alternative bay before driving out of your way.";
    }
    return "This connector is currently offline or turned off for maintenance.";
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-8 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              Charger Health Along Your Route ({visible.length} of {connectors.length} plugs)
            </h3>
            <p className="text-xs text-zinc-400">
              Plain-English status verified against real charging sessions &amp; payment app uptime
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  filter === f.id
                    ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200"
                    : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[400px] overflow-auto rounded-xl border border-zinc-800/80">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-zinc-900 text-[11px] uppercase text-zinc-400">
              <tr>
                <th className="px-3 py-2.5">Station &amp; Plug</th>
                <th className="px-3 py-2.5">Public App Shows</th>
                <th className="px-3 py-2.5">Verified Status</th>
                <th className="px-3 py-2.5">Real Speed</th>
                <th className="px-3 py-2.5">Health Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {visible.map((c) => {
                const mismatch =
                  c.reported_status === "AVAILABLE" && c.truth_state !== "VERIFIED_AVAILABLE";
                return (
                  <tr
                    key={c.connector_id}
                    onClick={() => setSelectedId(c.connector_id)}
                    className={`cursor-pointer transition hover:bg-zinc-900/70 ${
                      inspected?.connector_id === c.connector_id ? "bg-zinc-900/90" : ""
                    }`}
                  >
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-zinc-100">{stationName(c.station_id)}</p>
                      <p className="text-[11px] text-zinc-400">
                        {c.connector_id} • {c.connector_type} plug
                      </p>
                    </td>
                    <td className="px-3 py-2.5 text-zinc-300">
                      <span className="capitalize">{c.reported_status.toLowerCase()}</span>
                      {mismatch && (
                        <span className="ml-1.5 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                          Mismatch
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          TRUTH_BADGE_CLASS[c.truth_state]
                        }`}
                      >
                        {FRIENDLY_LABELS[c.truth_state]}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-zinc-200">
                      {c.effective_kw.toFixed(0)} kW{" "}
                      <span className="text-[10px] text-zinc-500">/ {c.rated_kw.toFixed(0)}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-16 overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className={`h-full ${
                              c.readiness_score >= 70
                                ? "bg-emerald-400"
                                : c.readiness_score >= 45
                                ? "bg-amber-400"
                                : "bg-rose-500"
                            }`}
                            style={{ width: `${c.readiness_score}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs font-bold text-zinc-200">
                          {c.readiness_score.toFixed(0)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Simple Plain-English Checkup Card */}
      <div className="lg:col-span-4 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Simple Charger Checkup</h3>
          {inspected && (
            <span
              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                TRUTH_BADGE_CLASS[inspected.truth_state]
              }`}
            >
              {FRIENDLY_LABELS[inspected.truth_state]}
            </span>
          )}
        </div>

        {inspected ? (
          <div className="space-y-3 text-xs">
            <div className="border-b border-zinc-800 pb-2">
              <p className="text-sm font-bold text-zinc-100">{stationName(inspected.station_id)}</p>
              <p className="text-[11px] text-zinc-400">
                Plug {inspected.connector_id} ({inspected.connector_type}) • App:{" "}
                {inspected.app_name ?? "Standard UPI / App"}
              </p>
            </div>

            <p className="leading-relaxed text-zinc-200">{friendlySummary(inspected)}</p>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {[
                ["Charger Online", inspected.verification_signals?.ocpp_ok ?? true],
                ["Full Charging Speed", inspected.verification_signals?.bms_ok ?? true],
                ["Payment App Working", inspected.verification_signals?.gateway_ok ?? true],
                ["Clear Parking Bay", inspected.verification_signals?.driver_ok ?? true],
              ].map(([label, ok]) => (
                <div
                  key={String(label)}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-2 ${
                    ok
                      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                      : "border-rose-500/45 bg-rose-500/15 text-rose-200"
                  }`}
                >
                  <span>{label}</span>
                  <span className="font-bold">{ok ? "✓ Yes" : "✕ No"}</span>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
              <p className="mb-1.5 text-[11px] font-semibold uppercase text-zinc-400">
                What You Should Do
              </p>
              <ul className="space-y-1 text-zinc-300">
                {inspected.ops_actions.map((act) => (
                  <li key={act} className="flex items-start gap-1.5">
                    <span className="text-emerald-400">▸</span>
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <p className="text-xs text-zinc-500">Click any charger row to see its simple health check.</p>
        )}
      </div>
    </div>
  );
}
