"use client";

import L from "leaflet";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BatteryCharging,
  Flag,
  Navigation,
  Plus,
  X,
  Zap,
} from "lucide-react";
import { MapControls } from "@/components/MapControls";
import { matchesSearchCategory, SearchCategory } from "@/components/SearchPanel";
import { attachChargeProofTiles, MapTileTheme } from "@/lib/leafletTiles";
import {
  CorridorInfo,
  DiscoverableCharger,
  TripPlan,
  TruthState,
} from "@/lib/types";

export interface LiveNavigationHudState {
  active: boolean;
  paused: boolean;
  arrived: boolean;
  chargingAt?: {
    charger: DiscoverableCharger;
    progressPct: number;
    kwhAdded: number;
    fareInr: number;
    targetSoc: number;
    remainingSec: number;
  } | null;
  vehiclePos: [number, number] | null;
  headingDeg: number;
  simSoc: number;
  distanceCoveredKm: number;
  remainingKm: number;
  etaMinutes: number;
  speedKph: number;
  multiplier: number;
  upcomingCharger: { charger: DiscoverableCharger; distKm: number } | null;
}

interface Props {
  hasPlannedRoute: boolean;
  corridor: CorridorInfo;
  tripPlan: TripPlan;
  routeGeometry: [number, number][];
  routeSource?: string;
  discoverableChargers: DiscoverableCharger[];
  selectedStopIds: string[];
  customWaypoints?: { label: string; lat?: number; lon?: number }[];
  gmapsApiEnabled?: boolean;
  selectedStationId: string | null;
  originAccuracyM?: number | null;
  pickingOnMap?: "origin" | "dest" | null;
  drawerOpen: boolean;
  searchQuery: string;
  searchCategory: SearchCategory | null;
  navState: LiveNavigationHudState;
  onCancelPick?: () => void;
  onMapPick?: (target: "origin" | "dest", lat: number, lon: number) => void;
  onSelectStation: (sid: string) => void;
  onToggleRouteStop: (sid: string) => void;
  onSaveGmapsKey?: (apiKey: string) => Promise<void>;
  onToggleNavPause: () => void;
  onStopNav: () => void;
  onRestartNav: () => void;
  onChangeNavMultiplier: (m: number) => void;
  onSimulateChargeAtUpcoming: () => void;
  onCompleteChargingNow?: () => void;
  onDismissUpcoming: () => void;
}

const STATE_HEX: Record<TruthState, string> = {
  VERIFIED_AVAILABLE: "#10b981",
  OCCUPIED: "#0284c7",
  POWER_LIMITED: "#ea580c",
  UNVERIFIED: "#d97706",
  AT_RISK: "#e11d48",
  UNAVAILABLE: "#64748b",
};

function fitMapToPath(map: L.Map, coords: [number, number][], drawerOpen = true) {
  if (coords.length < 2) return;
  map.invalidateSize();
  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
  map.fitBounds(L.latLngBounds(coords), {
    paddingTopLeft: isMobile ? [20, 56] : [drawerOpen ? 610 : 248, 68],
    paddingBottomRight: isMobile ? [20, drawerOpen ? 290 : 120] : [72, 128],
    maxZoom: 13,
  });
}

