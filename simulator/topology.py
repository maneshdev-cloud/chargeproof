"""Multi-corridor Indian EV charging topology + dynamic A->B corridor builder."""

from __future__ import annotations

import math
from typing import Any

CITY_COORDS: dict[str, tuple[float, float]] = {
    "pune": (18.5204, 73.8567),
    "jalgaon": (21.0077, 75.5626),
    "mumbai": (19.0760, 72.8777),
    "bengaluru": (12.9716, 77.5946),
    "bangalore": (12.9716, 77.5946),
    "delhi": (28.6139, 77.2090),
    "jaipur": (26.9124, 75.7873),
    "nashik": (19.9975, 73.7898),
    "nagpur": (21.1458, 79.0882),
    "hyderabad": (17.3850, 78.4867),
    "chennai": (13.0827, 80.2707),
    "ahmedabad": (23.0225, 72.5714),
    "surat": (21.1702, 72.8311),
    "vadodara": (22.3072, 73.1812),
    "indore": (22.7196, 75.8577),
    "bhopal": (23.2599, 77.4126),
    "kolhapur": (16.7050, 74.2433),
    "satara": (17.6805, 74.0183),
    "solapur": (17.6599, 75.9064),
    "aurangabad": (19.8762, 75.3433),
    "chhatrapati sambhajinagar": (19.8762, 75.3433),
    "ahmednagar": (19.0948, 74.7480),
    "ahilyanagar": (19.0948, 74.7480),
    "mysuru": (12.2958, 76.6394),
    "kochi": (9.9312, 76.2673),
    "goa": (15.4909, 73.8278),
    "thane": (19.2183, 72.9781),
    "navi mumbai": (19.0330, 73.0297),
    "lonavala": (18.7557, 73.4091),
    "shirur": (18.8236, 74.3742),
    "gurugram": (28.4595, 77.0266),
    "noida": (28.5355, 77.3910),
    "chandigarh": (30.7333, 76.7794),
    "lucknow": (26.8467, 80.9462),
    "kanpur": (26.4499, 80.3319),
    "patna": (25.5941, 85.1376),
    "ranchi": (23.3441, 85.3096),
    "kolkata": (22.5726, 88.3639),
    "bhubaneswar": (20.2961, 85.8245),
    "visakhapatnam": (17.6868, 83.2185),
    "coimbatore": (11.0168, 76.9558),
    "madurai": (9.9252, 78.1198),
    "thiruvananthapuram": (8.5241, 76.9366),
    "rajkot": (22.3039, 70.8022),
    "udaipur": (24.5854, 73.7125),
    "jodhpur": (26.2389, 73.0243),
    "agra": (27.1767, 78.0081),
    "varanasi": (25.3176, 82.9739),
    "vijayawada": (16.5062, 80.6480),
    "mangaluru": (12.9141, 74.8560),
    "dhule": (20.9042, 74.7749),
    "amravati": (20.9320, 77.7523),
    "akola": (20.7002, 77.0082),
}


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2 - lat1), math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2.0 * r * math.asin(math.sqrt(min(1.0, a)))


