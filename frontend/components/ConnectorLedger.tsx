"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  Clock,
  Plus,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { RouteRequiredEmptyState } from "@/components/RouteRequiredEmptyState";
import { ConnectorReadiness, StationInfo, TRUTH_BADGE_CLASS, TruthState } from "@/lib/types";

interface Props {
  hasPlannedRoute: boolean;
  connectors: ConnectorReadiness[];
  stations?: StationInfo[];
  selectedStopIds?: string[];
  onToggleRouteStop?: (sid: string) => void;
  onInjectScenario?: (name: string) => Promise<void> | void;
  onPlanRouteClick?: () => void;
}

const FRIENDLY_LABELS: Record<TruthState, string> = {
  VERIFIED_AVAILABLE: "Verified Ready",
  OCCUPIED: "In Session",
  POWER_LIMITED: "Derated",
  UNVERIFIED: "Stale / Unclear",
  AT_RISK: "Fault Risk",
  UNAVAILABLE: "Offline",
};

const FILTERS: { id: "ALL" | TruthState; label: string }[] = [
  { id: "ALL", label: "All Plugs" },
  { id: "VERIFIED_AVAILABLE", label: "Verified Ready" },
  { id: "OCCUPIED", label: "In Session" },
  { id: "POWER_LIMITED", label: "Derated" },
  { id: "AT_RISK", label: "Fault Risk" },
  { id: "UNAVAILABLE", label: "Offline" },
];

