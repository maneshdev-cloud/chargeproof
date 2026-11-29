"""Real road routing (Google Routes v2 / OSRM), polyline geometry, and Places Search Along Route."""

from __future__ import annotations

import json
import math
import os
import urllib.parse
import urllib.request
from typing import Any

_GEOCODE_CACHE: dict[str, dict[str, Any]] = {}
_SEARCH_CACHE: dict[str, list[dict[str, Any]]] = {}
_REVERSE_CACHE: dict[tuple[float, float], str] = {}
_ROUTE_CACHE: dict[str, dict[str, Any]] = {}

_PLACE_TYPES = {
    "city",
    "town",
    "suburb",
    "quarter",
    "neighbourhood",
    "village",
    "hamlet",
    "locality",
    "city_district",
    "borough",
    "amenity",
    "charging_station",
    "fuel",
    "railway",
    "station",
    "halt",
    "bus_station",
    "commercial",
    "retail",
    "mall",
    "industrial",
    "residential",
    "road",
    "trunk",
    "primary",
    "secondary",
    "toll_booth",
    "services",
    "rest_area",
    "motorway_junction",
}
_ADMIN_CENTROID_TYPES = {
    "administrative",
    "county",
    "state_district",
    "district",
    "region",
    "state",
    "country",
}


def decode_polyline(encoded: str, precision: float = 1e5) -> list[list[float]]:
    """Decode an encoded Google/OSRM/Valhalla polyline string into [[lat, lon], ...]."""
    coords: list[list[float]] = []
    index = 0
    lat = 0
    lng = 0
    length = len(encoded)

    while index < length:
        for is_lng in (False, True):
            shift = 0
            result = 0
            while index < length:
                b = ord(encoded[index]) - 63
                index += 1
                result |= (b & 0x1F) << shift
                shift += 5
                if b < 0x20:
                    break
            delta = ~(result >> 1) if (result & 1) else (result >> 1)
            if is_lng:
                lng += delta
            else:
                lat += delta
        coords.append([round(lat / precision, 6), round(lng / precision, 6)])
    return coords


def encode_polyline(points: list[list[float]]) -> str:
    """Encode [[lat, lon], ...] pairs into an encoded Google polyline string."""
    out: list[str] = []
    prev_lat = 0
    prev_lng = 0

    def _encode_val(v: int) -> None:
        v = ~(v << 1) if v < 0 else (v << 1)
        while v >= 0x20:
            out.append(chr((0x20 | (v & 0x1F)) + 63))
            v >>= 5
        out.append(chr(v + 63))

    for pt in points:
        lat_i = round(pt[0] * 1e5)
        lng_i = round(pt[1] * 1e5)
        _encode_val(lat_i - prev_lat)
        _encode_val(lng_i - prev_lng)
        prev_lat, prev_lng = lat_i, lng_i
    return "".join(out)


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2.0 * r * math.asin(math.sqrt(min(1.0, a)))


def downsample_polyline(points: list[list[float]], max_points: int = 1200) -> list[list[float]]:
    if len(points) <= max_points:
        return points
    step = (len(points) - 1) / (max_points - 1)
    sampled = [points[round(i * step)] for i in range(max_points - 1)]
    sampled.append(points[-1])
    return sampled