PRESET_CORRIDORS: dict[str, dict[str, Any]] = {
    "pune-jalgaon": {
        "corridor_id": "pune-jalgaon",
        "origin": "Pune",
        "destination": "Jalgaon",
        "origin_lat": 18.5204,
        "origin_lon": 73.8567,
        "dest_lat": 21.0077,
        "dest_lon": 75.5626,
        "distance_km": 388.9,
        "stations": [
            {
                "station_id": "ST-01",
                "name": "Shirur Highway Plaza",
                "operator": "Statiq",
                "corridor": "Pune → Jalgaon NH-753F",
                "lat": 18.81979,
                "lon": 74.35484,
                "km_from_origin": 66.7,
                "geofence_radius_m": 280.0,
                "app_name": "Statiq App",
                "tariff_inr_per_kwh": 18.5,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-01-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-01-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                ],
            },
            {
                "station_id": "ST-02",
                "name": "Ahilyanagar Bypass Hub",
                "operator": "HighwayGrid Local",
                "corridor": "Pune → Jalgaon NH-753F",
                "lat": 19.06902,
                "lon": 74.71462,
                "km_from_origin": 117.0,
                "geofence_radius_m": 280.0,
                "app_name": "HighwayGrid Wallet App",
                "tariff_inr_per_kwh": 21.0,
                "min_wallet_preload_inr": 500.0,
                "supports_upi_roaming": False,
                "connectors": [
                    {"connector_id": "ST-02-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-02-C2", "connector_type": "CCS2", "rated_kw": 30.0},
                ],
            },
            {
                "station_id": "ST-03",
                "name": "Newasa Phata FastHub",
                "operator": "ChargeZone",
                "corridor": "Pune → Jalgaon NH-753F",
                "lat": 19.52151,
                "lon": 74.96035,
                "km_from_origin": 176.4,
                "geofence_radius_m": 280.0,
                "app_name": "ChargeZone / OCPI Pass",
                "tariff_inr_per_kwh": 22.0,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-03-C1", "connector_type": "CCS2", "rated_kw": 120.0},
                    {"connector_id": "ST-03-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                ],
            },
            {
                "station_id": "ST-04",
                "name": "Chh. Sambhajinagar Bypass Hub",
                "operator": "Tata Power",
                "corridor": "Pune → Jalgaon NH-753F",
                "lat": 19.86949,
                "lon": 75.28899,
                "km_from_origin": 229.9,
                "geofence_radius_m": 300.0,
                "app_name": "Tata Power EZ Charge",
                "tariff_inr_per_kwh": 23.5,
                "min_wallet_preload_inr": 250.0,
                "supports_upi_roaming": False,
                "connectors": [
                    {"connector_id": "ST-04-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-04-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                ],
            },
            {
                "station_id": "ST-05",
                "name": "Sillod Midway Station",
                "operator": "Jio-bp pulse",
                "corridor": "Pune → Jalgaon NH-753F",
                "lat": 20.30275,
                "lon": 75.65291,
                "km_from_origin": 297.3,
                "geofence_radius_m": 280.0,
                "app_name": "Jio-bp pulse / Direct UPI",
                "tariff_inr_per_kwh": 24.0,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-05-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-05-C2", "connector_type": "CCS2", "rated_kw": 120.0},
                ],
            },
            {
                "station_id": "ST-06",
                "name": "Jalgaon Entry Depot",
                "operator": "Statiq",
                "corridor": "Pune → Jalgaon NH-753F",
                "lat": 20.96521,
                "lon": 75.61036,
                "km_from_origin": 381.8,
                "geofence_radius_m": 280.0,
                "app_name": "Statiq App",
                "tariff_inr_per_kwh": 19.0,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-06-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-06-C2", "connector_type": "Type-2", "rated_kw": 22.0},
                ],
            },
        ],
    },
    "mumbai-pune": {
        "corridor_id": "mumbai-pune",
        "origin": "Mumbai",
        "destination": "Pune",
        "origin_lat": 19.0760,
        "origin_lon": 72.8777,
        "dest_lat": 18.5204,
        "dest_lon": 73.8567,
        "distance_km": 144.8,
        "stations": [
            {
                "station_id": "ST-01",
                "name": "Vashi Plaza Hub",
                "operator": "Tata Power",
                "corridor": "Mumbai → Pune Expressway",
                "lat": 19.06918,
                "lon": 72.99810,
                "km_from_origin": 14.7,
                "geofence_radius_m": 250.0,
                "app_name": "Tata Power EZ Charge",
                "tariff_inr_per_kwh": 23.0,
                "min_wallet_preload_inr": 250.0,
                "supports_upi_roaming": False,
                "connectors": [
                    {"connector_id": "ST-01-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-01-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                ],
            },
            {
                "station_id": "ST-02",
                "name": "Khalapur Highway Hub",
                "operator": "Jio-bp pulse",
                "corridor": "Mumbai → Pune Expressway",
                "lat": 18.83737,
                "lon": 73.28567,
                "km_from_origin": 60.8,
                "geofence_radius_m": 260.0,
                "app_name": "Jio-bp pulse / Direct UPI",
                "tariff_inr_per_kwh": 24.0,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-02-C1", "connector_type": "CCS2", "rated_kw": 120.0},
                    {"connector_id": "ST-02-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                ],
            },
            {
                "station_id": "ST-03",
                "name": "Lonavala Hilltop Plaza",
                "operator": "LocalCharge",
                "corridor": "Mumbai → Pune Expressway",
                "lat": 18.75534,
                "lon": 73.39973,
                "km_from_origin": 81.2,
                "geofence_radius_m": 260.0,
                "app_name": "LocalCharge Wallet",
                "tariff_inr_per_kwh": 21.5,
                "min_wallet_preload_inr": 500.0,
                "supports_upi_roaming": False,
                "connectors": [
                    {"connector_id": "ST-03-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-03-C2", "connector_type": "CCS2", "rated_kw": 30.0},
                ],
            },
            {
                "station_id": "ST-04",
                "name": "Talegaon Expressway FastHub",
                "operator": "Statiq",
                "corridor": "Mumbai → Pune Expressway",
                "lat": 18.73722,
                "lon": 73.63890,
                "km_from_origin": 108.7,
                "geofence_radius_m": 250.0,
                "app_name": "Statiq App",
                "tariff_inr_per_kwh": 18.5,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-04-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-04-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                ],
            },
            {
                "station_id": "ST-05",
                "name": "Wakad Bridge Gateway",
                "operator": "ChargeZone",
                "corridor": "Mumbai → Pune Expressway",
                "lat": 18.59205,
                "lon": 73.75756,
                "km_from_origin": 130.5,
                "geofence_radius_m": 250.0,
                "app_name": "ChargeZone / OCPI Pass",
                "tariff_inr_per_kwh": 22.0,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-05-C1", "connector_type": "CCS2", "rated_kw": 120.0},
                    {"connector_id": "ST-05-C2", "connector_type": "Type-2", "rated_kw": 22.0},
                ],
            },
        ],
    },
    "delhi-jaipur": {
        "corridor_id": "delhi-jaipur",
        "origin": "Delhi",
        "destination": "Jaipur",
        "origin_lat": 28.6139,
        "origin_lon": 77.2090,
        "dest_lat": 26.9124,
        "dest_lon": 75.7873,
        "distance_km": 284.9,
        "stations": [
            {
                "station_id": "ST-01",
                "name": "Sector 89 Expy SuperBay",
                "operator": "Statiq",
                "corridor": "Delhi → Jaipur NH-48",
                "lat": 28.42659,
                "lon": 76.94255,
                "km_from_origin": 40.0,
                "geofence_radius_m": 260.0,
                "app_name": "Statiq App",
                "tariff_inr_per_kwh": 18.0,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-01-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-01-C2", "connector_type": "CCS2", "rated_kw": 120.0},
                ],
            },
            {
                "station_id": "ST-02",
                "name": "Rewari NH48 Midway Hub",
                "operator": "HighwayGrid Local",
                "corridor": "Delhi → Jaipur NH-48",
                "lat": 28.15958,
                "lon": 76.68453,
                "km_from_origin": 94.2,
                "geofence_radius_m": 260.0,
                "app_name": "HighwayGrid Wallet App",
                "tariff_inr_per_kwh": 21.0,
                "min_wallet_preload_inr": 500.0,
                "supports_upi_roaming": False,
                "connectors": [
                    {"connector_id": "ST-02-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-02-C2", "connector_type": "CCS2", "rated_kw": 30.0},
                ],
            },
            {
                "station_id": "ST-03",
                "name": "Neemrana Fort Plaza",
                "operator": "ChargeZone",
                "corridor": "Delhi → Jaipur NH-48",
                "lat": 27.98804,
                "lon": 76.39256,
                "km_from_origin": 129.1,
                "geofence_radius_m": 280.0,
                "app_name": "ChargeZone / OCPI Pass",
                "tariff_inr_per_kwh": 22.0,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-03-C1", "connector_type": "CCS2", "rated_kw": 120.0},
                    {"connector_id": "ST-03-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                ],
            },
            {
                "station_id": "ST-04",
                "name": "Behror Midway FastHub",
                "operator": "Jio-bp pulse",
                "corridor": "Delhi → Jaipur NH-48",
                "lat": 27.89572,
                "lon": 76.29781,
                "km_from_origin": 142.9,
                "geofence_radius_m": 280.0,
                "app_name": "Jio-bp pulse / Direct UPI",
                "tariff_inr_per_kwh": 24.0,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-04-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-04-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                ],
            },
            {
                "station_id": "ST-05",
                "name": "Jaipur Amer Road Hub",
                "operator": "Tata Power",
                "corridor": "Delhi → Jaipur NH-48",
                "lat": 26.97355,
                "lon": 75.87167,
                "km_from_origin": 262.4,
                "geofence_radius_m": 260.0,
                "app_name": "Tata Power EZ Charge",
                "tariff_inr_per_kwh": 23.0,
                "min_wallet_preload_inr": 250.0,
                "supports_upi_roaming": False,
                "connectors": [
                    {"connector_id": "ST-05-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-05-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                ],
            },
        ],
    },
    "bengaluru-metro": {
        "corridor_id": "bengaluru-metro",
        "origin": "Electronic City",
        "destination": "Hebbal",
        "origin_lat": 12.8452,
        "origin_lon": 77.6602,
        "dest_lat": 13.0358,
        "dest_lon": 77.5970,
        "distance_km": 28.6,
        "stations": [
            {
                "station_id": "ST-01",
                "name": "Silk Board Junction Hub",
                "operator": "HighwayGrid Local",
                "corridor": "Bengaluru ORR Corridor",
                "lat": 12.91711,
                "lon": 77.62279,
                "km_from_origin": 10.1,
                "geofence_radius_m": 280.0,
                "app_name": "HighwayGrid Wallet App",
                "tariff_inr_per_kwh": 21.0,
                "min_wallet_preload_inr": 500.0,
                "supports_upi_roaming": False,
                "connectors": [
                    {"connector_id": "ST-01-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-01-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-01-C3", "connector_type": "Type-2", "rated_kw": 22.0},
                ],
            },
            {
                "station_id": "ST-02",
                "name": "Koramangala Dairy Plaza",
                "operator": "Statiq",
                "corridor": "Bengaluru ORR Corridor",
                "lat": 12.93560,
                "lon": 77.61418,
                "km_from_origin": 12.2,
                "geofence_radius_m": 250.0,
                "app_name": "Statiq App",
                "tariff_inr_per_kwh": 18.5,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-02-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-02-C2", "connector_type": "CCS2", "rated_kw": 120.0},
                ],
            },
            {
                "station_id": "ST-03",
                "name": "Mekhri Circle FastHub",
                "operator": "ChargeZone",
                "corridor": "Bengaluru ORR Corridor",
                "lat": 13.01972,
                "lon": 77.58400,
                "km_from_origin": 25.0,
                "geofence_radius_m": 250.0,
                "app_name": "ChargeZone / OCPI Pass",
                "tariff_inr_per_kwh": 22.0,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-03-C1", "connector_type": "CCS2", "rated_kw": 120.0},
                    {"connector_id": "ST-03-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                ],
            },
            {
                "station_id": "ST-04",
                "name": "Electronic City Phase-1 Depot",
                "operator": "Tata Power",
                "corridor": "Bengaluru ORR Corridor",
                "lat": 12.84520,
                "lon": 77.66020,
                "km_from_origin": 0.0,
                "geofence_radius_m": 300.0,
                "app_name": "Tata Power EZ Charge",
                "tariff_inr_per_kwh": 23.5,
                "min_wallet_preload_inr": 250.0,
                "supports_upi_roaming": False,
                "connectors": [
                    {"connector_id": "ST-04-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-04-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-04-C3", "connector_type": "CCS2", "rated_kw": 30.0},
                ],
            },
            {
                "station_id": "ST-05",
                "name": "Singasandra Hosur Rd Hub",
                "operator": "Jio-bp pulse",
                "corridor": "Bengaluru ORR Corridor",
                "lat": 12.88020,
                "lon": 77.64532,
                "km_from_origin": 5.3,
                "geofence_radius_m": 280.0,
                "app_name": "Jio-bp pulse / Direct UPI",
                "tariff_inr_per_kwh": 24.0,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-05-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-05-C2", "connector_type": "CCS2", "rated_kw": 120.0},
                ],
            },
            {
                "station_id": "ST-06",
                "name": "Lalbagh Ashoka Pillar Bay",
                "operator": "Statiq",
                "corridor": "Bengaluru ORR Corridor",
                "lat": 12.95203,
                "lon": 77.58907,
                "km_from_origin": 15.8,
                "geofence_radius_m": 260.0,
                "app_name": "Statiq App",
                "tariff_inr_per_kwh": 19.0,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-06-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-06-C2", "connector_type": "Type-2", "rated_kw": 22.0},
                ],
            },
            {
                "station_id": "ST-07",
                "name": "MG Road Trinity Point",
                "operator": "Tata Power",
                "corridor": "Bengaluru ORR Corridor",
                "lat": 12.97562,
                "lon": 77.60610,
                "km_from_origin": 20.8,
                "geofence_radius_m": 240.0,
                "app_name": "Tata Power EZ Charge",
                "tariff_inr_per_kwh": 23.0,
                "min_wallet_preload_inr": 250.0,
                "supports_upi_roaming": False,
                "connectors": [
                    {"connector_id": "ST-07-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                    {"connector_id": "ST-07-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                ],
            },
            {
                "station_id": "ST-08",
                "name": "Hebbal Flyover Express",
                "operator": "ChargeZone",
                "corridor": "Bengaluru ORR Corridor",
                "lat": 13.03657,
                "lon": 77.58933,
                "km_from_origin": 39.0,
                "geofence_radius_m": 300.0,
                "app_name": "ChargeZone / OCPI Pass",
                "tariff_inr_per_kwh": 22.0,
                "min_wallet_preload_inr": 0.0,
                "supports_upi_roaming": True,
                "connectors": [
                    {"connector_id": "ST-08-C1", "connector_type": "CCS2", "rated_kw": 120.0},
                    {"connector_id": "ST-08-C2", "connector_type": "CCS2", "rated_kw": 60.0},
                ],
            },
        ],
    },
}

# Backwards-compatible exports for scripts/tests
STATIONS = PRESET_CORRIDORS["bengaluru-metro"]["stations"]

CPO_TEMPLATES = [
    ("Statiq", "Statiq App", 18.5, 0.0, True),
    ("HighwayGrid Local", "HighwayGrid Wallet App", 21.0, 500.0, False),
    ("ChargeZone", "ChargeZone / OCPI Pass", 22.0, 0.0, True),
    ("Tata Power", "Tata Power EZ Charge", 23.5, 250.0, False),
    ("Jio-bp pulse", "Jio-bp pulse / Direct UPI", 24.0, 0.0, True),
]


AMENITIES_POOL: list[list[str]] = [
    ["Food Court", "Clean Restrooms", "24x7 Security"],
    ["Highway Dhaba", "Restrooms", "Chai & Coffee"],
    ["Cafe & Snacks", "Restrooms", "Covered Bay"],
    ["Expressway Mall", "Restrooms", "ATM & Wi-Fi"],
    ["Family Dining", "Clean Restrooms", "Air Pump"],
]

CORRIDOR_CONDITIONS: dict[str, dict[str, Any]] = {
    "pune-jalgaon": {
        "avg_speed_kph": 64.0,
        "traffic_level": "CLEAR",
        "road_condition": "NH-753F SMOOTH HIGHWAY",
        "delay_min": 0.0,
        "range_factor": 1.0,
        "weather": "Clear",
    },
    "mumbai-pune": {
        "avg_speed_kph": 54.0,
        "traffic_level": "MODERATE",
        "road_condition": "EXPRESSWAY GHAT CLIMB",
        "delay_min": 12.0,
        "range_factor": 0.94,
        "weather": "Partly Cloudy",
    },
    "delhi-jaipur": {
        "avg_speed_kph": 68.0,
        "traffic_level": "CLEAR",
        "road_condition": "NH-48 SIX-LANE HIGHWAY",
        "delay_min": 0.0,
        "range_factor": 1.0,
        "weather": "Clear",
    },
    "bengaluru-metro": {
        "avg_speed_kph": 32.0,
        "traffic_level": "MODERATE",
        "road_condition": "ORR METRO TRAFFIC",
        "delay_min": 15.0,
        "range_factor": 0.96,
        "weather": "Pleasant 24°C",
    },
}


def _enrich_corridor(corridor: dict[str, Any]) -> dict[str, Any]:
    """Attach highway/metro amenities and default live road condition profile."""
    cid = corridor["corridor_id"]
    enriched_stations = []
    for idx, st in enumerate(corridor["stations"]):
        copy_st = dict(st)
        if not copy_st.get("amenities"):
            copy_st["amenities"] = list(AMENITIES_POOL[idx % len(AMENITIES_POOL)])
        enriched_stations.append(copy_st)
    conditions = dict(
        CORRIDOR_CONDITIONS.get(
            cid,
            {
                "avg_speed_kph": 60.0,
                "traffic_level": "MODERATE",
                "road_condition": "INTERCITY HIGHWAY",
                "delay_min": 5.0,
                "range_factor": 0.98,
                "weather": "Clear",
            },
        )
    )
    conditions["corridor"] = f"{corridor['origin']} → {corridor['destination']}"
    return {**corridor, "stations": enriched_stations, "conditions": conditions}


def _city_coords(name: str, salt: int = 0) -> tuple[float, float]:
    key = name.strip().lower()
    bare = (
        key.replace(", india", "")
        .replace(", maharashtra", "")
        .replace(", karnataka", "")
        .replace(", rajasthan", "")
        .replace(", delhi", "")
        .strip()
    )
    if bare in CITY_COORDS and "," not in bare:
        return CITY_COORDS[bare]
    if key in CITY_COORDS:
        return CITY_COORDS[key]
    # Exact geocoded fallback for any non-preset Indian locality/city
    from chargeproof_engine.routing import geocode_nominatim

    geo = geocode_nominatim(name)
    if geo:
        return (round(float(geo["lat"]), 5), round(float(geo["lon"]), 5))
    h = sum(ord(ch) * (i + 1) for i, ch in enumerate(key or "route")) + salt * 37
    lat = 18.4 + (h % 60) * 0.05
    lon = 73.2 + ((h // 7) % 60) * 0.05
    return (round(lat, 4), round(lon, 4))


def _polyline_cum_distances(poly: list[list[float]]) -> list[float]:
    cum = [0.0]
    for i in range(1, len(poly)):
        cum.append(cum[-1] + _haversine_km(poly[i - 1][0], poly[i - 1][1], poly[i][0], poly[i][1]))
    return cum


def resolve_corridor(
    corridor_id: str | None = None,
    origin: str | None = None,
    destination: str | None = None,
    origin_coords: tuple[float, float] | None = None,
    dest_coords: tuple[float, float] | None = None,
    route_polyline: list[list[float]] | None = None,
) -> dict[str, Any]:
    """Return a preset corridor or synthesize an on-route Indian EV corridor between A and B."""
    if corridor_id and corridor_id in PRESET_CORRIDORS and origin_coords is None and dest_coords is None:
        return _enrich_corridor(PRESET_CORRIDORS[corridor_id])

    if origin and destination:
        o_clean = origin.strip().title() if "My Location" not in origin and "GPS" not in origin else origin.strip()
        d_clean = destination.strip().title()
        slug = f"{o_clean.lower()}-{d_clean.lower()}"
        if origin_coords is None and dest_coords is None:
            for pid, cdata in PRESET_CORRIDORS.items():
                if pid == slug or (
                    cdata["origin"].lower() == o_clean.lower()
                    and cdata["destination"].lower() == d_clean.lower()
                ):
                    return _enrich_corridor(cdata)

        olat, olon = origin_coords if origin_coords is not None else _city_coords(origin, 1)
        dlat, dlon = dest_coords if dest_coords is not None else _city_coords(destination, 2)
        if abs(olat - dlat) < 1e-4 and abs(olon - dlon) < 1e-4:
            dlat += 0.01
            dlon += 0.01

        from chargeproof_engine.routing import point_to_polyline_metrics, reverse_highway_stop_name

        cum_dists = _polyline_cum_distances(route_polyline) if route_polyline and len(route_polyline) >= 2 else []
        dist_km = (
            round(cum_dists[-1], 1)
            if cum_dists and cum_dists[-1] > 0.5
            else max(2.0, round(_haversine_km(olat, olon, dlat, dlon) * 1.22, 1))
        )

        # First anchor any verified preset EV hubs that naturally lie right along the route (<= 2.5 km detour)
        stations: list[dict[str, Any]] = []
        used_names: set[str] = set()
        if route_polyline and len(route_polyline) >= 4:
            seen_pos: list[tuple[float, float]] = []
            for pdata in PRESET_CORRIDORS.values():
                for st in pdata["stations"]:
                    det_km, along_km = point_to_polyline_metrics(st["lat"], st["lon"], route_polyline)
                    if det_km <= 2.5 and 3.0 <= along_km <= max(4.0, dist_km - 3.0):
                        if any(_haversine_km(st["lat"], st["lon"], a, b) < max(5.0, dist_km * 0.10) for a, b in seen_pos):
                            continue
                        seen_pos.append((st["lat"], st["lon"]))
                        copy_st = dict(st)
                        copy_st["km_from_origin"] = along_km
                        copy_st["corridor"] = f"{o_clean} → {d_clean} Route"
                        stations.append(copy_st)
                        used_names.add(st["name"])
            stations.sort(key=lambda s: s["km_from_origin"])
            for idx, st in enumerate(stations[:6]):
                sid = f"ST-0{idx + 1}"
                st["station_id"] = sid
                st["connectors"] = [
                    {**c, "connector_id": f"{sid}-C{cidx + 1}"}
                    for cidx, c in enumerate(st["connectors"])
                ]
            stations = stations[:6]

        # Fill remaining corridor segments strictly on the actual road polyline (no synthetic sideways offset!)
        fracs = [0.16, 0.34, 0.54, 0.74, 0.90]
        if len(stations) < 3:
            stations = []
            for idx, frac in enumerate(fracs):
                op, app_name, rate, preload, upi = CPO_TEMPLATES[idx % len(CPO_TEMPLATES)]
                target_km = dist_km * frac
                if route_polyline and cum_dists:
                    pidx = min(range(len(cum_dists)), key=lambda i: abs(cum_dists[i] - target_km))
                    lat = round(route_polyline[pidx][0], 5)
                    lon = round(route_polyline[pidx][1], 5)
                    km_orig = round(cum_dists[pidx], 1)
                else:
                    lat = round(olat + (dlat - olat) * frac, 5)
                    lon = round(olon + (dlon - olon) * frac, 5)
                    km_orig = round(target_km, 1)
                spot = reverse_highway_stop_name(lat, lon)
                if spot and spot not in used_names:
                    used_names.add(spot)
                    st_name = f"{spot} Highway Hub"
                else:
                    st_name = f"{o_clean.split(',')[0]}–{d_clean.split(',')[0]} Km-{int(km_orig)} Hub"
                sid = f"ST-0{idx + 1}"
                stations.append(
                    {
                        "station_id": sid,
                        "name": st_name,
                        "operator": op,
                        "corridor": f"{o_clean} → {d_clean} Highway",
                        "lat": lat,
                        "lon": lon,
                        "km_from_origin": km_orig,
                        "geofence_radius_m": 280.0,
                        "app_name": app_name,
                        "tariff_inr_per_kwh": rate,
                        "min_wallet_preload_inr": preload,
                        "supports_upi_roaming": upi,
                        "amenities": list(AMENITIES_POOL[idx % len(AMENITIES_POOL)]),
                        "connectors": [
                            {"connector_id": f"{sid}-C1", "connector_type": "CCS2", "rated_kw": 60.0},
                            {"connector_id": f"{sid}-C2", "connector_type": "CCS2", "rated_kw": 120.0 if idx % 2 == 0 else 60.0},
                        ],
                    }
                )
        return _enrich_corridor(
            {
                "corridor_id": slug,
                "origin": o_clean,
                "destination": d_clean,
                "origin_lat": olat,
                "origin_lon": olon,
                "dest_lat": dlat,
                "dest_lon": dlon,
                "distance_km": dist_km,
                "stations": stations,
            }
        )

    return _enrich_corridor(PRESET_CORRIDORS["pune-jalgaon"])


def build_vehicles_for_corridor(corridor: dict[str, Any]) -> list[dict[str, Any]]:
    """Generate active EVs traversing the chosen corridor."""
    stations = corridor["stations"]
    first = stations[0]
    second = stations[min(1, len(stations) - 1)]
    third = stations[min(2, len(stations) - 1)]
    olat, olon = corridor["origin_lat"], corridor["origin_lon"]
    return [
        {
            "vehicle_id": "EV-017",
            "lat": round(olat + (first["lat"] - olat) * 0.45, 5),
            "lon": round(olon + (first["lon"] - olon) * 0.45, 5),
            "speed_kph": 64.0,
            "soc": 21.0,
            "battery_capacity_kwh": 50.0,
            "target_soc": 80.0,
            "vehicle_max_kw": 60.0,
            "planned_station_id": first["station_id"],
            "planned_connector_id": first["connectors"][0]["connector_id"],
            "departure_budget_min": 55.0,
        },
        {
            "vehicle_id": "EV-024",
            "lat": round(first["lat"] + (second["lat"] - first["lat"]) * 0.4, 5),
            "lon": round(first["lon"] + (second["lon"] - first["lon"]) * 0.4, 5),
            "speed_kph": 68.0,
            "soc": 34.0,
            "battery_capacity_kwh": 60.0,
            "target_soc": 80.0,
            "vehicle_max_kw": 60.0,
            "planned_station_id": second["station_id"],
            "planned_connector_id": second["connectors"][0]["connector_id"],
            "departure_budget_min": 55.0,
        },
        {
            "vehicle_id": "EV-031",
            "lat": round(second["lat"] + (third["lat"] - second["lat"]) * 0.5, 5),
            "lon": round(second["lon"] + (third["lon"] - second["lon"]) * 0.5, 5),
            "speed_kph": 72.0,
            "soc": 28.0,
            "battery_capacity_kwh": 64.0,
            "target_soc": 80.0,
            "vehicle_max_kw": 80.0,
            "planned_station_id": third["station_id"],
            "planned_connector_id": third["connectors"][0]["connector_id"],
            "departure_budget_min": 50.0,
        },
    ]


FLEET_VEHICLES = build_vehicles_for_corridor(PRESET_CORRIDORS["bengaluru-metro"])
