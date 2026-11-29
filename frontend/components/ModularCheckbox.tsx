"use client";

import React from "react";
import { Check } from "lucide-react";

interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  accent?: "emerald" | "amber" | "cyan";
  disabled?: boolean;
  className?: string;
}

const ACCENT_MAP = {
  emerald: {
    boxOn: "border-emerald-300/80 bg-emerald-500 text-zinc-950 shadow-[0_0_10px_rgba(16,185,129,0.35)]",
    rowOn: "border-emerald-400/40 bg-emerald-500/10",
  },
  amber: {
    boxOn: "border-amber-300/80 bg-amber-400 text-zinc-950 shadow-[0_0_10px_rgba(251,191,36,0.3)]",
    rowOn: "border-amber-400/40 bg-amber-500/10",
  },
  cyan: {
    boxOn: "border-cyan-300/80 bg-cyan-400 text-zinc-950 shadow-[0_0_10px_rgba(34,211,238,0.3)]",
    rowOn: "border-cyan-400/40 bg-cyan-500/10",
  },
};

export function ModularCheckbox({
  checked,
  onChange,
  label,
  description,
  accent = "emerald",
  disabled = false,
  className = "",
}: Props) {
  const palette = ACCENT_MAP[accent];

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`group flex w-full items-center justify-between gap-2.5 rounded-xl border px-2.5 py-2 text-left transition ${
        checked
          ? palette.rowOn
          : "border-white/12 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]"
      } disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
    >
      <div className="min-w-0">
        <span className="block text-xs font-medium text-zinc-100">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[10px] text-zinc-400">{description}</span>
        )}
      </div>

      <span
        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition ${
          checked
            ? palette.boxOn
            : "border-white/25 bg-[#070b14] text-transparent group-hover:border-white/45"
        }`}
      >
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
    </button>
  );
}
