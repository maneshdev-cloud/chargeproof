export interface ArrivalEstimate {
  arrivalSocPct: number;
  status: "within_range" | "low_buffer" | "out_of_range";
  label: string;
  badgeClass: string;
}

/**
 * Estimate remaining battery SoC upon reaching a charger along the route,
 * matching backend range math (`effective_range_km` is full 100% range).
 */
export function estimateStationArrival(
  startSoc: number,
  effectiveRangeKm: number,
  kmAlongRoute: number
): ArrivalEstimate {
  const safeRange = Math.max(100, effectiveRangeKm || 300);
  const rawSoc = startSoc - (Math.max(0, kmAlongRoute) / safeRange) * 100;
  const arrivalSocPct = Math.round(Math.max(-99, Math.min(100, rawSoc)));

  if (arrivalSocPct >= 15) {
    return {
      arrivalSocPct,
      status: "within_range",
      label: `Within Range (${arrivalSocPct}% arrival)`,
      badgeClass: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
    };
  }
  if (arrivalSocPct > 5) {
    return {
      arrivalSocPct,
      status: "low_buffer",
      label: `Low Buffer (${arrivalSocPct}% arrival)`,
      badgeClass: "border-amber-500/40 bg-amber-500/10 text-amber-200",
    };
  }
  if (arrivalSocPct > 0) {
    return {
      arrivalSocPct,
      status: "out_of_range",
      label: `Critical (${arrivalSocPct}% arrival)`,
      badgeClass: "border-rose-500/40 bg-rose-500/10 text-rose-200",
    };
  }
  return {
    arrivalSocPct: 0,
    status: "out_of_range",
    label: "Out of Range — Charge Earlier",
    badgeClass: "border-rose-500/40 bg-rose-500/10 text-rose-200",
  };
}
