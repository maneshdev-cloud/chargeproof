"use client";

import React from "react";
import { ArrowRight, Compass } from "lucide-react";

interface Props {
  title?: string;
  subtitle?: string;
  onAction?: () => void;
  actionLabel?: string;
}

export function RouteRequiredEmptyState({
  title = "Plan a route to show more",
  subtitle,
  onAction,
  actionLabel = "Plan Route",
}: Props) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-white/12 bg-[#0b111e] p-6 text-center shadow-2xl">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/12 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.15)]">
        <Compass className="h-5 w-5" strokeWidth={1.9} />
      </div>

      <h3 className="text-sm font-bold tracking-tight text-white">{title}</h3>
      {subtitle && (
        <p className="mt-1 max-w-sm text-xs text-zinc-400">{subtitle}</p>
      )}

      {onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-300/70 bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-2 text-xs font-bold text-zinc-950 shadow-[0_8px_22px_rgba(16,185,129,0.25),inset_0_1px_0_rgba(255,255,255,0.35)] transition hover:from-emerald-400 hover:to-teal-300"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.4} />
        </button>
      )}
    </div>
  );
}