export default function RoadMap({
  hasPlannedRoute,
  corridor,
  tripPlan,
  routeGeometry,
  discoverableChargers,
  selectedStopIds,
  customWaypoints = [],
  gmapsApiEnabled = false,
  selectedStationId,
  originAccuracyM = null,
  pickingOnMap = null,
  drawerOpen,
  searchQuery,
  searchCategory,
  navState,
  onCancelPick,
  onMapPick,
  onSelectStation,
  onToggleRouteStop,
  onSaveGmapsKey,
  onToggleNavPause,
  onStopNav,
  onRestartNav,
  onChangeNavMultiplier,
  onSimulateChargeAtUpcoming,
  onCompleteChargingNow,
  onDismissUpcoming,
}: Props) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const vehicleMarkerRef = useRef<L.Marker | null>(null);
  const lastBoundsKeyRef = useRef<string | null>(null);
  const lastSearchKeyRef = useRef<string>("");
  const lastPathCoordsRef = useRef<[number, number][]>([]);

  const [mapZoom, setMapZoom] = useState<number>(5);
  const [followVehicle, setFollowVehicle] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mapTheme, setMapTheme] = useState<MapTileTheme>("light");

  const searchActive = Boolean(searchCategory || searchQuery.trim().length > 0);

  const filteredChargers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return discoverableChargers.filter((c) => {
      if (!matchesSearchCategory(c, searchCategory)) return false;
      if (!q) return true;
      const blob = `${c.station_name} ${c.operator} ${(c.amenities ?? []).join(" ")} ${c.connector_types.join(" ")}`.toLowerCase();
      return blob.includes(q);
    });
  }, [discoverableChargers, searchQuery, searchCategory]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      zoomControl: false,
      attributionControl: false,
      preferCanvas: true,
    }).setView([20.5937, 78.9629], 5);

    tileLayerRef.current = attachChargeProofTiles(map, "light");
    const handleZoom = () => setMapZoom(map.getZoom());
    map.on("zoomend", handleZoom);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    const t = setTimeout(() => map.invalidateSize(), 180);

    return () => {
      clearTimeout(t);
      ro.disconnect();
      map.off("zoomend", handleZoom);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
      vehicleMarkerRef.current = null;
      lastBoundsKeyRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    tileLayerRef.current = attachChargeProofTiles(map, mapTheme);
  }, [mapTheme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const t1 = setTimeout(() => map.invalidateSize({ animate: true }), 120);
    const t2 = setTimeout(() => map.invalidateSize({ animate: true }), 330);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [drawerOpen]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (!hasPlannedRoute && !searchActive) {
      lastPathCoordsRef.current = [];
      if (lastBoundsKeyRef.current !== "EMPTY_INDIA") {
        map.invalidateSize();
        map.setView([20.5937, 78.9629], 5);
        lastBoundsKeyRef.current = "EMPTY_INDIA";
      }
      return;
    }

    const pathCoords: [number, number][] =
      hasPlannedRoute && routeGeometry && routeGeometry.length >= 2
        ? routeGeometry
        : hasPlannedRoute
        ? [
            [corridor.origin_lat, corridor.origin_lon],
            [corridor.dest_lat, corridor.dest_lon],
          ]
        : [];
    lastPathCoordsRef.current = pathCoords;

    if (hasPlannedRoute && pathCoords.length >= 2) {
      L.polyline(pathCoords, {
        color: "#052e2b",
        weight: 9,
        opacity: 0.85,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(group);

      L.polyline(pathCoords, {
        color: "#10b981",
        weight: 5.5,
        opacity: 0.96,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(group);

      // Render intermediate custom waypoints S1, S2 on route
      customWaypoints.forEach((wp, idx) => {
        if (wp.lat === undefined || wp.lon === undefined) return;
        const wpIcon = L.divIcon({
          className: "",
          iconSize: [22, 22],
          iconAnchor: [11, 11],
          html: `<div style="position:relative;width:22px;height:22px;">
            <span style="display:flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:6px;background:#f59e0b;color:#090e1a;font-weight:800;font-size:10px;border:2px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.5);">S${idx + 1}</span>
            <span style="position:absolute;left:28px;top:50%;transform:translateY(-50%);background:rgba(12,19,34,0.9);color:#fde68a;padding:2px 7px;border-radius:6px;font-size:10px;font-weight:600;white-space:nowrap;border:1px solid rgba(251,191,36,0.45);">${wp.label.split(",")[0]}</span>
          </div>`,
        });
        L.marker([wp.lat, wp.lon], { icon: wpIcon, zIndexOffset: 390 }).addTo(group);
      });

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
            <span style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;background:${bg};color:#fff;font-weight:700;font-size:11px;border:2px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.55);">${label}</span>
            <span style="position:absolute;left:30px;top:50%;transform:translateY(-50%);background:rgba(12,19,34,0.9);color:#f8fafc;padding:2px 7px;border-radius:6px;font-size:11px;font-weight:600;white-space:nowrap;border:1px solid rgba(255,255,255,0.16);box-shadow:0 2px 8px rgba(15,23,42,0.4);">${title.split(",")[0]}</span>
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

      const boundsKey = `${corridor.corridor_id}:${corridor.origin_lat.toFixed(4)}:${corridor.origin_lon.toFixed(4)}:${corridor.dest_lat.toFixed(4)}:${corridor.dest_lon.toFixed(4)}:${selectedStopIds.join(",")}:${pathCoords.length}`;
      if (lastBoundsKeyRef.current !== boundsKey) {
        fitMapToPath(map, pathCoords, drawerOpen);
        lastBoundsKeyRef.current = boundsKey;
      }
    }

    const sKey = `${searchCategory ?? ""}|${searchQuery.trim().toLowerCase()}`;
    if (searchActive && sKey !== lastSearchKeyRef.current && filteredChargers.length > 0) {
      lastSearchKeyRef.current = sKey;
      const pts: [number, number][] = filteredChargers.map((c) => [c.lat, c.lon]);
      map.invalidateSize();
      if (pts.length === 1) {
        map.setView(pts[0], 11, { animate: true });
      } else {
        const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
        map.fitBounds(L.latLngBounds(pts), {
          paddingTopLeft: isMobile ? [20, 56] : [drawerOpen ? 610 : 248, 68],
          paddingBottomRight: isMobile ? [20, drawerOpen ? 290 : 120] : [72, 128],
          maxZoom: 12,
        });
      }
    } else if (!searchActive) {
      lastSearchKeyRef.current = "";
    }

    const selectedSet = new Set(selectedStopIds);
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
      const dotSize = isSelected || isAdded ? 17 : searchActive ? 15 : 12;
      const spotName = ch.station_name.split(" ").slice(0, 2).join(" ");
      const alignRight = idx % 2 === 0;

      let showLabel = isSelected || isAdded || (searchActive && filteredChargers.length <= 6);
      if (!showLabel && mapZoom >= 9) {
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
        ? "rgba(2, 132, 199, 0.9)"
        : isSelected
        ? "rgba(12, 19, 34, 0.92)"
        : "rgba(12, 19, 34, 0.78)";
      const labelText = isAdded || isSelected ? "#f8fafc" : "rgba(226, 232, 240, 0.9)";
      const labelBorder = isAdded
        ? "rgba(56, 189, 248, 0.8)"
        : isSelected
        ? "rgba(16, 185, 129, 0.8)"
        : "rgba(255, 255, 255, 0.18)";

      const labelHtml = showLabel
        ? `<div style="position:absolute;top:50%;${alignRight ? `left:${dotSize + 6}px;` : `right:${dotSize + 6}px;`}transform:translateY(-50%);background:${labelBg};color:${labelText};padding:2px 7px;border-radius:6px;font-size:10px;font-weight:600;white-space:nowrap;border:1px solid ${labelBorder};backdrop-filter:blur(4px);box-shadow:0 2px 6px rgba(0,0,0,0.35);">
            ${spotName} · ${ch.effective_kw}kW
          </div>`
        : "";

      const icon = L.divIcon({
        className: "",
        iconSize: [dotSize, dotSize],
        iconAnchor: [dotSize / 2, dotSize / 2],
        html: `<div style="position:relative;width:${dotSize}px;height:${dotSize}px;cursor:pointer;">
          <div style="width:${dotSize}px;height:${dotSize}px;border-radius:9999px;background:${isAdded ? "#0284c7" : "#ffffff"};border:3px solid ${isAdded ? "#38bdf8" : color};box-shadow:0 2px 8px rgba(15,23,42,0.55);"></div>
          ${labelHtml}
        </div>`,
      });

      const marker = L.marker([ch.lat, ch.lon], {
        icon,
        zIndexOffset: isSelected ? 520 : isAdded ? 380 : 140,
      }).addTo(group);
      if (!showLabel) {
        marker.bindTooltip(`${spotName} (${ch.effective_kw} kW)`, {
          direction: "top",
          offset: [0, -8],
        });
      }
      marker.on("click", () => onSelectStation(ch.station_id));
    });
  }, [
    hasPlannedRoute,
    searchActive,
    searchCategory,
    searchQuery,
    corridor,
    routeGeometry,
    filteredChargers,
    selectedStopIds,
    customWaypoints,
    selectedStationId,
    originAccuracyM,
    mapZoom,
    drawerOpen,
    onSelectStation,
  ]);

  // Smooth Live Simulated EV Marker inside Navigation Mode (inline crisp SVG)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!navState.active || !navState.vehiclePos) {
      if (vehicleMarkerRef.current) {
        vehicleMarkerRef.current.remove();
        vehicleMarkerRef.current = null;
      }
      return;
    }

    const heading = Math.round(navState.headingDeg);
    const isCharging = Boolean(navState.chargingAt);
    const navIcon = L.divIcon({
      className: "",
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      html: `<div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:0;border-radius:9999px;background:${
          isCharging ? "rgba(14,165,233,0.35)" : "rgba(16,185,129,0.3)"
        };animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></div>
        <div style="width:30px;height:30px;border-radius:9999px;background:${
          isCharging ? "#0ea5e9" : "#10b981"
        };border:2.5px solid #ffffff;box-shadow:0 4px 14px ${
          isCharging ? "rgba(14,165,233,0.75)" : "rgba(16,185,129,0.7)"
        };display:flex;align-items:center;justify-content:center;${
          isCharging ? "" : `transform:rotate(${heading}deg);`
        }">
          ${
            isCharging
              ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="#ffffff"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`
              : `<svg width="14" height="14" viewBox="0 0 24 24" fill="#052e16"><path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/></svg>`
          }
        </div>
        <div style="position:absolute;top:36px;left:50%;transform:translateX(-50%);display:inline-flex;align-items:center;gap:3px;background:#080e1b;color:${
          isCharging ? "#38bdf8" : "#34d399"
        };border:1px solid ${
          isCharging ? "rgba(56,189,248,0.75)" : "rgba(52,211,153,0.65)"
        };padding:1px 7px;border-radius:9999px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.5);">
          <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          <span>${isCharging ? `CHARGING ${Math.round(navState.simSoc)}%` : `${Math.round(navState.simSoc)}%`}</span>
        </div>
      </div>`,
    });

    if (!vehicleMarkerRef.current) {
      vehicleMarkerRef.current = L.marker(navState.vehiclePos, {
        icon: navIcon,
        zIndexOffset: 950,
      }).addTo(map);
    } else {
      vehicleMarkerRef.current.setLatLng(navState.vehiclePos);
      vehicleMarkerRef.current.setIcon(navIcon);
    }

    if (followVehicle && !navState.paused) {
      map.panTo(navState.vehiclePos, { animate: true, duration: 0.25 });
    }
  }, [navState, followVehicle]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickingOnMap || !onMapPick) return;
    const handleClick = (e: L.LeafletMouseEvent) => {
      onMapPick(
        pickingOnMap,
        Number(e.latlng.lat.toFixed(5)),
        Number(e.latlng.lng.toFixed(5))
      );
    };
    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [pickingOnMap, onMapPick]);

  const handleFitRoute = () => {
    const map = mapRef.current;
    if (!map) return;
    if (lastPathCoordsRef.current.length >= 2) {
      fitMapToPath(map, lastPathCoordsRef.current, drawerOpen);
    } else {
      map.setView([20.5937, 78.9629], 5, { animate: true });
    }
  };

  const handleResetNorth = () => {
    const map = mapRef.current;
    if (!map) return;
    if (navState.active && navState.vehiclePos) {
      setFollowVehicle(true);
      map.setView(navState.vehiclePos, Math.max(map.getZoom(), 11), { animate: true });
    } else {
      handleFitRoute();
    }
  };

  const handleLocateMe = () => {
    const map = mapRef.current;
    if (!map) return;
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          map.setView([pos.coords.latitude, pos.coords.longitude], 13, { animate: true });
        },
        () => {
          if (hasPlannedRoute) {
            map.setView([corridor.origin_lat, corridor.origin_lon], 11, { animate: true });
          }
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else if (hasPlannedRoute) {
      map.setView([corridor.origin_lat, corridor.origin_lon], 11, { animate: true });
    }
  };

  const handleToggleFullscreen = async () => {
    const target = wrapperRef.current;
    if (!target) return;
    try {
      if (!document.fullscreenElement) {
        await target.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if fullscreen denied
    }
  };

  return (
    <div ref={wrapperRef} className="relative h-full w-full overflow-hidden bg-[#070b14]">
      <div
        ref={containerRef}
        className={`h-full w-full ${pickingOnMap ? "!cursor-crosshair" : ""}`}
      />

      <MapControls
        hasPlannedRoute={hasPlannedRoute}
        etaMinutes={navState.active ? navState.etaMinutes : tripPlan.total_trip_minutes}
        navActive={navState.active}
        followVehicle={followVehicle}
        isFullscreen={isFullscreen}
        mapTheme={mapTheme}
        gmapsApiEnabled={gmapsApiEnabled}
        onZoomIn={() => mapRef.current?.zoomIn()}
        onZoomOut={() => mapRef.current?.zoomOut()}
        onResetNorth={handleResetNorth}
        onLocateMe={handleLocateMe}
        onFitRoute={handleFitRoute}
        onToggleFollow={() => {
          if (navState.active && mapRef.current && navState.vehiclePos) {
            setFollowVehicle((v) => !v);
            mapRef.current.panTo(navState.vehiclePos, { animate: true });
          } else {
            handleFitRoute();
          }
        }}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleMapTheme={() => setMapTheme((t) => (t === "dark" ? "light" : "dark"))}
        onSaveGmapsKey={onSaveGmapsKey}
      />

      {/* Live Simulated Tracking HUD (Spacious 2-Row Card: Mobile Top-Width / Desktop Top-Right) */}
      {navState.active && (
        <div className="absolute inset-x-2 top-14 z-[460] flex w-auto flex-col gap-2 md:inset-x-auto md:right-3 md:top-16 md:w-[390px] md:max-w-[calc(100vw-250px)]">
          <div
            className={`rounded-2xl border bg-[#0b1322]/94 px-4 py-3 text-xs shadow-2xl backdrop-blur-md ${
              navState.chargingAt ? "border-sky-400/65" : "border-emerald-400/50"
            }`}
          >
            {/* Row 1: Icon + Spacious Destination & Live Telemetry */}
            <div className="flex items-center gap-3">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                  navState.chargingAt
                    ? "border-sky-300/70 bg-sky-500 text-zinc-950"
                    : "border-emerald-300/60 bg-emerald-500 text-zinc-950"
                }`}
              >
                {navState.arrived ? (
                  <Flag className="h-4 w-4" strokeWidth={2.3} />
                ) : navState.chargingAt ? (
                  <BatteryCharging className="h-4 w-4" strokeWidth={2.3} />
                ) : (
                  <Navigation className="h-4 w-4" strokeWidth={2.3} />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-white">
                  {navState.arrived
                    ? `Arrived at ${corridor.destination}`
                    : navState.chargingAt
                    ? `Charging at ${navState.chargingAt.charger.station_name}`
                    : `${navState.remainingKm.toFixed(1)} km to ${corridor.destination}`}
                </p>
                <p
                  className={`mt-0.5 whitespace-nowrap text-[11px] font-medium tabular-nums ${
                    navState.chargingAt ? "text-sky-300" : "text-emerald-300"
                  }`}
                >
                  {navState.chargingAt
                    ? `${Math.round(navState.simSoc)}% → ${navState.chargingAt.targetSoc}% SoC • ${navState.chargingAt.charger.effective_kw} kW • ${navState.chargingAt.remainingSec.toFixed(1)}s`
                    : `${Math.max(0, Math.round(navState.etaMinutes))} min ETA • ${Math.round(navState.simSoc)}% SoC • ${Math.round(navState.speedKph)} km/h`}
                </p>
              </div>
            </div>

            {/* Row 2: Speed Multipliers & Drive Controls */}
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
              <div className="flex items-center gap-1">
                {[1, 2, 5, 10].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeNavMultiplier(m)}
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                      navState.multiplier === m
                        ? "border-sky-300/60 bg-sky-500 text-zinc-950"
                        : "border-white/15 bg-white/10 text-zinc-300 hover:border-white/30 hover:bg-white/20"
                    }`}
                  >
                    {m}x
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                {navState.arrived ? (
                  <button
                    type="button"
                    onClick={onRestartNav}
                    className="rounded-lg border border-emerald-300/60 bg-emerald-500 px-3 py-1 text-[11px] font-bold text-zinc-950"
                  >
                    Replay
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onToggleNavPause}
                    className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
                  >
                    {navState.paused ? "Resume" : "Pause"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onStopNav}
                  className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/35"
                >
                  End
                </button>
              </div>
            </div>

            {navState.chargingAt && (
              <div className="mt-2.5 rounded-xl border border-sky-400/35 bg-sky-950/35 px-3 py-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-sky-200">
                    <Zap className="h-3.5 w-3.5 text-sky-300" strokeWidth={2.2} />
                    <span>
                      Scheduled Stop • +{navState.chargingAt.kwhAdded.toFixed(1)} kWh • Est. ₹{Math.round(navState.chargingAt.fareInr)}
                    </span>
                  </span>
                  <span className="tabular-nums font-semibold text-sky-100">
                    {Math.round(navState.chargingAt.progressPct)}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-sky-400 transition-all duration-100"
                    style={{
                      width: `${Math.max(4, Math.min(100, navState.chargingAt.progressPct))}%`,
                    }}
                  />
                </div>
                {onCompleteChargingNow && (
                  <div className="mt-2 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={onCompleteChargingNow}
                      className="rounded-lg border border-sky-300/60 bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-sky-100 hover:bg-sky-500/35"
                    >
                      Complete Charge &amp; Resume
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {!navState.chargingAt && navState.upcomingCharger && (
            <div className="rounded-xl border border-sky-400/60 bg-[#0b1322]/95 px-3.5 py-2 text-xs shadow-2xl backdrop-blur-md">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="inline-flex items-center gap-1.5 font-semibold text-sky-200">
                    <Zap className="h-3.5 w-3.5 text-emerald-400" strokeWidth={2.2} />
                    <span>
                      Upcoming Hub in {navState.upcomingCharger.distKm.toFixed(1)} km
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-300">
                    {navState.upcomingCharger.charger.station_name} •{" "}
                    {navState.upcomingCharger.charger.effective_kw} kW •{" "}
                    {navState.upcomingCharger.charger.truth_state.replaceAll("_", " ")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onDismissUpcoming}
                  aria-label="Dismiss upcoming charger"
                  className="rounded p-0.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.2} />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onSimulateChargeAtUpcoming}
                  className="rounded-lg border border-emerald-300/60 bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-zinc-950 hover:bg-emerald-400"
                >
                  Quick Charge (+25% SoC)
                </button>
                {!selectedStopIds.includes(navState.upcomingCharger.charger.station_id) && (
                  <button
                    type="button"
                    onClick={() => onToggleRouteStop(navState.upcomingCharger!.charger.station_id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-sky-400/50 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
                  >
                    <Plus className="h-3 w-3" strokeWidth={2.4} />
                    <span>Add Stop</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Picking A/B on Map Banner */}
      {pickingOnMap && (
        <div
          className={`pointer-events-none absolute left-2 right-2 top-14 z-[500] flex justify-center md:top-16 md:right-16 ${
            drawerOpen ? "md:left-[608px]" : "md:left-[244px]"
          }`}
        >
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-sky-400/70 bg-[#0b1322]/95 px-4 py-2 text-xs font-medium text-sky-100 shadow-2xl backdrop-blur">
            <span>
              Click on map to pin{" "}
              <strong>{pickingOnMap === "origin" ? "Start (A)" : "Destination (B)"}</strong>
            </span>
            {onCancelPick && (
              <button
                type="button"
                onClick={onCancelPick}
                className="rounded-md border border-white/15 bg-white/10 px-2 py-0.5 text-[11px] text-zinc-200 hover:bg-white/20"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      )}

      {/* Subtle Initial Prompt Before Route is Planned */}
      {!hasPlannedRoute && !pickingOnMap && !searchActive && (
        <div
          className={`pointer-events-none absolute bottom-[72px] left-2 right-12 z-[440] justify-center transition-all duration-300 md:bottom-28 md:flex md:right-16 ${
            drawerOpen ? "hidden md:left-[608px]" : "flex md:left-[244px]"
          }`}
        >
          <div className="rounded-xl border border-white/20 bg-[#0b1222]/85 px-4 py-2 text-center text-xs text-zinc-200 shadow-2xl backdrop-blur-md">
            Plan a route to show more
          </div>
        </div>
      )}
    </div>
  );
}
