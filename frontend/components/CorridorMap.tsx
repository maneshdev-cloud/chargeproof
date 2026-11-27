"use client";

import React, { useState } from "react";
import {
  ConnectorReadiness,
  StationInfo,
  TruthState,
  VehicleDecision,
  VehicleState,
} from "@/lib/types";

interface Props {
  stations: StationInfo[];
  connectors: ConnectorReadiness[];
  vehicles: VehicleState[];
  decisions: VehicleDecision[];
  selectedVehicleId: string;
  selectedStationId: string | null;
  onSelectVehicle: (vid: string) => void;
  onSelectStation: (sid: string) => void;
}

const STATE_COLOR: Record<TruthState, string> = {
  VERIFIED_AVAILABLE: "#10b981",
  OCCUPIED: "#38bdf8",
  POWER_LIMITED: "#f97316",
  UNVERIFIED: "#f59e0b",
  AT_RISK: "#f43f5e",
  UNAVAILABLE: "#71717a",
};

const STATE_LABEL: Record<TruthState, string> = {
  VERIFIED_AVAILABLE: "Working",
  OCCUPIED: "In Use",
  POWER_LIMITED: "Slow",
  UNVERIFIED: "Unverified",
  AT_RISK: "Broken",
  UNAVAILABLE: "Offline",
};

// Widely spaced hub coordinates so labels and route lines never collide
const LAYOUT_COORDS: Record<string, { x: number; y: number; shortName: string }> = {
  "ST-08": { x: 250, y: 68, shortName: "Hebbal" },
  "ST-07": { x: 200, y: 175, shortName: "MG Road" },
  "ST-03": { x: 465, y: 122, shortName: "Indiranagar" },
  "ST-05": { x: 670, y: 158, shortName: "Whitefield" },
  "ST-02": { x: 325, y: 235, shortName: "Koramangala" },
  "ST-06": { x: 595, y: 315, shortName: "Bellandur" },
  "ST-01": { x: 315, y: 392, shortName: "Silk Board" },
  "ST-04": { x: 515, y: 422, shortName: "Electronic City" },
};

function stationSummaryState(stationId: string, connectors: ConnectorReadiness[]): TruthState {
  const list = connectors.filter((c) => c.station_id === stationId);
  if (list.some((c) => c.truth_state === "AT_RISK") && !list.some((c) => c.truth_state === "VERIFIED_AVAILABLE")) {
    return "AT_RISK";
  }
  if (list.some((c) => c.truth_state === "VERIFIED_AVAILABLE")) return "VERIFIED_AVAILABLE";
  if (list.some((c) => c.truth_state === "POWER_LIMITED")) return "POWER_LIMITED";
  if (list.some((c) => c.truth_state === "OCCUPIED")) return "OCCUPIED";
  if (list.some((c) => c.truth_state === "UNVERIFIED")) return "UNVERIFIED";
  if (list.some((c) => c.truth_state === "AT_RISK")) return "AT_RISK";
  return "UNAVAILABLE";
}

