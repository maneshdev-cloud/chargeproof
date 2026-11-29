"use client";

import React from "react";
import { BarChart3, Play, ShieldCheck } from "lucide-react";
import { BenchmarkReport } from "@/lib/types";

interface Props {
  benchmark: BenchmarkReport | null;
  running: boolean;
  onRunBenchmark: () => void;
}

export function EvaluationPanel({ benchmark, running, onRunBenchmark }: Props) {
  return (
    <div className="rounded-2xl border border-white/12 bg-[#0b111e] p-5 shadow-xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
              <BarChart3 className="h-3.5 w-3.5" strokeWidth={2.2} />
            </span>
            <h3 className="text-base font-bold text-white">
              Reliability Benchmark Simulation ({benchmark?.num_trips ?? 200} Trips)
            </h3>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Simulated fault-injection suite comparing public app availability flags against 4-signal verification.
          </p>
        </div>

        <button
          type="button"
          onClick={onRunBenchmark}
          disabled={running}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/55 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:border-emerald-300/75 hover:bg-emerald-500/25 disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" strokeWidth={2.2} />
          <span>{running ? "Running 200 Trips…" : "Re-Run 200-Trip Test"}</span>
        </button>
      </div>

      {benchmark && (
        <div className="space-y-4">
          {/* 5 Modular KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              ["Stranded Reduction", `${benchmark.stranded_reduction_pct}%`, "text-emerald-300"],
              ["Fault Recall", `${benchmark.failed_start_detection_recall_pct}%`, "text-emerald-300"],
              ["Classification Acc", `${benchmark.readiness_classification_accuracy_pct}%`, "text-cyan-300"],
              ["Mean Decision Latency", `${benchmark.mean_decision_latency_ms} ms`, "text-white"],
              ["Alert Noise Filtered", `${benchmark.noise_reduction_pct}%`, "text-cyan-300"],
            ].map(([label, val, cls]) => (
              <div
                key={label}
                className="rounded-xl border border-white/10 bg-[#080d18] p-3"
              >
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  {label}
                </p>
                <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${cls}`}>{val}</p>
              </div>
            ))}
          </div>

          {/* Comparison Bars */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#080d18] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-rose-300">
                  Standard Apps (Unverified App Status)
                </span>
                <span className="font-mono font-bold text-rose-300">
                  {benchmark.baseline_stranded_rate_pct}% ({benchmark.baseline_stranded_arrivals} failed)
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-rose-500 transition-all"
                  style={{ width: `${Math.min(100, benchmark.baseline_stranded_rate_pct)}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-zinc-400">
                Directs EVs to dead/stale connectors that still broadcast AVAILABLE.
              </p>
            </div>

            <div className="rounded-xl border border-emerald-400/25 bg-[#08121a] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2.2} />
                  <span>ChargeProof (4-Signal Verified)</span>
                </span>
                <span className="font-mono font-bold text-emerald-300">
                  {benchmark.chargeproof_stranded_rate_pct}% ({benchmark.chargeproof_stranded_arrivals} failed)
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all"
                  style={{ width: `${Math.max(2, benchmark.chargeproof_stranded_rate_pct)}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-zinc-400">
                False alarm rate: {benchmark.healthy_false_alarm_rate_pct}% · Recovery detection:{" "}
                {benchmark.recovery_detection_rate_pct}%
              </p>
            </div>
          </div>

          <p className="text-[11px] text-zinc-500">{benchmark.disclaimer}</p>
        </div>
      )}
    </div>
  );
}
