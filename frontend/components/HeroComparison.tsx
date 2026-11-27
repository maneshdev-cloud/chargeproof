"use client";

import React from "react";
import { VehicleDecision, VehicleState } from "@/lib/types";

interface Props {
  vehicles: VehicleState[];
  decisions: VehicleDecision[];
  selectedVehicleId: string;
  onSelectVehicle: (vid: string) => void;
}

export function HeroComparison({
  vehicles,
  decisions,
  selectedVehicleId,
  onSelectVehicle,
}: Props) {
  const veh = vehicles.find((v) => v.vehicle_id === selectedVehicleId) ?? vehicles[0];
  const decision =
    decisions.find((d) => d.vehicle_id === veh?.vehicle_id) ?? veh?.last_decision;

  if (!veh || !decision) return null;

  const isReroute = decision.decision === "REROUTE";

  return (
    <section className="space-y-3">
      {/* Simple Vehicle Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-zinc-200">
          What Happens To Driver{" "}
          <span className="font-mono text-emerald-300">{veh.vehicle_id}</span>{" "}
          <span className="text-zinc-400 font-normal">
            (at {veh.soc.toFixed(0)}% battery, needs {decision.energy_required_kwh.toFixed(0)} kWh)
          </span>
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {vehicles.slice(0, 6).map((v) => {
            const active = v.vehicle_id === veh.vehicle_id;
            const d = decisions.find((x) => x.vehicle_id === v.vehicle_id) ?? v.last_decision;
            const rerouted = d?.decision === "REROUTE";
            return (
              <button
                key={v.vehicle_id}
                onClick={() => onSelectVehicle(v.vehicle_id)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "border-emerald-400/80 bg-emerald-500/20 text-emerald-100"
                    : rerouted
                    ? "border-amber-500/50 bg-amber-500/15 text-amber-200"
                    : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {v.vehicle_id} ({v.soc.toFixed(0)}%)
              </button>
            );
          })}
        </div>
      </div>

      {/* Side-by-Side Clear Outcome Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* LEFT: Legacy App */}
        <div
          className={`rounded-2xl border p-5 ${
            decision.baseline_would_fail
              ? "border-rose-500/45 bg-gradient-to-br from-rose-950/30 to-zinc-950"
              : "border-zinc-800 bg-zinc-950"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              1. Normal Charging App
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                decision.baseline_would_fail
                  ? "bg-rose-500/20 text-rose-300"
                  : "bg-zinc-800 text-zinc-300"
              }`}
            >
              {decision.baseline_would_fail ? "DRIVER GETS STRANDED" : "OK"}
            </span>
          </div>

          <div className="mt-3 flex items-baseline justify-between gap-2">
            <p className="text-lg font-bold text-zinc-100">
              Sends driver to <span className="font-mono">{decision.baseline_connector_id}</span>
            </p>
            <span className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-xs text-emerald-300">
              App says: {decision.baseline_reported_status ?? "AVAILABLE"}
            </span>
          </div>

          <p className="mt-2.5 text-sm text-zinc-300">
            {decision.baseline_would_fail
              ? "Why it fails: The app trusts what the charger claims. Real EVs plugging in recently got 0 kW or stale silent telemetry."
              : "This station has fresh telemetry and healthy recent sessions, so the normal route works fine."}
          </p>
        </div>

        {/* RIGHT: ChargeProof */}
        <div
          className={`rounded-2xl border p-5 ${
            isReroute
              ? "border-emerald-500/60 bg-gradient-to-br from-emerald-950/35 to-zinc-950"
              : "border-sky-500/40 bg-gradient-to-br from-sky-950/20 to-zinc-950"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
              2. ChargeProof (Vehicle-Verified)
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                isReroute
                  ? "bg-emerald-500/25 text-emerald-200"
                  : "bg-sky-500/20 text-sky-200"
              }`}
            >
              {isReroute ? "AUTO-REROUTED SAFELY" : "VERIFIED SAFE"}
            </span>
          </div>

          <div className="mt-3 flex items-baseline justify-between gap-2">
            <p className="text-lg font-bold text-white">
              Routes driver to{" "}
              <span className="font-mono text-emerald-300">{decision.recommended_connector_id}</span>
            </p>
            <span className="font-mono text-xs text-emerald-200">
              Trust {decision.recommended_readiness_score?.toFixed(0) ?? "—"}/100
            </span>
          </div>

          <p className="mt-2.5 text-sm text-zinc-200">
            {isReroute
              ? `Diverted before arrival (+${decision.detour_min.toFixed(1)} min drive). Verified ${decision.energy_deliverable_kwh.toFixed(0)} kWh deliverable in window (~${Math.min(99, decision.estimated_charge_min).toFixed(0)} min charge).`
              : `Confirmed working by real EV charging curves (~${Math.min(99, decision.estimated_charge_min).toFixed(0)} min to reach ${veh.target_soc.toFixed(0)}%).`}
          </p>
        </div>
      </div>
    </section>
  );
}