def point_to_polyline_metrics(
    lat: float, lon: float, polyline: list[list[float]]
) -> tuple[float, float]:
    """Compute (min_detour_km, km_along_route) relative to a road polyline."""
    if len(polyline) < 2:
        if len(polyline) == 1:
            return round(_haversine_km(lat, lon, polyline[0][0], polyline[0][1]), 2), 0.0
        return 0.0, 0.0

    cos_lat = math.cos(math.radians(lat))
    best_dist_km = float("inf")
    best_along_km = 0.0
    cum_km = 0.0

    for i in range(len(polyline) - 1):
        lat1, lon1 = polyline[i]
        lat2, lon2 = polyline[i + 1]
        seg_len_km = _haversine_km(lat1, lon1, lat2, lon2)
        x1 = (lon1 - lon) * 111.32 * cos_lat
        y1 = (lat1 - lat) * 110.57
        x2 = (lon2 - lon) * 111.32 * cos_lat
        y2 = (lat2 - lat) * 110.57
        dx, dy = x2 - x1, y2 - y1
        denom = dx * dx + dy * dy
        t = 0.0 if denom < 1e-9 else max(0.0, min(1.0, -(x1 * dx + y1 * dy) / denom))
        px = x1 + t * dx
        py = y1 + t * dy
        d_km = math.hypot(px, py)
        if d_km < best_dist_km:
            best_dist_km = d_km
            best_along_km = cum_km + t * seg_len_km
        cum_km += seg_len_km

    # Approximate road detour multiplier (~1.25x radial distance from highway corridor)
    detour_km = max(0.2, round(best_dist_km * 1.25, 1)) if best_dist_km > 0.25 else round(best_dist_km, 1)
    return detour_km, round(best_along_km, 1)


def _score_geo_candidate(query: str, name: str, display_name: str, kind: str, osm_class: str = "") -> float:
    """Rank populated places, suburbs, and streets strongly ahead of district/taluka centroids."""
    q_parts = [p.strip().lower() for p in query.split(",") if p.strip()]
    q_first = q_parts[0] if q_parts else query.strip().lower()
    cand_lower = name.strip().lower()
    disp_lower = display_name.lower()
    kind_l = (kind or "").strip().lower()
    cls_l = (osm_class or "").strip().lower()

    score = 0.0
    if kind_l in _PLACE_TYPES or cls_l in {"place", "amenity", "highway", "railway", "shop", "tourism"}:
        if kind_l not in _ADMIN_CENTROID_TYPES and cls_l != "boundary":
            score += 80.0
    if kind_l in _ADMIN_CENTROID_TYPES or cls_l == "boundary":
        score -= 70.0
    if kind_l == "city":
        score += 25.0
    elif kind_l in {"town", "suburb", "quarter", "neighbourhood", "village", "amenity", "charging_station"}:
        score += 18.0

    if cand_lower == q_first:
        score += 45.0
    elif cand_lower.startswith(q_first):
        score += 25.0
    elif q_first and q_first in cand_lower:
        score += 15.0

    for extra in q_parts[1:]:
        if extra in disp_lower:
            score += 15.0
    if "india" in disp_lower:
        score += 5.0
    return score


def _fetch_photon_candidates(query: str) -> list[dict[str, Any]]:
    try:
        q = urllib.parse.urlencode({"q": query.strip(), "limit": 8, "lat": 20.59, "lon": 78.96, "location_bias_scale": 0.1})
        url = f"https://photon.komoot.io/api/?{q}"
        req = urllib.request.Request(url, headers={"User-Agent": "ChargeProof-EV-Planner/1.0"})
        with urllib.request.urlopen(req, timeout=3.5) as resp:
            data = json.loads(resp.read())
        out: list[dict[str, Any]] = []
        for feat in data.get("features", []):
            coords = feat.get("geometry", {}).get("coordinates", [])
            if len(coords) < 2:
                continue
            lon, lat = float(coords[0]), float(coords[1])
            if not (6.0 <= lat <= 37.8 and 67.5 <= lon <= 98.0):
                continue
            props = feat.get("properties", {})
            name = str(props.get("name") or props.get("city") or props.get("street") or "").strip()
            if not name:
                continue
            parts = [
                p
                for p in (
                    name,
                    props.get("street") if props.get("street") != name else None,
                    props.get("district") or props.get("locality"),
                    props.get("city") if props.get("city") != name else None,
                    props.get("state"),
                    props.get("country") or "India",
                )
                if p
            ]
            display_name = ", ".join(dict.fromkeys(str(p) for p in parts))
            kind = str(props.get("osm_value") or props.get("type") or "")
            osm_cls = str(props.get("osm_key") or "")
            out.append(
                {
                    "name": name,
                    "display_name": display_name,
                    "lat": round(lat, 5),
                    "lon": round(lon, 5),
                    "kind": kind,
                    "_score": _score_geo_candidate(query, name, display_name, kind, osm_cls),
                }
            )
        return out
    except Exception:
        return []


