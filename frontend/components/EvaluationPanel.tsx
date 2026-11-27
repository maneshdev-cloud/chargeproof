"use client";

import React from "react";
import { BenchmarkReport } from "@/lib/types";

interface Props {
  benchmark: BenchmarkReport | null;
  running: boolean;
  onRunBenchmark: () => void;
}

export function EvaluationPanel({ benchmark, running, onRunBenchmark }: Props) {
  return (
    <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-5 shadow-xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white">
            Reliability Benchmark: Standard Apps vs. ChargeProof (200 Simulated Trips)
          </h3>
          <p className="mt-0.5 text-xs text-zinc-400">
            Simulated road test comparing trips that trust charger apps alone against ChargeProof’s 4-signal verification.
          </p>
        </div>
        <button
          onClick={onRunBenchmark}
          disabled={running}
          className="rounded-xl border border-emerald-500/60 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
        >
          {running ? "Testing 200 Trips…" : "Re-Run 200-Trip Test"}
        </button>
      </div>

      {benchmark && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Plain-English Stranded Comparison */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
            <p className="text-xs font-semibold text-zinc-200">
              How Often Drivers Reach a Broken Charger ({benchmark.num_trips} Simulated Trips)
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-rose-300">Regular Apps (Show Unverified Chargers)</span>
                  <span className="font-mono font-bold text-rose-300">
                    {benchmark.baseline_stranded_rate_pct}% ({benchmark.baseline_stranded_arrivals} failed stops)
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full bg-rose-500"
                    style={{ width: `${Math.min(100, benchmark.baseline_stranded_rate_pct)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-emerald-300">ChargeProof (4-Signal Verified Stops)</span>
                  <span className="font-mono font-bold text-emerald-300">
                    {benchmark.chargeproof_stranded_rate_pct}% ({benchmark.chargeproof_stranded_arrivals} failed stops)
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${Math.max(2, benchmark.chargeproof_stranded_rate_pct)}%` }}
                  />
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs text-zinc-300">
              Result:{" "}
              <span className="font-mono text-sm font-bold text-emerald-300">
                {benchmark.stranded_reduction_pct}% fewer drivers stranded
              </span>{" "}
              at dead or offline chargers.
            </p>
          </div>

          {/* Everyday Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              ["Broken Stops Caught", `${benchmark.failed_start_detection_recall_pct}%`, "text-emerald-300"],
              ["Status Accuracy", `${benchmark.readiness_classification_accuracy_pct}%`, "text-sky-300"],
              ["False Warnings", `${benchmark.healthy_false_alarm_rate_pct}%`, "text-zinc-100"],
              ["Recoveries Spotted", `${benchmark.recovery_detection_rate_pct}%`, "text-emerald-300"],
              ["Update Speed", `${benchmark.mean_decision_latency_ms} ms`, "text-sky-300"],
              ["Noise Filtered", `${benchmark.noise_reduction_pct}%`, "text-purple-300"],
            ].map(([label, val, cls]) => (
              <div
                key={label}
                className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3"
              >
                <p className="text-[11px] text-zinc-400">{label}</p>
                <p className={`mt-1 font-mono text-xl font-extrabold ${cls}`}>{val}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
