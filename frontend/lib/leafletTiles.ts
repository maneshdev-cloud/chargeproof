import L from "leaflet";

/**
 * Shared Leaflet tile attachment using CARTO Basemaps authenticated Voyager URL
 * (configured via NEXT_PUBLIC_CARTO_TILE_KEY in .env.local), with OSM fallback.
 */
export function attachChargeProofTiles(map: L.Map): void {
  const cartoKey = process.env.NEXT_PUBLIC_CARTO_TILE_KEY?.trim() ?? "";
  const cartoUrl = cartoKey
    ? `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=${encodeURIComponent(cartoKey)}`
    : "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

  const primary = L.tileLayer(cartoUrl, {
    maxZoom: 18,
    className: "leaflet-voyager-tiles",
  });

  let fallbackAdded = false;
  primary.on("tileerror", () => {
    if (fallbackAdded) return;
    fallbackAdded = true;
    map.removeLayer(primary);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      className: "leaflet-voyager-tiles",
    }).addTo(map);
  });

  primary.addTo(map);
}