def search_locations_osm(query: str) -> list[dict[str, Any]]:
    """Search exact Indian places/streets/cities using ranked Nominatim + Photon results."""
    key = query.strip().lower()
    if not key:
        return []
    if key in _SEARCH_CACHE:
        return _SEARCH_CACHE[key]

    candidates: list[dict[str, Any]] = []
    try:
        q = urllib.parse.urlencode(
            {"q": query.strip(), "countrycodes": "in", "format": "jsonv2", "addressdetails": 1, "limit": 8}
        )
        url = f"https://nominatim.openstreetmap.org/search?{q}"
        req = urllib.request.Request(url, headers={"User-Agent": "ChargeProof-EV-Planner/1.0"})
        with urllib.request.urlopen(req, timeout=3.5) as resp:
            items = json.loads(resp.read())
        for it in items:
            disp = str(it.get("display_name", ""))
            name = str(it.get("name") or disp.split(",")[0]).strip()
            kind = str(it.get("addresstype") or it.get("type") or "")
            osm_cls = str(it.get("category") or it.get("class") or "")
            candidates.append(
                {
                    "name": name,
                    "display_name": disp,
                    "lat": round(float(it["lat"]), 5),
                    "lon": round(float(it["lon"]), 5),
                    "kind": kind,
                    "_score": _score_geo_candidate(query, name, disp, kind, osm_cls),
                }
            )
    except Exception:
        pass

    # Merge Photon whenever Nominatim fails/rate-limits or only returned admin centroids
    if not candidates or max(c["_score"] for c in candidates) < 50.0 or len(candidates) < 4:
        candidates.extend(_fetch_photon_candidates(query))

    candidates.sort(key=lambda c: c["_score"], reverse=True)
    # Drop administrative polygon centroids if concrete places matched cleanly
    concrete = [c for c in candidates if str(c.get("kind", "")).lower() not in _ADMIN_CENTROID_TYPES]
    ordered = concrete if concrete else candidates

    deduped: list[dict[str, Any]] = []
    for c in ordered:
        if any(abs(c["lat"] - x["lat"]) < 0.005 and abs(c["lon"] - x["lon"]) < 0.005 for x in deduped):
            continue
        deduped.append(
            {
                "name": c["name"],
                "display_name": c["display_name"],
                "lat": c["lat"],
                "lon": c["lon"],
            }
        )
        if len(deduped) >= 8:
            break

    if deduped:
        _SEARCH_CACHE[key] = deduped
    return deduped


def geocode_nominatim(query: str) -> dict[str, Any] | None:
    """Search Indian places/addresses using ranked OpenStreetMap Nominatim + Photon with cache."""
    key = query.strip().lower()
    if not key:
        return None
    if key in _GEOCODE_CACHE:
        return _GEOCODE_CACHE[key]
    matches = search_locations_osm(query)
    if matches:
        first = matches[0]
        result = {
            "lat": first["lat"],
            "lon": first["lon"],
            "label": first["name"],
            "matches": matches,
        }
        _GEOCODE_CACHE[key] = result
        return result
    return None


