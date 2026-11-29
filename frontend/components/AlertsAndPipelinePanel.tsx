"use client";

import React from "react";
import { Activity, AlertTriangle, Cpu, Radio } from "lucide-react";
import { OperationalAlert, RuntimeState, StreamFeedItem } from "@/lib/types";

interface Props {
  alerts: OperationalAlert[];
  metrics: RuntimeState["metrics"];
  recentStream?: StreamFeedItem[];
}

const SEV_CLASS: Record<OperationalAlert["severity"], string> = {
  CRITICAL: "border-rose-500/45 bg-rose-500/10 text-rose-200",
  HIGH: "border-amber-500/45 bg-amber-500/10 text-amber-200",
  MEDIUM: "border-orange-500/40 bg-orange-500/10 text-orange-200",
  INFO: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
};

export function AlertsAndPipelinePanel({
  alerts,
  metrics,
  recentStream = [],
}: Props) {
  return (
    <div className="space-y-4">
      {/* Condense Engine Runtime Telemetry Strip */}
      <div className="rounded-2xl border border-white/12 bg-[#0b111e] p-4 shadow-xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/35 bg-cyan-500/15 text-cyan-300">
              <Cpu className="h-3.5 w-3.5" strokeWidth={2.2} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-white">
                Condense Python CTF Runtime Metrics
              </h3>
              <p className="text-[11px] text-zinc-400">
                Real-time stateful ingestion, deduplication &amp; event-time stream windowing
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
            <Radio className="h-2.5 w-2.5 animate-pulse" />
            CONDENSE CTF LIVE
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["Raw Events", String(metrics.raw_events_received), "text-white"],
            ["Processed", String(metrics.events_processed), "text-emerald-300"],
            ["Duplicates Dropped", String(metrics.duplicates_dropped), "text-amber-300"],
            ["Out-of-Order Sorted", String(metrics.out_of_order_events), "text-cyan-300"],
            ["Avg CTF Latency", `${metrics.avg_processing_ms.toFixed(2)} ms`, "text-white"],
            ["Recoveries Detected", String(metrics.recoveries_detected), "text-emerald-300"],
          ].map(([label, val, cls]) => (
            <div
              key={label}
              className="rounded-xl border border-white/10 bg-[#080d18] px-3 py-2.5"
            >
              <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                {label}
              </p>
              <p className={`mt-1 font-mono text-lg font-bold tabular-nums ${cls}`}>{val}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Two Modular Columns: Live Ingest Stream + Operational Alerts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Live Stream Event Feed */}
        <div className="lg:col-span-7 rounded-2xl border border-white/12 bg-[#0b111e] p-4 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-cyan-300" strokeWidth={2.2} />
              <h3 className="text-sm font-bold text-white">
                Live Ingestion Stream ({recentStream.length})
              </h3>
            </div>
            <span className="text-[11px] text-zinc-400">
              {metrics.noise_reduction_pct}% alert noise filtered
            </span>
          </div>

          <div className="max-h-[300px] overflow-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-white/10 bg-[#0e1628] text-[10px] font-semibold uppercase text-zinc-400">
                <tr>
                  <th className="px-3 py-2">Event Type</th>
                  <th className="px-3 py-2">Entity</th>
                  <th className="px-3 py-2">Pipeline Result</th>
                  <th className="px-3 py-2 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {recentStream.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-zinc-500">
                      Awaiting telemetry events…
                    </td>
                  </tr>
                ) : (
                  recentStream.map((evt) => (
                    <tr key={`${evt.event_id}-${evt.ts}`} className="hover:bg-white/[0.03]">
                      <td className="px-3 py-2 font-mono text-[11px] text-cyan-200">
                        {evt.event_type}
                      </td>
                      <td className="px-3 py-2 font-medium text-zinc-200">{evt.entity}</td>
                      <td className="px-3 py-2 text-[11px]">
                        <span
                          className={
                            evt.status === "processed"
                              ? "text-emerald-300"
                              : "text-amber-300"
                          }
                        >
                          {evt.status}
                          {evt.reason ? ` (${evt.reason})` : ""}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[11px] tabular-nums text-zinc-400">
                        {evt.processing_ms.toFixed(2)} ms
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Operational Alerts Feed */}
        <div className="lg:col-span-5 rounded-2xl border border-white/12 bg-[#0b111e] p-4 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-300" strokeWidth={2.2} />
              <h3 className="text-sm font-bold text-white">
                Station Alerts ({alerts.length})
              </h3>
            </div>
            <span className="text-[11px] text-zinc-400">
              {metrics.reroutes_triggered} safe reroutes
            </span>
          </div>

          <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
            {alerts.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#080d18] p-4 text-xs text-zinc-400">
                All corridor stations verified normal right now. Trigger a simulated fault in Charger Health to test alerts.
              </div>
            ) : (
              alerts.map((al) => (
                <div
                  key={al.alert_id}
                  className={`rounded-xl border p-3 text-xs ${SEV_CLASS[al.severity]}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{al.title}</span>
                    <span className="rounded border border-white/15 bg-black/30 px-1.5 py-0.5 font-mono text-[10px]">
                      {al.severity}
                    </span>
                  </div>
                  <p className="mt-1 opacity-90">{al.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
