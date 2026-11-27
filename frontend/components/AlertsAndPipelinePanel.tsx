"use client";

import React from "react";
import { OperationalAlert, RuntimeState } from "@/lib/types";

interface Props {
  alerts: OperationalAlert[];
  metrics: RuntimeState["metrics"];
}

const SEV_CLASS: Record<OperationalAlert["severity"], string> = {
  CRITICAL: "border-rose-500/50 bg-rose-500/10 text-rose-200",
  HIGH: "border-amber-500/50 bg-amber-500/10 text-amber-200",
  MEDIUM: "border-orange-500/40 bg-orange-500/10 text-orange-200",
  INFO: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
};

export function AlertsAndPipelinePanel({ alerts, metrics }: Props) {
  const stages = [
    {
      step: "1. Collect Data",
      title: "Condense Input Stream (Kafka + HTTP)",
      detail: `${metrics.raw_events_received} charger, battery, app payment & road traffic updates processed`,
    },
    {
      step: "2. Clean & Verify",
      title: "Data Filtering & Deduplication",
      detail: `${metrics.duplicates_dropped} duplicates removed & ${metrics.out_of_order_events} delayed messages sorted`,
    },
    {
      step: "3. Spatial Zones",
      title: "Condense Route & Station Geofences",
      detail: "Monitors route proximity & charger health changes without duplicate alerts",
    },
    {
      step: "4. Python Engine",
      title: "ChargeProof Condense Python CTF",
      detail: `Scores charger reliability & EV range in ${metrics.avg_processing_ms.toFixed(2)} ms per event`,
    },
    {
      step: "5. Instant Updates",
      title: "Output Stream → Planner & Alerts",
      detail: `${metrics.reroutes_triggered} safe reroutes • ${metrics.noise_reduction_pct}% alert noise reduced`,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-6 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Recent Station Alerts ({alerts.length})
          </h3>
          <span className="text-xs text-zinc-400">
            {metrics.recoveries_detected} chargers verified back online
          </span>
        </div>

        <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
          {alerts.length === 0 ? (
            <p className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 text-xs text-zinc-400">
              All monitored corridor chargers are operating normally right now.
            </p>
          ) : (
            alerts.map((al) => (
              <div
                key={al.alert_id}
                className={`rounded-xl border p-3 text-xs ${SEV_CLASS[al.severity]}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{al.title}</span>
                  <span className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[10px]">
                    {al.severity}
                  </span>
                </div>
                <p className="mt-1 opacity-90">{al.message}</p>
                {al.ops_actions.length > 0 && (
                  <p className="mt-1.5 font-mono text-[10px] opacity-80">
                    Advice: {al.ops_actions[0]}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Retained Condense Python Technology Section */}
      <div className="lg:col-span-6 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">
              Condense Python Technology Pipeline
            </h3>
            <p className="text-xs text-zinc-400">
              Real-time Python Custom Transform Framework (CTF) powering ChargeProof
            </p>
          </div>
          <span className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-emerald-300">
            CONDENSE PYTHON CTF
          </span>
        </div>

        <div className="space-y-2">
          {stages.map((st, idx) => (
            <div
              key={st.step}
              className="rounded-xl border border-zinc-800 bg-zinc-900/70 px-3.5 py-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold text-emerald-300">{st.step}</span>
                <span className="font-semibold text-zinc-100">{st.title}</span>
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">{st.detail}</p>
              {idx < stages.length - 1 && (
                <div className="mt-1 text-center font-mono text-[10px] text-zinc-600">↓</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
