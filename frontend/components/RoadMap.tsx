"use client";

import L from "leaflet";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { attachChargeProofTiles } from "@/lib/leafletTiles";
import {
  CorridorInfo,
  DiscoverableCharger,
  TripPlan,
  TruthState,
} from "@/lib/types";

interface Props {
  hasPlannedRoute: boolean;
  corridor: CorridorInfo;
  tripPlan: TripPlan;
  routeGeometry: [number, number][];
  routeSource?: string;
  discoverableChargers: DiscoverableCharger[];
  selectedStopIds: string[];
  gmapsApiEnabled?: boolean;
  selectedStationId: string | null;
  originAccuracyM?: number | null;
  pickingOnMap?: "origin" | "dest" | null;
  onCancelPick?: () => void;
  onMapPick?: (target: "origin" | "dest", lat: number, lon: number) => void;
  onSelectStation: (sid: string) => void;
  onSaveGmapsKey?: (apiKey: string) => Promise<void>;
}

const STATE_HEX: Record<TruthState, string> = {
  VERIFIED_AVAILABLE: "#10b981",
  OCCUPIED: "#0284c7",
  POWER_LIMITED: "#ea580c",
  UNVERIFIED: "#d97706",
  AT_RISK: "#e11d48",
  UNAVAILABLE: "#64748b",
};

function fitMapToPath(map: L.Map, coords: [number, number][]) {
  if (coords.length < 2) return;
  map.invalidateSize();
  map.fitBounds(L.latLngBounds(coords), { padding: [56, 56], maxZoom: 13 });
}