export function CorridorMap({
  stations,
  connectors,
  vehicles,
  decisions,
  selectedVehicleId,
  selectedStationId,
  onSelectVehicle,
  onSelectStation,
}: Props) {
  const [showOtherVehicles, setShowOtherVehicles] = useState(false);
  const width = 760;
  const height = 470;

  const projectStation = (st: StationInfo) =>
    LAYOUT_COORDS[st.station_id] ?? { x: 380, y: 240, shortName: st.name.split(" ")[0] };

  const stationById = Object.fromEntries(stations.map((s) => [s.station_id, s]));
  const activeVeh = vehicles.find((v) => v.vehicle_id === selectedVehicleId) ?? vehicles[0];
  const activeDecision =
    decisions.find((d) => d.vehicle_id === activeVeh?.vehicle_id) ?? activeVeh?.last_decision;

  // Place selected EV cleanly to the left of its corridor so route arcs form a clean V-shape
  const getActiveEvPos = () => {
    if (!activeVeh) return null;
    if (activeVeh.vehicle_id === "EV-017") {
      return { x: 86, y: 315 };
    }
    const target = LAYOUT_COORDS[activeVeh.planned_station_id ?? "ST-01"] ?? { x: 325, y: 235 };
    return {
      x: Math.max(68, target.x - 120),
      y: Math.min(height - 54, target.y + 38),
    };
  };

  const evPos = getActiveEvPos();
  const basePos = activeDecision?.baseline_station_id
    ? LAYOUT_COORDS[activeDecision.baseline_station_id]
    : undefined;
  const recPos = activeDecision?.recommended_station_id
    ? LAYOUT_COORDS[activeDecision.recommended_station_id]
    : undefined;

  const roads: [string, string][] = [
    ["ST-08", "ST-07"],
    ["ST-07", "ST-02"],
    ["ST-02", "ST-01"],
    ["ST-01", "ST-04"],
    ["ST-07", "ST-03"],
    ["ST-03", "ST-05"],
    ["ST-05", "ST-06"],
    ["ST-06", "ST-01"],
    ["ST-02", "ST-03"],
  ];

  return (
    <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">Live EV Routing Map</h2>
          <p className="text-xs text-zinc-400">
            Showing <span className="font-mono text-emerald-300">{activeVeh?.vehicle_id}</span> route • Click any station to inspect
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {(
            [
              ["VERIFIED_AVAILABLE", "Working"],
              ["AT_RISK", "Broken"],
              ["POWER_LIMITED", "Slow"],
              ["UNVERIFIED", "Stale"],
            ] as [TruthState, string][]
          ).map(([st, label]) => (
            <span key={st} className="inline-flex items-center gap-1.5 text-zinc-300">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: STATE_COLOR[st] }}
              />
              {label}
            </span>
          ))}
          <button
            onClick={() => setShowOtherVehicles((v) => !v)}
            className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-300 hover:bg-zinc-800"
          >
            {showOtherVehicles ? "Focus Selected EV" : "Show Fleet Dots"}
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-800/90 bg-[#060a13]">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-[380px] w-full select-none">
          <defs>
            <pattern id="cleanGrid" width="44" height="44" patternUnits="userSpaceOnUse">
              <path d="M 44 0 L 0 0 0 44" fill="none" stroke="#11192a" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width={width} height={height} fill="url(#cleanGrid)" />

          {/* Road network */}
          <g stroke="#182235" strokeWidth="3" strokeLinecap="round">
            {roads.map(([a, b]) => {
              const pa = LAYOUT_COORDS[a];
              const pb = LAYOUT_COORDS[b];
              if (!pa || !pb) return null;
              return <line key={`${a}-${b}`} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} />;
            })}
          </g>

          {/* Broken Legacy Path (Red Dashed) */}
          {evPos && basePos && activeDecision?.baseline_would_fail && (
            <g>
              <line
                x1={evPos.x}
                y1={evPos.y}
                x2={basePos.x}
                y2={basePos.y}
                stroke="#f43f5e"
                strokeWidth="3"
                strokeDasharray="7 6"
              />
              <rect
                x={(evPos.x + basePos.x) / 2 - 58}
                y={(evPos.y + basePos.y) / 2 + 12}
                width="116"
                height="20"
                rx="6"
                fill="#250b13"
                stroke="#f43f5e"
                strokeOpacity="0.6"
              />
              <text
                x={(evPos.x + basePos.x) / 2}
                y={(evPos.y + basePos.y) / 2 + 25.5}
                textAnchor="middle"
                fill="#fda4af"
                fontSize="10.5"
                fontWeight="700"
              >
                ✕ Broken Charger
              </text>
            </g>
          )}

          {/* ChargeProof Safe Route (Solid Emerald) */}
          {evPos && recPos && (
            <g>
              <line
                x1={evPos.x}
                y1={evPos.y}
                x2={recPos.x}
                y2={recPos.y}
                stroke="#10b981"
                strokeWidth="4"
              />
              <rect
                x={(evPos.x + recPos.x) / 2 - 56}
                y={(evPos.y + recPos.y) / 2 - 30}
                width="112"
                height="20"
                rx="6"
                fill="#04261c"
                stroke="#10b981"
                strokeOpacity="0.7"
              />
              <text
                x={(evPos.x + recPos.x) / 2}
                y={(evPos.y + recPos.y) / 2 - 16.5}
                textAnchor="middle"
                fill="#6ee7b7"
                fontSize="10.5"
                fontWeight="700"
              >
                ✓ Safe Reroute
              </text>
            </g>
          )}

          {/* Charging Hubs */}
          {stations.map((st) => {
            const pos = projectStation(st);
            const isBaselineTrap =
              activeDecision?.baseline_would_fail &&
              activeDecision?.baseline_station_id === st.station_id;
            const isRecommended = activeDecision?.recommended_station_id === st.station_id;
            const state = isBaselineTrap
              ? "AT_RISK"
              : stationSummaryState(st.station_id, connectors);
            const color = STATE_COLOR[state];
            const isSelected = selectedStationId === st.station_id;

            return (
              <g
                key={st.station_id}
                className="cursor-pointer"
                onClick={() => onSelectStation(st.station_id)}
              >
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isSelected || isRecommended || isBaselineTrap ? 25 : 20}
                  fill={color}
                  fillOpacity={isBaselineTrap || isRecommended ? 0.22 : 0.12}
                  stroke={color}
                  strokeOpacity={isSelected || isRecommended || isBaselineTrap ? 0.95 : 0.45}
                  strokeWidth={isSelected || isRecommended || isBaselineTrap ? 2.2 : 1.2}
                />
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={12}
                  fill="#090e1a"
                  stroke={color}
                  strokeWidth="3"
                />
                <text
                  x={pos.x}
                  y={pos.y + 3.5}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="9.5"
                  fontWeight="700"
                >
                  {st.station_id.replace("ST-", "")}
                </text>
                <text
                  x={pos.x}
                  y={pos.y - 29}
                  textAnchor="middle"
                  fill={isBaselineTrap ? "#fda4af" : isRecommended ? "#6ee7b7" : "#e2e8f0"}
                  fontSize="12"
                  fontWeight="600"
                >
                  {pos.shortName}
                </text>
              </g>
            );
          })}

          {/* Optional subtle fleet dots (never blocking station labels) */}
          {showOtherVehicles &&
            vehicles
              .filter((v) => v.vehicle_id !== activeVeh?.vehicle_id)
              .map((veh, idx) => {
                const anchor = LAYOUT_COORDS[veh.planned_station_id ?? "ST-01"] ?? {
                  x: 325,
                  y: 235,
                };
                const angle = idx * 1.4 + 0.8;
                const x = Math.max(30, Math.min(width - 30, anchor.x + Math.cos(angle) * 44));
                const y = Math.max(30, Math.min(height - 30, anchor.y + Math.sin(angle) * 34));
                return (
                  <g
                    key={veh.vehicle_id}
                    className="cursor-pointer"
                    onClick={() => onSelectVehicle(veh.vehicle_id)}
                  >
                    <circle cx={x} cy={y} r="6" fill="#38bdf8" stroke="#090e1a" strokeWidth="2" />
                    <title>{`${veh.vehicle_id} (${veh.soc.toFixed(0)}%)`}</title>
                  </g>
                );
              })}

          {/* Selected Active EV Marker */}
          {activeVeh && evPos && (
            <g className="cursor-pointer">
              <rect
                x={evPos.x - 32}
                y={evPos.y - 16}
                width="64"
                height="32"
                rx="9"
                fill="#064e3b"
                stroke="#34d399"
                strokeWidth="2.5"
              />
              <text
                x={evPos.x}
                y={evPos.y - 1}
                textAnchor="middle"
                fill="#ffffff"
                fontSize="11"
                fontWeight="800"
              >
                {activeVeh.vehicle_id}
              </text>
              <text
                x={evPos.x}
                y={evPos.y + 11}
                textAnchor="middle"
                fill="#a7f3d0"
                fontSize="9.5"
                fontWeight="600"
              >
                {activeVeh.soc.toFixed(0)}% bat
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Selected Hub Status Footer */}
      {selectedStationId && stationById[selectedStationId] && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5 text-xs">
          <span className="font-medium text-zinc-100">
            {stationById[selectedStationId].name} ({selectedStationId})
          </span>
          <div className="flex flex-wrap gap-2">
            {connectors
              .filter((c) => c.station_id === selectedStationId)
              .map((c) => (
                <span
                  key={c.connector_id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700/70 bg-zinc-950 px-2.5 py-1 text-[11px] text-zinc-200"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: STATE_COLOR[c.truth_state] }}
                  />
                  <strong>{c.connector_id.split("-").pop()}</strong>
                  <span>{STATE_LABEL[c.truth_state]}</span>
                  <span className="text-zinc-400">({c.effective_kw.toFixed(0)} kW)</span>
                </span>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