export function ConnectorLedger({
  hasPlannedRoute,
  connectors,
  stations = [],
  selectedStopIds = [],
  onToggleRouteStop,
  onInjectScenario,
  onPlanRouteClick,
}: Props) {
  const [filter, setFilter] = useState<"ALL" | TruthState>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [simBusy, setSimBusy] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedStopIds), [selectedStopIds]);

  const stats = useMemo(() => {
    const total = connectors.length;
    const ready = connectors.filter((c) => c.truth_state === "VERIFIED_AVAILABLE").length;
    const issues = connectors.filter((c) =>
      ["AT_RISK", "UNAVAILABLE", "POWER_LIMITED", "UNVERIFIED"].includes(c.truth_state)
    ).length;
    const avgScore =
      total > 0
        ? Math.round(connectors.reduce((acc, c) => acc + c.readiness_score, 0) / total)
        : 0;
    return { total, ready, issues, avgScore };
  }, [connectors]);

  if (!hasPlannedRoute) {
    return (
      <RouteRequiredEmptyState
        title="Plan a Trip to Stream Charger Health"
        subtitle="Live OCPP hardware heartbeats, BMS real vs rated kW output, and payment gateway health load for your active corridor."
        onAction={onPlanRouteClick}
      />
    );
  }

  const visible =
    filter === "ALL" ? connectors : connectors.filter((c) => c.truth_state === filter);

  const inspected =
    connectors.find((c) => c.connector_id === selectedId) ??
    visible.find((c) => c.truth_state === "AT_RISK" || c.truth_state === "POWER_LIMITED") ??
    visible[0] ??
    null;

  const stationOf = (sid: string) => stations.find((s) => s.station_id === sid) ?? null;

  const triggerScenario = async (name: string) => {
    if (!onInjectScenario) return;
    setSimBusy(true);
    try {
      await onInjectScenario(name);
    } finally {
      setSimBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* MODULE 1: LIVE TELEMETRY KPI STRIP */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-white/12 bg-[#0b111e] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Monitored Corridor Plugs
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-white">{stats.total}</p>
          <p className="mt-0.5 text-[11px] text-zinc-500">Live telemetry stream active</p>
        </div>

        <div className="rounded-xl border border-emerald-400/30 bg-[#0a161a] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300/80">
            4-Signal Verified Ready
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-300">{stats.ready}</p>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            {stats.total > 0 ? Math.round((stats.ready / stats.total) * 100) : 0}% bays green
          </p>
        </div>

        <div className="rounded-xl border border-amber-400/25 bg-[#151314] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/80">
            Derated / Risk Flags
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-amber-300">{stats.issues}</p>
          <p className="mt-0.5 text-[11px] text-zinc-400">Caught beyond public app status</p>
        </div>

        <div className="rounded-xl border border-cyan-400/25 bg-[#0b1422] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300/80">
            Mean Corridor Score
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-cyan-200">{stats.avgScore}%</p>
          <p className="mt-0.5 text-[11px] text-zinc-400">Weighted 4-stream Bayesian score</p>
        </div>
      </div>

      {/* MODULE 2 + MODULE 3: DIAGNOSTICS GRID & 4-SIGNAL EVIDENCE PANEL */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Diagnostics Grid */}
        <div className="lg:col-span-8 rounded-2xl border border-white/12 bg-[#0b111e] p-4 shadow-xl">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white">
                  Live Corridor Plug Diagnostics
                </h3>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  <Radio className="h-2.5 w-2.5 animate-pulse" />
                  Live WebSocket
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                Basis: OCPP Heartbeat + Vehicle BMS kW Delivery + Gateway Uptime + Bay Check-in
              </p>
            </div>

            {onInjectScenario && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={simBusy}
                  onClick={() => void triggerScenario("inject_fault_st_b")}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-400/45 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
                >
                  <ShieldAlert className="h-3 w-3" strokeWidth={2.2} />
                  <span>Simulate Fault</span>
                </button>
                <button
                  type="button"
                  disabled={simBusy}
                  onClick={() => void triggerScenario("recovery")}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3" strokeWidth={2.2} />
                  <span>Recover</span>
                </button>
              </div>
            )}
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  filter === f.id
                    ? "border-emerald-400/60 bg-emerald-500/18 text-emerald-200"
                    : "border-white/12 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="max-h-[420px] overflow-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-white/10 bg-[#0e1628] text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-3 py-2.5">Station &amp; Connector</th>
                  <th className="px-3 py-2.5">App vs Verified Truth</th>
                  <th className="px-3 py-2.5">BMS Output</th>
                  <th className="px-3 py-2.5">OCPP HB</th>
                  <th className="px-3 py-2.5">Score</th>
                  {onToggleRouteStop && <th className="px-3 py-2.5 text-right">Route</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {visible.map((c) => {
                  const st = stationOf(c.station_id);
                  const mismatch =
                    c.reported_status === "AVAILABLE" && c.truth_state !== "VERIFIED_AVAILABLE";
                  const pctPower = Math.min(
                    100,
                    Math.round((c.effective_kw / Math.max(1, c.rated_kw)) * 100)
                  );
                  const isAdded = selectedSet.has(c.station_id);
                  const hbAge = c.heartbeat_age_sec;

                  return (
                    <tr
                      key={c.connector_id}
                      onClick={() => setSelectedId(c.connector_id)}
                      className={`cursor-pointer transition hover:bg-white/[0.04] ${
                        inspected?.connector_id === c.connector_id ? "bg-emerald-500/[0.07]" : ""
                      }`}
                    >
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-zinc-100">{st?.name ?? c.station_id}</p>
                        <p className="text-[11px] text-zinc-400">
                          {c.connector_id} · {c.connector_type} · {st?.operator ?? ""}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-col gap-1">
                          <span
                            className={`inline-block w-fit rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                              TRUTH_BADGE_CLASS[c.truth_state]
                            }`}
                          >
                            {FRIENDLY_LABELS[c.truth_state]}
                          </span>
                          <span className="text-[10px] text-zinc-500">
                            App claims:{" "}
                            <span className={mismatch ? "font-semibold text-amber-300" : "text-zinc-400"}>
                              {c.reported_status}
                              {mismatch ? " (Mismatch)" : ""}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="w-24">
                          <div className="flex justify-between font-mono text-[11px] text-zinc-200">
                            <span>{c.effective_kw.toFixed(0)}kW</span>
                            <span className="text-zinc-500">/{c.rated_kw.toFixed(0)}</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                            <div
                              className={`h-full ${
                                pctPower >= 80
                                  ? "bg-emerald-400"
                                  : pctPower >= 45
                                  ? "bg-amber-400"
                                  : "bg-rose-500"
                              }`}
                              style={{ width: `${pctPower}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums">
                        {hbAge !== null ? (
                          <span
                            className={
                              hbAge <= 45
                                ? "text-emerald-300"
                                : hbAge <= 150
                                ? "text-amber-300"
                                : "text-rose-300"
                            }
                          >
                            {Math.round(hbAge)}s
                          </span>
                        ) : (
                          <span className="text-rose-400">Stale</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs font-bold tabular-nums text-white">
                        {c.readiness_score.toFixed(0)}%
                      </td>
                      {onToggleRouteStop && (
                        <td className="px-3 py-2.5 text-right">
                          {isAdded ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleRouteStop(c.station_id);
                              }}
                              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-rose-400/45 bg-rose-500/15 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/25"
                            >
                              <X className="h-2.5 w-2.5" strokeWidth={2.5} />
                              <span>Cancel</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleRouteStop(c.station_id);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/[0.06] px-2 py-1 text-[10px] font-semibold text-zinc-200 hover:border-emerald-400/50 hover:text-emerald-200"
                            >
                              <Plus className="h-2.5 w-2.5" strokeWidth={2.5} />
                              <span>Add Stop</span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modular 4-Signal Evidence Inspector */}
        <div className="lg:col-span-4 rounded-2xl border border-white/12 bg-[#0b111e] p-4 shadow-xl">
          <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" strokeWidth={2} />
              <h3 className="text-sm font-bold text-white">4-Signal Audit</h3>
            </div>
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
              <div>
                <p className="text-sm font-bold text-white">
                  {stationOf(inspected.station_id)?.name ?? inspected.station_id}
                </p>
                <p className="text-[11px] text-zinc-400">
                  {inspected.connector_id} · {inspected.connector_type} · ₹
                  {stationOf(inspected.station_id)?.tariff_inr_per_kwh ?? 20}/kWh
                </p>
              </div>

              {/* Mathematical Weighting Signals */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#080d18] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Telemetry Stream Evidence
                </p>
                {[
                  {
                    name: "1. OCPP Heartbeat (25%)",
                    ok: inspected.verification_signals?.ocpp_ok ?? true,
                    val:
                      inspected.heartbeat_age_sec !== null
                        ? `${Math.round(inspected.heartbeat_age_sec)}s ago`
                        : "Timeout",
                  },
                  {
                    name: "2. BMS Power Meter (45%)",
                    ok: inspected.verification_signals?.bms_ok ?? true,
                    val: `${inspected.effective_kw.toFixed(1)} / ${inspected.rated_kw.toFixed(0)} kW`,
                  },
                  {
                    name: "3. App Gateway (15%)",
                    ok: inspected.verification_signals?.gateway_ok ?? true,
                    val: inspected.gateway_status ?? "ONLINE",
                  },
                  {
                    name: "4. Driver Bay Signal (15%)",
                    ok: inspected.verification_signals?.driver_ok ?? true,
                    val: inspected.driver_report_status ?? "WORKING",
                  },
                ].map((sig) => (
                  <div
                    key={sig.name}
                    className="flex items-center justify-between border-b border-white/[0.06] pb-1.5 last:border-none last:pb-0"
                  >
                    <span className="text-[11px] text-zinc-300">{sig.name}</span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold ${
                        sig.ok ? "text-emerald-300" : "text-rose-300"
                      }`}
                    >
                      {sig.val}
                      {sig.ok ? (
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                      ) : (
                        <AlertTriangle className="h-3 w-3" strokeWidth={2.3} />
                      )}
                    </span>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-white/10 bg-[#080d18] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Engine Diagnostic Summary
                </p>
                <p className="mt-1 leading-relaxed text-[11px] text-zinc-200">
                  {inspected.diagnostic_summary ||
                    `${inspected.effective_kw.toFixed(0)} kW verified throughput.`}
                </p>
                {inspected.reason_codes.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {inspected.reason_codes.slice(0, 4).map((rc) => (
                      <span
                        key={rc}
                        className="rounded border border-white/15 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300"
                      >
                        {rc}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#080d18] px-3 py-2 text-[11px]">
                <span className="inline-flex items-center gap-1 text-zinc-400">
                  <Activity className="h-3.5 w-3.5 text-cyan-300" />
                  Readiness Confidence
                </span>
                <span className="font-mono font-bold text-white">
                  {Math.round((inspected.confidence ?? 0.9) * 100)}% ·{" "}
                  {inspected.bms_sessions_count} BMS sessions
                </span>
              </div>
            </div>
          ) : (
            <div className="flex h-48 items-center justify-center text-xs text-zinc-500">
              <Clock className="mr-1.5 h-3.5 w-3.5" />
              Select any connector row to inspect 4-signal evidence.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