export default function RoadMap({
  hasPlannedRoute,
  corridor,
  tripPlan,
  routeGeometry,
  routeSource = "osrm",
  discoverableChargers,
  selectedStopIds,
  gmapsApiEnabled = false,
  selectedStationId,
  originAccuracyM = null,
  pickingOnMap = null,
  onCancelPick,
  onMapPick,
  onSelectStation,
  onSaveGmapsKey,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const lastBoundsKeyRef = useRef<string | null>(null);
  const lastPathCoordsRef = useRef<[number, number][]>([]);
  const [mapZoom, setMapZoom] = useState<number>(5);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Discovery Filter States
  const [networkFilter, setNetworkFilter] = useState("ALL");
  const [connectorFilter, setConnectorFilter] = useState("ALL");
  const [minKwFilter, setMinKwFilter] = useState(0);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [maxDetourKm, setMaxDetourKm] = useState(999);
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [savingKey, setSavingKey] = useState(false);

  const networkOptions = useMemo(
    () => Array.from(new Set(discoverableChargers.map((c) => c.operator))).sort(),
    [discoverableChargers]
  );

  const filteredChargers = useMemo(() => {
    return discoverableChargers.filter((c) => {
      if (networkFilter !== "ALL" && c.operator !== networkFilter) return false;
      if (connectorFilter !== "ALL" && !c.connector_types.includes(connectorFilter)) return false;
      if (minKwFilter > 0 && c.effective_kw < minKwFilter) return false;
      if (verifiedOnly && !c.verified_available) return false;
      if (maxDetourKm < 999 && c.detour_km > maxDetourKm) return false;
      return true;
    });
  }, [discoverableChargers, networkFilter, connectorFilter, minKwFilter, verifiedOnly, maxDetourKm]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      zoomControl: true,
      attributionControl: false,
      preferCanvas: true,
    }).setView([20.5937, 78.9629], 5);

    attachChargeProofTiles(map);
    const handleZoom = () => setMapZoom(map.getZoom());
    map.on("zoomend", handleZoom);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    const t = setTimeout(() => map.invalidateSize(), 150);

    return () => {
      clearTimeout(t);
      ro.disconnect();
      map.off("zoomend", handleZoom);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      lastBoundsKeyRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (!hasPlannedRoute) {
      lastPathCoordsRef.current = [];
      if (lastBoundsKeyRef.current !== "EMPTY_INDIA") {
        map.invalidateSize();
        map.setView([20.5937, 78.9629], 5);
        lastBoundsKeyRef.current = "EMPTY_INDIA";
      }
      return;
    }

    const pathCoords: [number, number][] =
      routeGeometry && routeGeometry.length >= 2
        ? routeGeometry
        : [
            [corridor.origin_lat, corridor.origin_lon],
            [corridor.dest_lat, corridor.dest_lon],
          ];
    lastPathCoordsRef.current = pathCoords;

    // High-contrast road polyline on Voyager map
    L.polyline(pathCoords, {
      color: "#ffffff",
      weight: 8,
      opacity: 0.9,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(group);

    L.polyline(pathCoords, {
      color: "#059669",
      weight: 4.5,
      opacity: 0.95,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(group);

    // Origin A & Destination B pins anchored strictly center-aligned on coordinates
    if (originAccuracyM && originAccuracyM > 300) {
      L.circle([corridor.origin_lat, corridor.origin_lon], {
        radius: originAccuracyM,
        color: "#38bdf8",
        weight: 1.5,
        dashArray: "4 4",
        fillColor: "#0284c7",
        fillOpacity: 0.08,
      }).addTo(group);
    }

    const endpointIcon = (label: string, title: string, bg: string) =>
      L.divIcon({
        className: "",
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `<div style="position:relative;width:24px;height:24px;">
          <span style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;background:${bg};color:#fff;font-weight:700;font-size:11px;border:2px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,0.45);">${label}</span>
          <span style="position:absolute;left:30px;top:50%;transform:translateY(-50%);background:rgba(15,23,42,0.85);color:#f8fafc;padding:2px 7px;border-radius:6px;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 2px 6px rgba(15,23,42,0.3);">${title.split(",")[0]}</span>
        </div>`,
      });

    L.marker([corridor.origin_lat, corridor.origin_lon], {
      icon: endpointIcon("A", corridor.origin, "#0284c7"),
      zIndexOffset: 400,
    }).addTo(group);

    L.marker([corridor.dest_lat, corridor.dest_lon], {
      icon: endpointIcon("B", corridor.destination, "#059669"),
      zIndexOffset: 400,
    }).addTo(group);

    const boundsKey = `${corridor.corridor_id}:${corridor.origin_lat.toFixed(4)}:${corridor.origin_lon.toFixed(4)}:${corridor.dest_lat.toFixed(4)}:${corridor.dest_lon.toFixed(4)}:${selectedStopIds.join(",")}`;
    const didFit = lastBoundsKeyRef.current !== boundsKey && pathCoords.length >= 2;
    if (didFit) {
      fitMapToPath(map, pathCoords);
      lastBoundsKeyRef.current = boundsKey;
    }

    // Zoom-aware label decluttering: selected/added stops always stay labeled;
    // zoomed-out views or dense clusters show crisp dots with hover tooltips.
    const selectedSet = new Set(selectedStopIds);
    const activeZoom = didFit ? map.getZoom() : mapZoom;
    const occupiedBoxes: { x: number; y: number }[] = [];

    filteredChargers.forEach((ch) => {
      if (selectedStationId === ch.station_id || selectedSet.has(ch.station_id)) {
        occupiedBoxes.push(map.latLngToContainerPoint([ch.lat, ch.lon]));
      }
    });

    filteredChargers.forEach((ch, idx) => {
      const color = STATE_HEX[ch.truth_state];
      const isAdded = selectedSet.has(ch.station_id);
      const isSelected = selectedStationId === ch.station_id;
      const dotSize = isSelected || isAdded ? 16 : 12;
      const spotName = ch.station_name.split(" ").slice(0, 2).join(" ");
      const alignRight = idx % 2 === 0;

      let showLabel = isSelected || isAdded;
      if (!showLabel && activeZoom >= 9) {
        const pt = map.latLngToContainerPoint([ch.lat, ch.lon]);
        const collides = occupiedBoxes.some(
          (box) => Math.abs(pt.x - box.x) < 118 && Math.abs(pt.y - box.y) < 26
        );
        if (!collides) {
          showLabel = true;
          occupiedBoxes.push(pt);
        }
      }

      const labelBg = isAdded
        ? "rgba(2, 132, 199, 0.85)"
        : isSelected
        ? "rgba(15, 23, 42, 0.86)"
        : "rgba(15, 23, 42, 0.68)";
      const labelText = isAdded || isSelected ? "#f8fafc" : "rgba(226, 232, 240, 0.86)";
      const labelBorder = isAdded
        ? "rgba(56, 189, 248, 0.7)"
        : isSelected
        ? "rgba(16, 185, 129, 0.7)"
        : "rgba(148, 163, 184, 0.32)";

      const labelHtml = showLabel
        ? `<div style="position:absolute;top:50%;${alignRight ? `left:${dotSize + 5}px;` : `right:${dotSize + 5}px;`}transform:translateY(-50%);background:${labelBg};color:${labelText};padding:2px 6px;border-radius:5px;font-size:10px;font-weight:500;white-space:nowrap;border:1px solid ${labelBorder};backdrop-filter:blur(2px);">
            Stop - ${spotName}
          </div>`
        : "";

      const icon = L.divIcon({
        className: "",
        iconSize: [dotSize, dotSize],
        iconAnchor: [dotSize / 2, dotSize / 2],
        html: `<div style="position:relative;width:${dotSize}px;height:${dotSize}px;cursor:pointer;">
          <div style="width:${dotSize}px;height:${dotSize}px;border-radius:9999px;background:${isAdded ? "#0284c7" : "#ffffff"};border:3px solid ${isAdded ? "#38bdf8" : color};box-shadow:0 1px 5px rgba(15,23,42,0.5);"></div>
          ${labelHtml}
        </div>`,
      });

      const marker = L.marker([ch.lat, ch.lon], {
        icon,
        zIndexOffset: isSelected ? 500 : isAdded ? 350 : 120,
      }).addTo(group);
      if (!showLabel) {
        marker.bindTooltip(`Stop - ${spotName}`, { direction: "top", offset: [0, -8] });
      }
      marker.on("click", () => onSelectStation(ch.station_id));
    });
  }, [
    hasPlannedRoute,
    corridor,
    routeGeometry,
    filteredChargers,
    selectedStopIds,
    selectedStationId,
    originAccuracyM,
    mapZoom,
    onSelectStation,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickingOnMap || !onMapPick) return;
    const handleClick = (e: L.LeafletMouseEvent) => {
      onMapPick(pickingOnMap, Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
    };
    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [pickingOnMap, onMapPick]);

  const handleFitRoute = () => {
    const map = mapRef.current;
    if (!map) return;
    fitMapToPath(map, lastPathCoordsRef.current);
  };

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
    <div className="flex h-full flex-col rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-white">Charge Zone</h2>
            {hasPlannedRoute && (
              <>
                <span className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-emerald-300">
                  {corridor.distance_km} km
                </span>
                <span className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                  {routeSource === "google_routes" ? "Google Routes + Places SAR" : "OSRM Highway Route"}
                </span>
              </>
            )}
          </div>
          <p className="text-xs text-zinc-400">
            {hasPlannedRoute
              ? `${corridor.origin} → ${corridor.destination} • Discovered chargers along route`
              : "Enter your route details above to explore along-route EV chargers"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
          {onSaveGmapsKey && (
            <button
              type="button"
              onClick={() => setShowKeyBox((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                gmapsApiEnabled
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                  : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
              }`}
            >
              {gmapsApiEnabled ? "Google API Active" : "Add Google Maps Key"}
            </button>
          )}
          {hasPlannedRoute && tripPlan.google_maps_url && (
            <a
              href={tripPlan.google_maps_url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-sky-400/50 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/25"
            >
              Google Maps ↗
            </a>
          )}
        </div>
      </div>

      {showKeyBox && (
        <form
          onSubmit={handleSaveKey}
          className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/80 p-2.5 text-xs"
        >
          <input
            type="password"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="Paste Google Maps API key (Routes API + Places New)"
            className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            disabled={savingKey}
            className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400"
          >
            {savingKey ? "Connecting…" : "Enable Google SAR"}
          </button>
        </form>
      )}

      {/* Working Discovery Filter Strip (active when route planned) */}
      {hasPlannedRoute && (
        <div className="mb-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs">
          <div className="flex items-center justify-between md:hidden">
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-200"
            >
              <span>Filters</span>
              <span className="text-[10px] text-zinc-400">{filtersOpen ? "▲" : "▼"}</span>
            </button>
            <span className="text-xs font-medium tabular-nums text-emerald-300">
              {filteredChargers.length}/{discoverableChargers.length} shown
            </span>
          </div>

          <div
            className={`${
              filtersOpen ? "mt-2 flex" : "hidden md:flex"
            } flex-wrap items-center gap-2`}
          >
            <select
              value={networkFilter}
              onChange={(e) => setNetworkFilter(e.target.value)}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-200 outline-none"
            >
              <option value="ALL">All Networks</option>
              {networkOptions.map((net) => (
                <option key={net} value={net}>
                  {net}
                </option>
              ))}
            </select>

            <select
              value={connectorFilter}
              onChange={(e) => setConnectorFilter(e.target.value)}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-200 outline-none"
            >
              <option value="ALL">All Plugs</option>
              <option value="CCS2">CCS2 Fast</option>
              <option value="Type-2">Type-2 AC</option>
            </select>

            <select
              value={minKwFilter}
              onChange={(e) => setMinKwFilter(Number(e.target.value))}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-200 outline-none"
            >
              <option value={0}>Any Speed</option>
              <option value={30}>30+ kW</option>
              <option value={60}>60+ kW</option>
              <option value={100}>100+ kW</option>
            </select>

            <select
              value={maxDetourKm}
              onChange={(e) => setMaxDetourKm(Number(e.target.value))}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-200 outline-none"
            >
              <option value={999}>Any Detour</option>
              <option value={2}>≤ 2 km detour</option>
              <option value={5}>≤ 5 km detour</option>
              <option value={12}>≤ 12 km detour</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-200">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="accent-emerald-400"
              />
              <span>Verified Only</span>
            </label>

            <span className="ml-auto hidden text-xs font-medium tabular-nums text-emerald-300 md:inline">
              {filteredChargers.length}/{discoverableChargers.length} shown
            </span>
          </div>
        </div>
      )}

      {/* Map Viewport */}
      <div
        className={`relative min-h-[420px] lg:min-h-[490px] flex-1 overflow-hidden rounded-xl border ${
          pickingOnMap ? "border-sky-400" : "border-zinc-800"
        }`}
      >
        <div
          ref={containerRef}
          className={`h-[420px] lg:h-[490px] w-full ${pickingOnMap ? "!cursor-crosshair" : ""}`}
        />
        {hasPlannedRoute && !pickingOnMap && (
          <button
            type="button"
            onClick={handleFitRoute}
            title="Reset zoom to fit the full planned route"
            className="absolute right-3 top-3 z-[450] flex items-center gap-1.5 rounded-lg border border-zinc-700/90 bg-zinc-950/90 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-100 shadow-lg backdrop-blur transition hover:border-emerald-400/70 hover:text-emerald-200"
          >
            <span>⛶</span>
            <span>Fit Route</span>
          </button>
        )}
        {pickingOnMap && (
          <div className="absolute inset-x-4 top-3 z-[500] flex justify-center">
            <div className="flex items-center gap-3 rounded-xl border border-sky-400/70 bg-zinc-950/95 px-4 py-2 text-xs font-medium text-sky-100 shadow-2xl backdrop-blur">
              <span>
                Click anywhere on the map to set exact{" "}
                <strong>{pickingOnMap === "origin" ? "Start (A)" : "Destination (B)"}</strong> pin
              </span>
              {onCancelPick && (
                <button
                  type="button"
                  onClick={onCancelPick}
                  className="rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300 hover:text-white"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        )}
        {!hasPlannedRoute && !pickingOnMap && (
          <div className="pointer-events-none absolute inset-x-4 bottom-4 z-[450] flex justify-center">
            <div className="rounded-xl border border-zinc-700/90 bg-zinc-950/90 px-4 py-2 text-center text-xs text-zinc-200 shadow-xl backdrop-blur">
              Select your origin, destination, EV model, and battery % above — then click{" "}
              <strong className="text-emerald-300">Plan Route</strong>.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
