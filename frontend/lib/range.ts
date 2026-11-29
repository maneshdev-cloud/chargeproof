export interface ArrivalEstimate {
  arrivalSocPct: number;
  status: "within_range" | "low_buffer" | "out_of_range";
  statusTitle: string;
  label: string;
  reachMinutes: number;
  reachLabel: string;
  badgeClass: string;
}

function formatReachMin(minutes: number): string {
  const m = Math.max(1, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${m} min`;
}

/**
 * Estimate remaining battery SoC and driving time upon reaching a charger along the route,
 * matching backend range math (`effective_range_km` is full 100% range).
 */
export function estimateStationArrival(
  startSoc: number,
  effectiveRangeKm: number,
  kmAlongRoute: number,
  avgSpeedKph: number = 64
): ArrivalEstimate {
  const safeRange = Math.max(100, effectiveRangeKm || 300);
  const rawSoc = startSoc - (Math.max(0, kmAlongRoute) / safeRange) * 100;
  const arrivalSocPct = Math.round(Math.max(-99, Math.min(100, rawSoc)));
  const reachMinutes = Math.max(
    1,
    Math.round((Math.max(0, kmAlongRoute) / Math.max(25, avgSpeedKph)) * 60)
  );
  const reachLabel = formatReachMin(reachMinutes);

  if (arrivalSocPct >= 15) {
    return {
      arrivalSocPct,
      status: "within_range",
      statusTitle: "Within Range",
      label: `Within Range (${arrivalSocPct}% arrival)`,
      reachMinutes,
      reachLabel,
      badgeClass: "border-emerald-400/50 bg-emerald-500/12 text-emerald-200",
    };
  }
  if (arrivalSocPct > 5) {
    return {
      arrivalSocPct,
      status: "low_buffer",
      statusTitle: "Low Buffer",
      label: `Low Buffer (${arrivalSocPct}% arrival)`,
      reachMinutes,
      reachLabel,
      badgeClass: "border-amber-400/50 bg-amber-500/12 text-amber-200",
    };
  }
  if (arrivalSocPct > 0) {
    return {
      arrivalSocPct,
      status: "out_of_range",
      statusTitle: "Critical SoC",
      label: `Critical (${arrivalSocPct}% arrival)`,
      reachMinutes,
      reachLabel,
      badgeClass: "border-rose-400/50 bg-rose-500/12 text-rose-200",
    };
  }
  return {
    arrivalSocPct: 0,
    status: "out_of_range",
    statusTitle: "Out of Range",
    label: "Out of Range — Charge Earlier",
    reachMinutes,
    reachLabel,
    badgeClass: "border-rose-400/50 bg-rose-500/12 text-rose-200",
  };
}

export function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371.0;
  const p1 = (a[0] * Math.PI) / 180;
  const p2 = (b[0] * Math.PI) / 180;
  const dp = ((b[0] - a[0]) * Math.PI) / 180;
  const dl = ((b[1] - a[1]) * Math.PI) / 180;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function buildPolylineMetrics(pts: [number, number][]) {
  const cum: number[] = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += haversineKm(pts[i - 1], pts[i]);
    cum.push(total);
  }
  return { cum, totalKm: Math.max(1, total) };
}

export function computeBearingDeg(a: [number, number], b: [number, number]): number {
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function interpolateAlongPolylineWithBearing(
  pts: [number, number][],
  cum: number[],
  targetKm: number
): { position: [number, number]; headingDeg: number } {
  if (pts.length === 0) return { position: [19.0, 73.8], headingDeg: 0 };
  if (pts.length === 1) return { position: pts[0], headingDeg: 0 };
  if (targetKm <= 0) {
    return { position: pts[0], headingDeg: computeBearingDeg(pts[0], pts[1]) };
  }
  const maxKm = cum[cum.length - 1];
  if (targetKm >= maxKm) {
    const n = pts.length;
    return { position: pts[n - 1], headingDeg: computeBearingDeg(pts[n - 2], pts[n - 1]) };
  }

  for (let i = 1; i < cum.length; i++) {
    if (cum[i] >= targetKm) {
      const segLen = Math.max(1e-6, cum[i] - cum[i - 1]);
      const t = (targetKm - cum[i - 1]) / segLen;
      return {
        position: [
          pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
          pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t,
        ],
        headingDeg: computeBearingDeg(pts[i - 1], pts[i]),
      };
    }
  }
  const n = pts.length;
  return { position: pts[n - 1], headingDeg: computeBearingDeg(pts[n - 2], pts[n - 1]) };
}