def reverse_geocode_nominatim(lat: float, lon: float) -> str | None:
    """Resolve GPS/pin lat/lon to an exact readable Indian street/suburb/city label."""
    cache_key = (round(lat, 4), round(lon, 4))
    if cache_key in _REVERSE_CACHE:
        return _REVERSE_CACHE[cache_key]
    try:
        q = urllib.parse.urlencode({"lat": lat, "lon": lon, "format": "jsonv2", "zoom": 16, "addressdetails": 1})
        url = f"https://nominatim.openstreetmap.org/reverse?{q}"
        req = urllib.request.Request(url, headers={"User-Agent": "ChargeProof-EV-Planner/1.0"})
        with urllib.request.urlopen(req, timeout=3.5) as resp:
            data = json.loads(resp.read())
        addr = data.get("address", {})
        area = (
            addr.get("neighbourhood")
            or addr.get("suburb")
            or addr.get("quarter")
            or addr.get("village")
            or addr.get("town")
            or addr.get("road")
        )
        city = addr.get("city") or addr.get("town") or addr.get("state_district") or addr.get("state")
        parts = [p for p in dict.fromkeys([area, city]) if p]
        label = ", ".join(parts) or str(data.get("display_name", "")).split(",")[0]
        if label:
            _REVERSE_CACHE[cache_key] = label
            return label
    except Exception:
        pass

    # Fallback to Photon reverse if Nominatim rate-limits (429/629)
    try:
        url = f"https://photon.komoot.io/reverse?lat={lat:.6f}&lon={lon:.6f}"
        req = urllib.request.Request(url, headers={"User-Agent": "ChargeProof-EV-Planner/1.0"})
        with urllib.request.urlopen(req, timeout=3.5) as resp:
            feats = json.loads(resp.read()).get("features", [])
        if feats:
            p = feats[0].get("properties", {})
            parts = [
                x
                for x in dict.fromkeys(
                    [p.get("name") or p.get("district") or p.get("street"), p.get("city") or p.get("state")]
                )
                if x
            ]
            label = ", ".join(str(x) for x in parts)
            if label:
                _REVERSE_CACHE[cache_key] = label
                return label
    except Exception:
        pass
    return None


def reverse_highway_stop_name(lat: float, lon: float) -> str | None:
    """Resolve concise locality/town/highway plaza name for an on-route EV stop."""
    cache_key = (round(lat, 2), round(lon, 2))
    if cache_key in _REVERSE_CACHE:
        return _REVERSE_CACHE[cache_key].split(",")[0].strip()
    try:
        url = f"https://photon.komoot.io/reverse?lat={lat:.5f}&lon={lon:.5f}"
        req = urllib.request.Request(url, headers={"User-Agent": "ChargeProof-EV-Planner/1.0"})
        with urllib.request.urlopen(req, timeout=2.5) as resp:
            feats = json.loads(resp.read()).get("features", [])
        if feats:
            p = feats[0].get("properties", {})
            name = (
                p.get("district")
                or p.get("locality")
                or p.get("city")
                or p.get("name")
                or p.get("street")
            )
            if name:
                _REVERSE_CACHE[cache_key] = str(name).strip()
                return str(name).strip()
    except Exception:
        pass
    return None


def _parse_duration_sec(dur: str | int | float) -> float:
    text = str(dur).strip()
    if text.endswith("s"):
        try:
            return float(text[:-1])
        except ValueError:
            return 0.0
    try:
        return float(text)
    except ValueError:
        return 0.0


