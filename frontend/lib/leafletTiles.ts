import L from "leaflet";

export type MapTileTheme = "dark" | "light";

/**
 * Shared Leaflet tile attachment supporting dark mode (default CARTO Dark Matter)
 * and light mode (CARTO Voyager), with OSM fallback.
 */
export function attachChargeProofTiles(
  map: L.Map,
  theme: MapTileTheme = "light"
): L.TileLayer {
  const cartoKey = process.env.NEXT_PUBLIC_CARTO_TILE_KEY?.trim() ?? "";
  const stylePath = theme === "dark" ? "rastertiles/dark_all" : "rastertiles/voyager";
  const tileClass = theme === "dark" ? "leaflet-dark-tiles" : "leaflet-voyager-tiles";
  const fallbackClass = theme === "dark" ? "leaflet-dark-invert" : "leaflet-voyager-tiles";

  const cartoUrl = cartoKey
    ? `https://basemaps.cartocdn.com/${stylePath}/{z}/{x}/{y}.png?key=${encodeURIComponent(cartoKey)}`
    : `https://basemaps.cartocdn.com/${stylePath}/{z}/{x}/{y}.png`;

  let activeLayer = L.tileLayer(cartoUrl, {
    maxZoom: 18,
    className: tileClass,
  });

  let fallbackAdded = false;
  activeLayer.on("tileerror", () => {
    if (fallbackAdded) return;
    fallbackAdded = true;
    map.removeLayer(activeLayer);
    activeLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      className: fallbackClass,
    }).addTo(map);
  });

  activeLayer.addTo(map);
  return activeLayer;
}
