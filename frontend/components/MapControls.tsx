"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Compass,
  KeyRound,
  LocateFixed,
  Maximize,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Navigation,
  Plus,
  Sun,
  X,
} from "lucide-react";
import { MapTileTheme } from "@/lib/leafletTiles";

interface Props {
  hasPlannedRoute: boolean;
  etaMinutes?: number;
  navActive: boolean;
  followVehicle: boolean;
  isFullscreen: boolean;
  mapTheme: MapTileTheme;
  gmapsApiEnabled?: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetNorth: () => void;
  onLocateMe: () => void;
  onFitRoute: () => void;
  onToggleFollow: () => void;
  onToggleFullscreen: () => void;
  onToggleMapTheme: () => void;
  onSaveGmapsKey?: (apiKey: string) => Promise<void>;
}

function fmtCompactEta(min?: number): string {
  const m = Math.max(0, Math.round(min ?? 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

export function MapControls({
  hasPlannedRoute,
  etaMinutes,
  navActive,
  followVehicle,
  isFullscreen,
  mapTheme,
  gmapsApiEnabled = false,
  onZoomIn,
  onZoomOut,
  onResetNorth,
  onLocateMe,
  onFitRoute,
  onToggleFollow,
  onToggleFullscreen,
  onToggleMapTheme,
  onSaveGmapsKey,
}: Props) {
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [savingKey, setSavingKey] = useState(false);

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveGmapsKey) return;
    setSavingKey(true);
    try {
      await onSaveGmapsKey(keyInput.trim());
      setShowKeyBox(false);
    } finally {
      setSavingKey(false);
    }
  };

  return (
    <>
      {/* Top-Right Unified Telemetry, Key & Map Utility Cluster (Zero Overlap) */}
      <div className="absolute right-2 top-2.5 z-[460] flex max-w-[calc(100vw-16px)] flex-col items-end gap-1.5 sm:right-3 sm:top-3 sm:gap-2">
        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          {onSaveGmapsKey && !navActive && (
            <button
              type="button"
              onClick={() => setShowKeyBox((v) => !v)}
              title={gmapsApiEnabled ? "Google SAR Active" : "Routing API Key"}
              aria-label="Configure Routing API Key"
              className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-2 text-[11px] font-medium shadow-[0_10px_28px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md transition sm:h-9 sm:px-3 ${
                gmapsApiEnabled
                  ? "border-emerald-400/50 bg-emerald-950/85 text-emerald-200"
                  : "border-white/20 bg-[#080d18]/85 text-zinc-200 hover:border-white/35 hover:text-white"
              }`}
            >
              {gmapsApiEnabled ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" strokeWidth={2.2} />
              ) : (
                <KeyRound className="h-3.5 w-3.5 text-zinc-400" strokeWidth={2} />
              )}
              <span className="hidden sm:inline">
                {gmapsApiEnabled ? "Google SAR Active" : "Routing API Key"}
              </span>
            </button>
          )}

          {hasPlannedRoute && (
            <button
              type="button"
              onClick={onToggleFollow}
              title={navActive ? "Follow live vehicle position" : "Route ETA & Center View"}
              className={`flex h-8 items-center gap-1 rounded-xl border px-2 text-[11px] font-semibold shadow-[0_10px_28px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md transition sm:h-9 sm:gap-1.5 sm:px-3 sm:text-xs ${
                navActive && followVehicle
                  ? "border-emerald-300/70 bg-emerald-500 text-zinc-950"
                  : "border-emerald-400/40 bg-[#080d18]/85 text-emerald-200 hover:border-emerald-300/70"
              }`}
            >
              <Navigation className="h-3.5 w-3.5" strokeWidth={2.2} />
              <span className="tabular-nums">{fmtCompactEta(etaMinutes)}</span>
            </button>
          )}

          <div className="flex items-center overflow-hidden rounded-xl border border-white/20 bg-[#080d18]/85 shadow-[0_10px_28px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md">
            <button
              type="button"
              onClick={onToggleMapTheme}
              title={mapTheme === "dark" ? "Switch to Light Map" : "Switch to Dark Map"}
              aria-label="Toggle map dark mode"
              className="flex h-8 w-8 items-center justify-center border-r border-white/10 text-zinc-200 transition hover:bg-white/10 hover:text-amber-300 sm:h-9 sm:w-9"
            >
              {mapTheme === "dark" ? (
                <Sun className="h-3.5 w-3.5 text-amber-300 sm:h-4 sm:w-4" strokeWidth={2} />
              ) : (
                <Moon className="h-3.5 w-3.5 text-sky-300 sm:h-4 sm:w-4" strokeWidth={2} />
              )}
            </button>

            <button
              type="button"
              onClick={onLocateMe}
              title="Locate GPS / Center Origin"
              aria-label="Center on current GPS location"
              className="flex h-8 w-8 items-center justify-center border-r border-white/10 text-zinc-200 transition hover:bg-white/10 hover:text-cyan-300 sm:h-9 sm:w-9"
            >
              <LocateFixed className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2} />
            </button>

            <button
              type="button"
              onClick={onFitRoute}
              title="Fit Full Route"
              aria-label="Fit route"
              className="flex h-8 w-8 items-center justify-center border-r border-white/10 text-zinc-200 transition hover:bg-white/10 hover:text-emerald-300 sm:h-9 sm:w-9"
            >
              <Maximize2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2} />
            </button>

            <button
              type="button"
              onClick={onResetNorth}
              title="Reset Compass / Recenter"
              aria-label="Reset compass bearing"
              className="hidden h-8 w-8 items-center justify-center border-r border-white/10 text-zinc-200 transition hover:bg-white/10 hover:text-emerald-300 sm:flex sm:h-9 sm:w-9"
            >
              <Compass className="h-4 w-4" strokeWidth={2} />
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Viewport"}
              aria-label="Toggle fullscreen"
              className="flex h-8 w-8 items-center justify-center text-zinc-200 transition hover:bg-white/10 hover:text-white sm:h-9 sm:w-9"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2} />
              ) : (
                <Maximize className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2} />
              )}
            </button>
          </div>
        </div>

        {/* Inline Key Form Popover Docked Below Top-Right Row */}
        {showKeyBox && onSaveGmapsKey && (
          <form
            onSubmit={handleSaveKey}
            className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#0b1222]/95 p-1.5 text-xs shadow-2xl backdrop-blur-md"
          >
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Google Maps API key (optional)"
              className="w-44 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1 text-xs text-white outline-none focus:border-sky-400 sm:w-56"
            />
            <button
              type="submit"
              disabled={savingKey}
              className="rounded-lg border border-sky-300/60 bg-sky-500 px-2.5 py-1 text-xs font-semibold text-zinc-950"
            >
              {savingKey ? "…" : "Save"}
            </button>
            <button
              type="button"
              onClick={() => setShowKeyBox(false)}
              aria-label="Close key box"
              className="flex h-6 w-6 items-center justify-center rounded-md border border-white/10 text-zinc-400 hover:border-white/25 hover:text-white"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.2} />
            </button>
          </form>
        )}
      </div>

      {/* Bottom-Right + / − Zoom Pill */}
      <div className="absolute bottom-[68px] right-2 z-[458] flex flex-col overflow-hidden rounded-xl border border-white/20 bg-[#080d18]/85 shadow-[0_10px_28px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md md:bottom-3 md:right-3">
        <button
          type="button"
          onClick={onZoomIn}
          title="Zoom in"
          aria-label="Zoom in"
          className="flex h-8 w-8 items-center justify-center border-b border-white/10 text-zinc-100 transition hover:bg-white/10 hover:text-emerald-300 sm:h-9 sm:w-9"
        >
          <Plus className="h-4 w-4" strokeWidth={2.3} />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          title="Zoom out"
          aria-label="Zoom out"
          className="flex h-8 w-8 items-center justify-center text-zinc-100 transition hover:bg-white/10 hover:text-emerald-300 sm:h-9 sm:w-9"
        >
          <Minus className="h-4 w-4" strokeWidth={2.3} />
        </button>
      </div>
    </>
  );
}