def fetch_real_road_route(
    origin_coords: tuple[float, float],
    dest_coords: tuple[float, float],
    waypoint_coords: list[tuple[float, float]] | None = None,
    google_api_key: str | None = None,
    allow_network: bool = True,
    avoid_highways: bool = False,
    avoid_tolls: bool = False,
) -> dict[str, Any]:
    """Calculate the actual road polyline via Google Routes v2, Valhalla (avoid filters), or OSRM."""
    wps = waypoint_coords or []
    cache_key = json.dumps(
        [origin_coords, dest_coords, wps, bool(google_api_key), bool(avoid_highways), bool(avoid_tolls)]
    )
    if cache_key in _ROUTE_CACHE:
        return _ROUTE_CACHE[cache_key]

    api_key = (google_api_key or os.getenv("GOOGLE_MAPS_API_KEY", "")).strip() or None
    if allow_network and api_key:
        try:
            body: dict[str, Any] = {
                "origin": {"location": {"latLng": {"latitude": origin_coords[0], "longitude": origin_coords[1]}}},
                "destination": {"location": {"latLng": {"latitude": dest_coords[0], "longitude": dest_coords[1]}}},
                "travelMode": "DRIVE",
                "routingPreference": "TRAFFIC_AWARE",
                "polylineQuality": "OVERVIEW",
                "units": "METRIC",
            }
            if avoid_highways or avoid_tolls:
                body["routeModifiers"] = {
                    "avoidHighways": bool(avoid_highways),
                    "avoidTolls": bool(avoid_tolls),
                }
            if wps:
                body["intermediates"] = [
                    {"location": {"latLng": {"latitude": w[0], "longitude": w[1]}}, "via": False} for w in wps
                ]
            req = urllib.request.Request(
                "https://routes.googleapis.com/directions/v2:computeRoutes",
                data=json.dumps(body).encode("utf-8"),
                headers={
                    "Content-Type": "application/json",
                    "X-Goog-Api-Key": api_key,
                    "X-Goog-FieldMask": "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=5.0) as resp:
                data = json.loads(resp.read())
            route = data.get("routes", [{}])[0]
            enc = route.get("polyline", {}).get("encodedPolyline", "")
            pts = decode_polyline(enc)
            if len(pts) >= 2:
                res = {
                    "polyline": downsample_polyline(pts, 1200),
                    "encoded_polyline": enc,
                    "distance_km": round(float(route.get("distanceMeters", 0)) / 1000.0, 1),
                    "duration_min": round(_parse_duration_sec(route.get("duration", "0s")) / 60.0, 0),
                    "source": "google_routes",
                }
                _ROUTE_CACHE[cache_key] = res
                return res
        except Exception:
            pass

    if allow_network and (avoid_highways or avoid_tolls):
        try:
            all_pts = [origin_coords, *wps, dest_coords]
            auto_opts: dict[str, Any] = {}
            if avoid_highways:
                auto_opts["use_highways"] = 0.0
            if avoid_tolls:
                auto_opts["use_tolls"] = 0.0
            val_body = {
                "locations": [{"lat": float(pt[0]), "lon": float(pt[1])} for pt in all_pts],
                "costing": "auto",
                "costing_options": {"auto": auto_opts},
                "directions_options": {"units": "kilometers"},
            }
            req = urllib.request.Request(
                "https://valhalla1.openstreetmap.de/route",
                data=json.dumps(val_body).encode("utf-8"),
                headers={"Content-Type": "application/json", "User-Agent": "ChargeProof-EV-Planner/1.0"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=6.5) as resp:
                vdata = json.loads(resp.read())
            trip = vdata.get("trip", {})
            legs = trip.get("legs", [])
            merged_pts: list[list[float]] = []
            for leg in legs:
                shp = leg.get("shape", "")
                if not shp:
                    continue
                decoded_leg = decode_polyline(shp, precision=1e6)
                if merged_pts and decoded_leg:
                    merged_pts.extend(decoded_leg[1:])
                else:
                    merged_pts.extend(decoded_leg)
            if len(merged_pts) >= 2:
                sampled = downsample_polyline(merged_pts, 1200)
                summary = trip.get("summary", {})
                res = {
                    "polyline": sampled,
                    "encoded_polyline": encode_polyline(sampled),
                    "distance_km": round(float(summary.get("length", 0.0)), 1),
                    "duration_min": round(float(summary.get("time", 0.0)) / 60.0, 0),
                    "source": "valhalla_avoid",
                }
                _ROUTE_CACHE[cache_key] = res
                return res
        except Exception:
            pass

    if allow_network:
        try:
            all_pts = [origin_coords, *wps, dest_coords]
            coords_param = ";".join(f"{lon:.5f},{lat:.5f}" for lat, lon in all_pts)
            osrm_url = (
                f"https://router.project-osrm.org/route/v1/driving/{coords_param}"
                "?overview=full&geometries=geojson"
            )
            req = urllib.request.Request(osrm_url, headers={"User-Agent": "ChargeProof-EV-Planner/1.0"})
            with urllib.request.urlopen(req, timeout=4.5) as resp:
                data = json.loads(resp.read())
            routes = data.get("routes", [])
            if routes:
                rt = routes[0]
                raw_coords = rt.get("geometry", {}).get("coordinates", [])
                lat_lon = [[round(float(c[1]), 6), round(float(c[0]), 6)] for c in raw_coords]
                if len(lat_lon) >= 2:
                    sampled = downsample_polyline(lat_lon, 1200)
                    res = {
                        "polyline": sampled,
                        "encoded_polyline": encode_polyline(sampled),
                        "distance_km": round(float(rt.get("distance", 0.0)) / 1000.0, 1),
                        "duration_min": round(float(rt.get("duration", 0.0)) / 60.0, 0),
                        "source": "osrm",
                    }
                    _ROUTE_CACHE[cache_key] = res
                    return res
        except Exception:
            pass

    # Fallback deterministic curved road interpolation
    all_pts = [origin_coords, *wps, dest_coords]
    pts: list[list[float]] = []
    total_km = 0.0
    for i in range(len(all_pts) - 1):
        a, b = all_pts[i], all_pts[i + 1]
        total_km += _haversine_km(a[0], a[1], b[0], b[1]) * 1.22
        steps = 12
        for k in range(steps if i < len(all_pts) - 2 else steps + 1):
            t = k / steps
            arc = math.sin(t * math.pi) * 0.03
            pts.append([round(a[0] + (b[0] - a[0]) * t + arc, 6), round(a[1] + (b[1] - a[1]) * t - arc * 0.5, 6)])
    return {
        "polyline": pts,
        "encoded_polyline": encode_polyline(pts),
        "distance_km": round(max(12.0, total_km), 1),
        "duration_min": round(max(15.0, (total_km / 60.0) * 60.0), 0),
        "source": "fallback",
    }


def search_places_along_route_google(
    encoded_polyline: str,
    origin_coords: tuple[float, float],
    google_api_key: str,
    min_kw: float = 0.0,
    connector_types: list[str] | None = None,
) -> list[dict[str, Any]]:
    """Query Google Places API (New) Search Along Route for EV charging stations."""
    if not google_api_key or not encoded_polyline:
        return []
    try:
        payload: dict[str, Any] = {
            "textQuery": "EV charging station",
            "searchAlongRouteParameters": {"polyline": {"encodedPolyline": encoded_polyline}},
            "routingParameters": {
                "origin": {"latitude": origin_coords[0], "longitude": origin_coords[1]},
                "travelMode": "DRIVE",
            },
            "maxResultCount": 12,
        }
        ev_opts: dict[str, Any] = {}
        if min_kw > 0:
            ev_opts["minimumChargingRateKw"] = min_kw
        if connector_types:
            ev_opts["connectorTypes"] = connector_types
        if ev_opts:
            payload["evOptions"] = ev_opts

        req = urllib.request.Request(
            "https://places.googleapis.com/v1/places:searchText",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "X-Goog-Api-Key": google_api_key,
                "X-Goog-FieldMask": (
                    "places.id,places.displayName,places.formattedAddress,"
                    "places.location,places.evChargeOptions,routingSummaries"
                ),
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=5.0) as resp:
            data = json.loads(resp.read())

        places = data.get("places", [])
        summaries = data.get("routingSummaries", [])
        results: list[dict[str, Any]] = []
        for idx, pl in enumerate(places):
            loc = pl.get("location", {})
            lat, lon = loc.get("latitude"), loc.get("longitude")
            if lat is None or lon is None:
                continue
            ev_info = pl.get("evChargeOptions", {})
            agg = ev_info.get("connectorAggregation", [])
            max_kw = max((float(a.get("maxChargeRateKw", 50.0)) for a in agg), default=50.0)
            conns = [str(a.get("type", "CCS2")).replace("EV_CONNECTOR_TYPE_", "") for a in agg] or ["CCS2"]
            summary_legs = summaries[idx].get("legs", []) if idx < len(summaries) else []
            detour_m = float(summary_legs[0].get("distanceMeters", 0)) if summary_legs else 0.0
            detour_s = _parse_duration_sec(summary_legs[0].get("duration", "0s")) if summary_legs else 0.0
            results.append(
                {
                    "place_id": pl.get("id", f"GP-{idx}"),
                    "name": pl.get("displayName", {}).get("text", "EV Charging Station"),
                    "address": pl.get("formattedAddress", ""),
                    "lat": float(lat),
                    "lon": float(lon),
                    "max_kw": max_kw,
                    "connector_types": conns,
                    "route_leg_km": round(detour_m / 1000.0, 1),
                    "route_leg_min": round(detour_s / 60.0, 0),
                }
            )
        return results
    except Exception:
        return []
