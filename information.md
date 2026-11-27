# ChargeProof – Powered by Condense: Complete Technical, Architectural, Hackathon & Source Code Compendium

> **"Chargers lie. Your fleet's vehicles know the truth. Stream it."**  
> **Competition:** Configure 2026 — Condense × Bosch Mobility Platforms & Solutions  
> **Track:** Track 4 — EV Battery & Charging Intelligence / Track 9 — Connected Mobility  
> **Product:** ChargeProof — EV Charger Liveware and Trip Planner  
> **License:** MIT License ([LICENSE](LICENSE))  
> **Total Inspected Core Source Code Documented Below:** 10,168 lines across 26 modules (`chargeproof_engine/`, `backend/`, `simulator/`, `tests/`, `frontend/`)

---

## Table of Contents

1. [What We Are Competing For: Configure 2026 Hackathon Overview & Strategy](#1-what-we-are-competing-for-configure-2026-hackathon-overview--strategy)
2. [Official Condense Workspace Guardrails & Compliance Rules](#2-official-condense-workspace-guardrails--compliance-rules)
3. [Complete Problem Statement (A → C → B Root-Cause Framework)](#3-complete-problem-statement-a--c--b-root-cause-framework)
4. [What We Focus On, Prior-Art Differentiation & Scope Boundaries](#4-what-we-focus-on-prior-art-differentiation--scope-boundaries)
5. [Everything About Zeliot Condense & Our End-to-End Streaming Pipeline](#5-everything-about-zeliot-condense--our-end-to-end-streaming-pipeline)
6. [Canonical Condense Event Schemas & Topic Contracts](#6-canonical-condense-event-schemas--topic-contracts)
7. [Core Intelligence & Streaming Mathematics (`chargeproof_engine`)](#7-core-intelligence--streaming-mathematics-chargeproof_engine)
8. [High-Accuracy Mapping, Road Routing & Spatial Pin Precision Architecture](#8-high-accuracy-mapping-road-routing--spatial-pin-precision-architecture)
9. [Complete Information Technology (IT) & Tech Stack Specification](#9-complete-information-technology-it--tech-stack-specification)
10. [Frontend Experience, Indian 4W EV Catalogue & Anti-Spam Notification Design](#10-frontend-experience-indian-4w-ev-catalogue--anti-spam-notification-design)
11. [Simulated 200-Trip Evaluation Benchmark & Honest Limitations](#11-simulated-evaluation-benchmark--honest-limitations)
12. [Step-by-Step Condense Core v3.0.0 Deployment & Demo Choreography Runbook](#12-step-by-step-condense-core-v300-deployment--demo-choreography-runbook)
13. [Full Source Code Reference: Condense Streaming Engine (`chargeproof_engine/`)](#13-full-source-code-reference-condense-streaming-engine-chargeproof_engine)
14. [Full Source Code Reference: FastAPI Bridge & SQLite Persistence (`backend/`)](#14-full-source-code-reference-fastapi-bridge--sqlite-persistence-backend)
15. [Full Source Code Reference: Telemetry Simulator & Verified Indian Highway Topology (`simulator/`)](#15-full-source-code-reference-telemetry-simulator--verified-indian-highway-topology-simulator)
16. [Full Source Code Reference: Automated Verification Suite (`tests/`)](#16-full-source-code-reference-automated-verification-suite-tests)
17. [Full Source Code Reference: Next.js 16 / React 19 Mission Control Frontend (`frontend/`)](#17-full-source-code-reference-nextjs-16--react-19-mission-control-frontend-frontend)

---

## 1. What We Are Competing For: Configure 2026 Hackathon Overview & Strategy

### 1.1 Hackathon Mission
We are competing in **Configure 2026 (Condense Hackathon)**, presented on **Zeliot Condense** alongside **Bosch Mobility Platforms & Solutions** context (as documented in `DATA.md` and `README.md`).  
The core competition challenge is to build a **real-time mobility solution** within a 48-hour build window where **Condense acts as an active, continuous event-decision backbone**—not merely a passive pipe that forwards raw messages onto a UI chart.

As evaluated in our competition shortlist matrix (`DATA.md`), **ChargeProof** scored **29 / 30** across the six core hackathon rubric dimensions:

| Evaluation Criterion | ChargeProof Score (/5) | Why ChargeProof Excels Here |
|---|---:|---|
| **Novelty** | 4.5 | Shifts trust verification from charger self-reports (which overestimate uptime) to **vehicle-side BMS session physics** + multi-source fusion. |
| **Kafka / Condense Fit** | 5.0 | An en-route low-SoC EV driver needs truth within seconds (`~2.1 ms` per event in-stream); batch analytics reroutes drivers only after they strand. |
| **40–48 Hour Buildability** | 4.5 | Pure Python stdlib streaming core (`chargeproof_engine/`) + rule-based physics thresholds + FastAPI/Next.js live console. |
| **Judge-Legible Demo ("Wow")** | 5.0 | Live side-by-side split view: legacy apps send `EV-017` (19% SoC) into a ghost charger (`ST-01-C1`), while ChargeProof detects the 0-kW BMS abort + stale heartbeat and dynamically reroutes `EV-017`. |
| **Starter Kit & Data Alignment** | 5.0 | Simulates OCPP charger heartbeats, status updates, sessions, meter values, vehicle telemetry, gateway health, and driver check-ins cleanly in a sandbox. |
| **Bosch / India / Mobility Narrative** | 5.0 | Directly addresses Indian highway & metro EV adoption pain points, UPI vs. closed wallet lock-in, and real Indian 4W EV models (`45` models, `72` variants). |

### 1.2 Why Condense Is Central to Winning
Per project design notes (`DATA.md` & `docs/CONDENSE_SETUP.md`), **Condense represents a 30% core judging criterion**. Judges explicitly look for pipelines that transform messy, duplicated, out-of-order streaming mobility events into structured, actionable state—avoiding trivial pass-through demos.

ChargeProof uses Condense's full streaming lifecycle:
1. **HTTP Input (Webhook Stream Connector)** ingests heterogeneous OCPP hardware, BMS vehicle, CPO payment gateway, driver check-in, and corridor traffic streams.
2. **Shift-Left Filtering & Deduplication (`Data Utility` + Python Core)** drops malformed payloads (`INVALID_SCHEMA`), discards retried duplicates (`Seen ID` LRU cache), and protects per-signal state from delayed/out-of-order packets (`event_ts` vs. `ingest_ts`).
3. **Condense Geofencing (`240–300 m` hub boundaries)** triggers station entry/exit state alongside highway proximity tracking.
4. **Condense Custom Transformation Framework (`chargeproof_engine/condense_transform.py`)** runs deterministic multi-source sensor fusion, Bayesian charge-start reliability smoothing, 6-state truth reconstruction, energy-window feasibility math, ₹ tariff/GST quoting, and edge-triggered alert suppression.
5. **HTTP Output Connector** pushes `CONNECTOR_READINESS`, `VEHICLE_DECISION`, `OPERATIONAL_ALERT`, `PROXIMITY_ALERT`, and `CORRIDOR_CONDITIONS` downstream to our live Mission Control dashboard and Google Maps navigation handoff.

---

## 2. Official Condense Workspace Guardrails & Compliance Rules

Strictly enforced rules from `docs/CONDENSE_SETUP.md` (Official Rulebook v1.1 Aligned) and hackathon guidelines (`DATA.md`):

| Rule / Constraint | Exact Requirement | How ChargeProof Complies |
|---|---|---|
| **Connector Cap (Sec. 7 & 16)** | **Maximum 10 connectors** in the Condense workspace (exceeding 10 risks disqualification). | ChargeProof requires **only 2 active connectors** (1 HTTP Input + 1 HTTP Output; optional Data Simulator test makes ≤3). |
| **Team Prefix ACL (Sec. 7)** | Every Kafka topic and consumer group **must** start with the assigned team prefix (`<team-prefix>.<topic>`). | All architecture guides and runbooks strictly scope topics as `<team-prefix>.telemetry-raw`, `<team-prefix>.telemetry-clean`, `<team-prefix>.decisions-live`, `<team-prefix>.alerts-ops`. |
| **3-Hour Draft Auto-Delete (Sec. 7)** | Applications left in draft with >3 hours of inactivity are automatically deleted by the platform. | Commit transforms to Git cleanly and Build → Publish → Deploy inside Condense IDE promptly. |
| **48-Hour Build Window (Sec. 17)** | Backend & pipeline work for final judging must be built/deployed during **Sat 28 Nov 12:00 AM IST – Sun 29 Nov 11:59 PM IST** (prior frontend allowed if disclosed). | Keep local code modular, deploy/publish final Condense Custom Transform & connectors inside the official window, and disclose tools cleanly. |
| **Sandbox Safety & Simulated Scope** | Must run purely on synthetic or licensed telemetry; zero touching of physical chargers, vehicles, or live CPO production APIs. | All OCPP heartbeats, BMS curves, and 200-trip evaluations are generated synthetically by `simulator/sim.py` and `chargeproof_engine/evaluation.py`, clearly labeled simulated in UI & docs. |
| **Secret Hygiene** | Never commit API keys, webhook tokens, or tile keys into Git. | Keys reside exclusively in `.env.local` (gitignored) or Condense IDE runtime environment variables (`CHARGEPROOF_WEBHOOK_TOKEN`). |

---

## 3. Complete Problem Statement (A → C → B Root-Cause Framework)

### 3.1 The Real-World Indian & Global EV Infrastructure Context
Electric vehicle adoption is expanding rapidly across India—spanning personal hatchback/SUV adoption (Tata.ev, MG, Mahindra BE/XEV, Hyundai, Kia, BYD, BMW, Mercedes-Benz) and intercity corridors such as **Mumbai → Pune**, **Pune → Jalgaon**, and **Delhi → Jaipur**. According to internal research documented in `DATA.md`:
- India crossed **26,000–29,000 public charging stations** (470% growth since 2022), yet reliability lags badly behind vehicle growth.
- Roughly **4 in 10 EV drivers** have abandoned a charging session mid-journey due to broken, unreachable, or mis-billed stalls, and **73% of owners** have experienced at least one failed charging attempt.
- Industry reliability audits cited in `DATA.md` highlight that DC fast chargers can experience ~40% downtime, average network uptime sits around **55–60%** (versus **97–98%** in mature markets), and a **19M-datapoint report** found software **"consistently overestimates uptime,"** with **>10% of online-marked chargers failing test charges**.
- Surveyed drivers estimated that a charger labeled "available" works only **58.6%** of the time, while driver satisfaction rises **2.4×** when informed of charger failure *before* arriving on site.

### 3.2 The A → C → B Root-Cause Diagnosis

| Layer | Description | Real-World Manifestation |
|---|---|---|
| **A — Existing System** | Public EV charging apps, CPO OCPP/OCPI backends, navigation route planners, and connected EV BMS telemetry. | Thousands of stations advertise `AVAILABLE` / `ONLINE` status via periodic OCPP notifications and require fragmented regional wallet apps. |
| **C — Visible Pain** | **Stranded arrivals, ghost chargers, wasted detours, hidden wallet lock-in, and broken map pins.** | 1. **Ghost Chargers:** App says `AVAILABLE`, driver arrives at 19% SoC and finds dead hardware or a 0-kW BMS handshake abort.<br>2. **Silent Power Derating:** Nominal `60 kW` or `120 kW` charger stealthily throttles to `11–18 kW` due to overheating/cabinet sharing.<br>3. **App & Wallet Fragmentation:** Charger works electrically, but the CPO payment server is `DOWN`, QR code is broken, or the app traps ₹250–₹500 minimum preload wallet balance.<br>4. **Forced Highway Detours & Pin Errors:** Naive EV planners force unnecessary kilometers-long detours into side towns or snap suburb names like `"Kharadi, Pune"` to generic city centers (`9.6 km` off) or rural district centroids (`18.7 km` off). |
| **B — Hidden Root Cause (What ChargeProof Solves)** | **Unilateral, self-reported OCPP status + ephemeral, discarded vehicle-side charging evidence.** | Charger status comes from the charger itself, which fails silently when communication stalls or contactors degrade. Meanwhile, every EV that plugs in observes **ground-truth BMS power physics** (`bms_requested_kw` vs. `bms_received_kw`, `ZERO_POWER`, `HANDSHAKE_FAIL`, thermal derating), CPO gateway responsiveness, and physical bay accessibility—yet that evidence **evaporates** instead of becoming a real-time, vehicle-verified streaming truth layer joined with exact arrival-time feasibility. |

### 3.3 Concise Submission Problem Statement
> **Build a real-time Condense streaming pipeline and driver/operator planner that fuses charger OCPP telemetry, connected vehicle BMS charging-curve outcomes, CPO payment gateway/tariff status, and driver bay check-ins into a continuous 6-State Connector Truth Ledger—scoring arrival-time energy feasibility (`E_deliverable / E_required`), estimating transparent `₹` fares & wallet lock-in risk, keeping user routes unmodified unless stops are explicitly chosen, delivering accurate OpenStreetMap/OSRM road coordinates, and dynamically rerouting en-route vehicles before they arrive at a dead or derated charger.**

---

## 4. What We Focus On, Prior-Art Differentiation & Scope Boundaries

### 4.1 Four Strategic Focus Pillars
1. **Truth Comes From 4 Corroborated Streams (Not Just 1):** Never declare a stall usable solely because OCPP `STATUS_NOTIFICATION == "AVAILABLE"`. Fuse:
   - **Source 1 — OCPP Hardware Telemetry:** Heartbeats, status transitions, fault codes, real-time meter power.
   - **Source 2 — Vehicle BMS Physics:** Exact kW requested vs. received (`delivery_ratio`), handshake aborts, thermal derating plateaus.
   - **Source 3 — CPO App / Payment Gateway & Tariff Ledger:** Server health (`ONLINE`/`DEGRADED`/`DOWN`), `₹/kWh` tariff, `18%` GST calculation, UPI roaming vs. `₹250–₹500` wallet lock-in traps.
   - **Source 4 — Driver Bay Micro-Check-In:** Ground-floor human/fleet confirmation (`WORKING`, `BAY_BLOCKED`, `QR_BROKEN`) valid for `30 min` (`1800 s`).
2. **Zero Forced Detours Unless Explicit (`+ Add to Route`):** Standard EV planners often hijack a highway trip and route 6–15 km off the expressway into a side charger automatically. ChargeProof plans the **clean direct road route first**, displays chargers along the route with true perpendicular detour km & detour minutes, and inserts a stop into the polyline and Google Maps waypoints **only when the driver clicks `+ Add to Route`**.
3. **Sub-Kilometer Mapping & Coordinate Precision:** Fixed every source of 5–18 km pin error: eliminated `CITY_COORDS` substring snapping (`"Kharadi, Pune"` no longer snaps to `"Pune"` center), downranked rural `administrative` Taluka centroids in Nominatim/Photon (`"Jalgaon"` returns city center `21.010, 75.569` instead of `20.842`), raised OSRM polyline fidelity from `260` to `1200` points, eliminated synthetic off-highway station offsets, centered Leaflet pin anchors geometrically (`iconSize` / `iconAnchor`), and added desktop GPS uncertainty warnings + **click-to-pin Start (A) / Destination (B) directly on the map**.
4. **Honest Usability & Indian Context:** Supports **16 EV brands, 45 models, and 72 variants** officially available in India, lists rest-stop amenities (`Food Court`, `Clean Restrooms`, `24x7 Security`, `Chai & Coffee`, etc.) at every pit stop, provides one-click **Google Maps turn-by-turn handoff** with selected pit stops as waypoints (plus optional Uber-style auto handoff modal), persists **SQLite Route History** & **Saved Preferred Stops**, and separates live driver workflow cleanly from **Tab `4. Demo Mode`**.

### 4.2 Prior-Art Differentiation
| Existing Category | Examples | What They Do | Why ChargeProof Is Fundamentally Different |
|---|---|---|---|
| **Static Map / Crowdsourced Finders** | PlugShare / Generic EV Maps | Rely on slow manual check-ins and static OCPP/OCPI feeds; ~32.9% interstate availability visibility cited in `DATA.md`. | Continuous **in-stream multi-source fusion**: correlates real-time OCPP heartbeat decay (`90s/180s/360s`) with automated BMS kW curves and gateway status within milliseconds. |
| **Repair / Field Dispatch Analytics** | ChargerHelp | Technician dispatch and batch reliability analytics for CPO maintenance teams. | **Driver-first arrival-time feasibility & live rerouting** while vehicles are in motion, *plus* grounded operational advisories for CPO engineers. |
| **Basic Availability / Queue Predictors** | Historical occupancy models | Forecast whether a stall will be busy by time of day. | Predicts **electrical & operational viability** (`E_deliverable >= E_required` within the vehicle's actual departure deadline) and flags silent 0-kW / derated traps. |
| **Single-CPO Mobile Wallets** | Individual operator apps | Lock users into ₹250–₹500 preloads and show `AVAILABLE` unconditionally on stale connections. | Multi-network truth ledger exposing **trapped wallet waste** (`₹`), supporting Direct UPI visibility and cross-corridor transparency. |

---

## 5. Everything About Zeliot Condense & Our End-to-End Streaming Pipeline

### 5.1 What Zeliot Condense Provides (`Condense Core v3.0.0`)
**Condense** (built on Apache Kafka, BYOC — Bring Your Own Cloud, running `Release v3.0.0 • Build Nov 2026 • centralindia` in your workspace) is a **mobility-native, real-time data streaming and transformation platform**. Unlike bare-metal Kafka clusters where teams must wire producers, boilerplate deserializers, geofence spatial evaluators, monitoring dashboards, and Python microservices from scratch, Condense integrates:
- **Kafka Management & Team-Prefixed Topics:** Managed Kafka brokers and ACL-isolated team namespaces.
- **Connectors Library:** Prebuilt Input & Output streaming connectors (HTTP Webhook Stream, MQTT, Data Simulator, Databases, Sinks).
- **Prebuilt Mobility Transforms:** Built-in **Data Utility** (schema validation, field filtering, enrichment) and **Geofence** (spatial polygon/radius entry & exit classification).
- **Custom Transformation Framework (CTF):** Browser IDE + Git-linked Python runtime executing user modules exposing `init()`, `transform(record)`, and `cleanup()` natively over Kafka partitions.
- **Applications & ASK VAPR:** Built-in AI workspace copilot (`ASK VAPR`) plus single-click **Build → Publish → Deploy** pipelines.

### 5.2 Complete ChargeProof × Condense Pipeline Architecture

```mermaid
flowchart LR
    SIM["1. Data Producers\nsimulator/sim.py (--mode condense)\nOCPP + Vehicle BMS + CPO Gateway + Driver + Traffic"]
    HTTP_IN["2. Condense HTTP Input\n(Connector #1 — Webhook Stream)"]
    T_RAW[("3. Kafka Topic\n<team-prefix>.telemetry-raw\nPartitioned by connector_id / vehicle_id")]
    UTIL["4a. Condense Data Utility\nDrop missing event_id / invalid event_type\nStandardize ingest_ts"]
    GEO["4b. Condense Geofence\n240-300m Charging Hub Arrival Boundaries\nEmit ENTER / EXIT triggers"]
    T_CLEAN[("5. Kafka Topic\n<team-prefix>.telemetry-clean")]
    CTF["6. Condense Python Custom Transform\nchargeproof_engine.condense_transform\n- Dedup LRU (10,000 IDs) & OOO Watermark\n- 4-Source Truth Fusion & 6-State FSM\n- Bayesian Start Smoothing & BMS EMA\n- Arrival Energy Feasibility & Rerouting\n- Cooldown-Protected Alerts & Proximity"]
    T_OUT[("7. Kafka Topic\n<team-prefix>.decisions-live")]
    HTTP_OUT["8. Condense HTTP Output\n(Connector #2 — POST Webhook)"]
    API["9. FastAPI Live Bridge & SQLite\nbackend/main.py (/api/condense/webhook)\nOSRM/Google Routes + Route History + Audit"]
    UI["10. Next.js 16 Mission Control UI\nCharge Zone Map (CARTO Voyager)\nStation Inspector, Health Ledger, Benchmark, Demo Mode"]

    SIM -->|"HTTPS POST JSON"| HTTP_IN --> T_RAW
    T_RAW --> UTIL --> T_CLEAN
    T_RAW --> GEO --> T_CLEAN
    T_CLEAN --> CTF --> T_OUT --> HTTP_OUT -->|"POST JSON Batch"| API -->|"WebSocket /ws/live"| UI
```

### 5.3 How Each Condense Stage Works Inside ChargeProof

| Stage | Condense Component | Input → Output | Technical Function Executed |
|---|---|---|---|
| **Stage 1: Ingestion** | **HTTP (Input, Stream)** Connector (`Connector #1`) | Simulator JSON → `<team-prefix>.telemetry-raw` | Receives authenticated HTTP `POST` events (`Bearer <token>`) and publishes onto partitioned Kafka topics. |
| **Stage 2: Shift-Left Hygiene** | **Data Utility Transform** + `process_event()` | `<team-prefix>.telemetry-raw` → `<team-prefix>.telemetry-clean` | Rejects malformed events lacking `event_id` or unrecognized `event_type` (`VALID_EVENT_TYPES`), attaches `ingest_ts`, and normalizes ISO-8601 UTC / epoch timestamps (`> 1e12` ms auto-scaled to seconds). |
| **Stage 3: Spatial Triggers** | **Condense Geofence Transform** + internal haversine parity | GPS Telemetry → Station Boundary Events (`240–300 m`) | Tracks `ENTER` / `EXIT` hub arrival transitions and feeds proximity triggers (`PROX_RADIUS_KM = 5.0 km`, hysteresis `8.5 km`). |
| **Stage 4: Stateful Intelligence** | **Condense Python CTF** (`chargeproof_engine/condense_transform.py`) | `<team-prefix>.telemetry-clean` → `<team-prefix>.decisions-live` | Exposes `init()`, `transform(record)`, `cleanup()`. Unwraps Kafka envelope `{"key": ..., "value": ..., "timestamp": ...}` (or raw dict), executes `ChargeProofEngine.process_event()`, drops duplicates (returns `None`), and emits downstream records tagged with `output_type`. |
| **Stage 5: Live Delivery** | **HTTP (Output, Stream)** Connector (`Connector #2`) | `<team-prefix>.decisions-live` → `/api/condense/webhook` | Streams processed `CONNECTOR_READINESS`, `VEHICLE_DECISION`, `OPERATIONAL_ALERT`, `PROXIMITY_ALERT`, and `CORRIDOR_CONDITIONS` objects into `StreamRuntime.apply_condense_webhook()`, logs immutable audit entries into SQLite (`audit_log`), and broadcasts over WebSockets (`/ws/live`). |

---

## 6. Canonical Condense Event Schemas & Topic Contracts

`chargeproof_engine/schemas.py` enforces **10 supported inbound `VALID_EVENT_TYPES`** (`Pure Python stdlib`):

```python
VALID_EVENT_TYPES = frozenset({
    "STATION_CATALOG",
    "HEARTBEAT",
    "STATUS_NOTIFICATION",
    "SESSION_EVENT",
    "METER_VALUES",
    "VEHICLE_BMS_SESSION",
    "VEHICLE_TELEMETRY",
    "CPO_GATEWAY_STATUS",
    "DRIVER_REPORT",
    "CORRIDOR_TRAFFIC",
})
```

### 6.1 Sample Inbound JSON Payloads (`<team-prefix>.telemetry-raw`)

#### A. OCPP Heartbeat & Status Notification (Source 1)
```json
{
  "event_id": "HB-9a14e2b8c1",
  "event_type": "HEARTBEAT",
  "station_id": "ST-01",
  "connector_id": "ST-01-C1",
  "event_ts": "2026-11-28T09:10:00Z",
  "ingest_ts": "2026-11-28T09:10:01Z"
}
```
```json
{
  "event_id": "ST-44c0b81901",
  "event_type": "STATUS_NOTIFICATION",
  "station_id": "ST-01",
  "connector_id": "ST-01-C1",
  "status": "AVAILABLE",
  "fault_code": null,
  "clear_fault": false,
  "event_ts": "2026-11-28T09:15:45Z",
  "ingest_ts": "2026-11-28T09:15:46Z"
}
```

#### B. Connected Vehicle BMS Session Feedback (Source 2 — Ground-Truth Physics)
```json
{
  "event_id": "BMS-0f812ac4d0",
  "event_type": "VEHICLE_BMS_SESSION",
  "vehicle_id": "EV-105",
  "station_id": "ST-01",
  "connector_id": "ST-01-C1",
  "session_id": "SES-FAIL-2",
  "bms_requested_kw": 55.0,
  "bms_received_kw": 0.0,
  "session_outcome": "ZERO_POWER",
  "event_ts": "2026-11-28T09:15:15Z",
  "ingest_ts": "2026-11-28T09:15:16Z"
}
```

#### C. CPO Gateway & Tariff Metadata (Source 3)
```json
{
  "event_id": "GW-77ab9120e4",
  "event_type": "CPO_GATEWAY_STATUS",
  "station_id": "ST-02",
  "app_name": "HighwayGrid Wallet App",
  "tariff_inr_per_kwh": 21.0,
  "min_wallet_preload_inr": 500.0,
  "supports_upi_roaming": false,
  "gateway_status": "DOWN",
  "event_ts": "2026-11-28T09:16:00Z",
  "ingest_ts": "2026-11-28T09:16:01Z"
}
```

#### D. Driver Bay Check-In & En-Route Vehicle Telemetry (Sources 4 & Vehicle)
```json
{
  "event_id": "DRV-1190fa221c",
  "event_type": "DRIVER_REPORT",
  "station_id": "ST-02",
  "connector_id": "ST-02-C1",
  "report_status": "BAY_BLOCKED",
  "note": "ICE truck parked across bay",
  "event_ts": "2026-11-28T09:16:05Z",
  "ingest_ts": "2026-11-28T09:16:06Z"
}
```
```json
{
  "event_id": "VEH-3302b77e12",
  "event_type": "VEHICLE_TELEMETRY",
  "vehicle_id": "EV-017",
  "lat": 18.685,
  "lon": 73.681,
  "speed_kph": 64.0,
  "soc": 19.0,
  "battery_capacity_kwh": 50.0,
  "target_soc": 80.0,
  "vehicle_max_kw": 60.0,
  "planned_station_id": "ST-01",
  "planned_connector_id": "ST-01-C1",
  "eta_minutes": 18.0,
  "departure_budget_min": 55.0,
  "event_ts": "2026-11-28T09:16:10Z",
  "ingest_ts": "2026-11-28T09:16:11Z"
}
```

### 6.2 Downstream Output Contracts (`<team-prefix>.decisions-live` & `/api/condense/webhook`)
`condense_transform.transform(record)` wraps outputs cleanly as Kafka `{key, value}` pairs with `value.output_type` equal to one of:
- `CONNECTOR_READINESS` (full 4-signal verification breakdown, `readiness_score`, `effective_kw`, `truth_state`, `reason_codes`, `diagnostic_summary`, `ops_actions`)
- `VEHICLE_DECISION` (`PROCEED`, `REROUTE`, `HOLD_UNVERIFIED`, `CRITICAL_LOW_SOC`, `energy_required_kwh`, `energy_deliverable_kwh`, `feasibility_ratio`, top-4 `alternatives`)
- `OPERATIONAL_ALERT` (`CRITICAL`, `HIGH`, `MEDIUM`, `INFO` — deduplicated + 180s cooldown)
- `PROXIMITY_ALERT` (`NEARBY` within `5.0 km`, 300s cooldown + 8.5 km exit hysteresis)
- `CORRIDOR_CONDITIONS` (`avg_speed_kph`, `traffic_level`, `road_condition`, `delay_min`, `range_factor`, `weather`)
- `EVENT_ACK` (when catalog/heartbeat updates occur without emitting state changes, preserving observability without alert spam)

---

## 7. Core Intelligence & Streaming Mathematics (`chargeproof_engine`)

### 7.1 Engine Constants (`chargeproof_engine/engine.py`)
- `HEARTBEAT_FRESH_SEC = 90.0` | `HEARTBEAT_STALE_SEC = 180.0` | `HEARTBEAT_DEAD_SEC = 360.0`
- `EVIDENCE_WINDOW_SEC = 1800.0` (30-min rolling window; capped at last `20` session attempts & `12` BMS sessions)
- `ALERT_COOLDOWN_SEC = 180.0` | `PROX_COOLDOWN_SEC = 300.0`
- `PROX_RADIUS_KM = 5.0` | `PROX_HYSTERESIS_KM = 8.5`
- `POWER_DERATE_RATIO = 0.55` (`< 55%` of expected kW triggers `POWER_LIMITED`)
- `BAYESIAN_PRIOR_ALPHA = 2.0`, `BAYESIAN_PRIOR_RATE = 0.85` (prevents a single cold failure from falsely blacklisting a connector)
- `DEDUP_CACHE_MAX = 10_000` (FIFO/LRU bounded `OrderedDict`)
- `EFFICIENCY_KM_PER_KWH = 6.2` | `GST_RATE = 0.18` (18% India GST) | `PETROL_CO2_KG_PER_KM = 0.12`

### 7.2 4-Source Connector Readiness Formula & 6-State Truth FSM

Each connector score $R \in [0, 100]$ combines five normalized sub-signals:

$$R = 100 \times (0.25 F + 0.25 S + 0.20 C + 0.15 P + 0.15 H)$$

Where:
1. **$F$ (OCPP Heartbeat Freshness):** $1.0$ if age $\le 90\text{ s}$; linear decay from $1.0 \to 0.0$ over $(90\text{ s}, 360\text{ s})$; $0.0$ at $\ge 360\text{ s}$; $0.35$ if never seen.
2. **$S$ (Bayesian Start Success Rate):**

   $$S = \frac{\text{ok\_starts} + \alpha \cdot \mu}{\text{total\_attempts} + \alpha}, \quad \alpha = 2.0, \; \mu = 0.85$$

3. **$C$ (Bayesian Session Completion Rate):** Same Bayesian estimator over completed vs. aborted attempts after `last_recovery_ts`.
4. **$P$ (BMS / Meter Power-Delivery Quality):** Weighted EMA over the last 3 BMS sessions (`weights = [0.2, 0.3, 0.5]`, filtering post-fault records). A `ZERO_POWER`/`ABORTED` session drops `P = 0.05` and sets `effective_kw = 0.0`; delivery $< 55\%$ triggers derating capping raw score at `74.0`.
5. **$H$ (Fault-History Health):** Drops to $0.0 \to 0.25$ over a 900s recovery decay window following active faults (`0.85` thereafter, `1.0` when clean).

**Deterministic Safety Caps:**
- `gateway_status == "DOWN"` $\implies R \le 32.0$; `"DEGRADED"` $\implies R \le 58.0$
- `driver_report != "WORKING"` (within 1800s) $\implies R \le 35.0$
- `BMS_POWER_DERATED` / `METER_POWER_DERATED` $\implies R \le 74.0$

**6-State Connector Truth Reconstruction Policy:**

| Truth State | Trigger Condition | Operational Meaning & Routing Action |
|---|---|---|
| `UNAVAILABLE` | `reported_status in {"FAULTED", "UNAVAILABLE"}` | Confirmed down; excluded from routing. |
| `OCCUPIED` | `reported_status == "CHARGING"` or active `session_id` | Scored using `expected_release_min` wait penalty (flipped to `POWER_LIMITED` if BMS shows derating). |
| `AT_RISK` | Recent `<15%` / `0-kW` BMS session, `>=2` failed starts, CPO `gateway == DOWN`, non-working `driver_report`, or `<900s` active fault | Ghost / trap unit (`score` penalty `-80.0` in utility ranking); triggers `CRITICAL` / `HIGH` reroute alert if app claims `AVAILABLE`. |
| `POWER_LIMITED` | Recent BMS session outcome `DERATED` or observed kW EMA $< 55\%$ of rated kW | Allowed only if deliverable energy meets vehicle deadline (`feasibility >= 1.0`). |
| `UNVERIFIED` | Heartbeat missing or $> 180\text{ s}$, gateway degraded, or no recent session corroboration after $90\text{ s}$ | Held from low-SoC priority dispatch (`-20.0` utility offset). |
| `VERIFIED_AVAILABLE` | Passes OCPP heartbeat, BMS power, gateway, and driver checks with $R \ge 60.0$ | Priority dispatch (`+45.0` utility bonus). |

### 7.3 Arrival-Time Energy Feasibility & Utility Optimization

For an approaching EV (`VEHICLE_TELEMETRY`) with battery capacity $C_{\text{kwh}}$, current $\text{SoC}_0$, target $\text{SoC}_t$, max intake power $P_{\text{veh}}$, departure budget $T_{\text{budget}}$, and corridor traffic speed $v_{\text{corridor}}$ / range efficiency multiplier $\rho \in [0.65, 1.15]$:

$$E_{\text{required}} = \max\!\left(1.0,\; C_{\text{kwh}} \cdot \frac{\text{SoC}_t - \text{SoC}_0}{100}\right)$$

$$\text{EstRange}_{\text{km}} = \frac{\text{SoC}_0}{100} \cdot C_{\text{kwh}} \cdot 6.2 \cdot \rho$$

$$T_{\text{avail}} = \max\!\left(0,\; T_{\text{budget}} - \text{ETA}_{\text{min}} - T_{\text{wait}}\right), \qquad E_{\text{deliverable}} = \min(P_{\text{veh}}, P_{\text{eff}}) \cdot \frac{T_{\text{avail}}}{60}$$

$$\text{Feasibility Ratio} = \min\!\left(2.0,\; \frac{E_{\text{deliverable}}}{\max(0.5,\; E_{\text{required}})}\right)$$

Composite ranking utility combines `state_bonus + feasibility_pts + 0.35 * readiness_score + upi_bonus - detour_penalty + reach_penalty` so an operational slow/distant trap cannot outrank a healthy verified connector even if both report `AVAILABLE`.

---

## 8. High-Accuracy Mapping, Road Routing & Spatial Pin Precision Architecture

A major engineering achievement in ChargeProof is eliminating map/coordinate drift across Indian corridors (`chargeproof_engine/routing.py`, `backend/main.py`, `simulator/topology.py`, `frontend/components/RoadMap.tsx`).

### 8.1 Resolving the 5 Sources of Coordinate Drift
1. **Eliminated Substring Snapping:** Removed partial city-name interception (`if city in key`). Typing `"Kharadi, Pune"` now resolves cleanly to `(18.55128, 73.94166)` rather than snapping 9.6 km away to central Pune `(18.5204, 73.8567)`.
2. **Nominatim + Photon Candidate Re-Ranking (`_score_geo_candidate`):** Prioritizes concrete `city`, `town`, `suburb`, `village`, `quarter`, `neighbourhood`, `amenity`, `charging_station`, `railway`, `road` nodes (`+80` score + exact match bonus) over coarse `administrative`/`district`/`county` polygon centroids (`-70`). Example verified live: `"Jalgaon"` resolves to `(21.01007, 75.5696)` (city core) instead of `(20.84288, 75.52612)` (rural Taluka centroid 18.7 km south).
3. **High-Resolution Road Polylines (`1200` Points):** Upgraded `downsample_polyline` from `260` to `1200` points on OSRM `overview=full&geometries=geojson` and Google Routes API v2 (`routes.googleapis.com/directions/v2:computeRoutes`), cutting highway curve smoothing error from ~1.0 km down to `< 0.1 km`.
4. **On-Route Highway Charger Alignment & True Detour Geometry:** Replaced earlier off-road coordinates and artificial perpendicular shifts with OSRM-verified highway plazas (`0.0–0.1 km` detour on Mumbai–Pune Expressway hubs, `0.0 km` on Newase Phata NH-753F replacing an earlier 6.1 km offset, `0.0–0.6 km` across Pune–Jalgaon stations) and real road-vertex reverse naming (`reverse_highway_stop_name`) for arbitrary custom Indian routes.
5. **Exact Geometric Marker Anchors + Interactive Map Pin Refinement:** Replaced `[0, 0]` CSS flex offsets in Leaflet `divIcon` definitions with explicit `iconSize` / `iconAnchor` coordinates (`[24, 24] / [12, 12]` for `A`/`B` markers, `[dotSize, dotSize] / [dotSize/2, dotSize/2]` for charger dots), added low-accuracy desktop Wi-Fi geolocation warnings (`> 350 m`) + dashed radius circles, and added **Pin Start (A) on map** / **Pin Destination (B) on map** interactive click placement via `/api/location/reverse`.

---

## 9. Complete Information Technology (IT) & Tech Stack Specification

| Layer | Technology / Library | Version / Spec (`verified in repo`) | Responsibility |
|---|---|---|---|
| **Streaming Platform** | **Zeliot Condense Core** (Apache Kafka BYOC) | `Release v3.0.0 • Build Nov 2026` | Managed Kafka topics, HTTP Input/Output connectors, Data Utility, Geofence, Python CTF runner, ASK VAPR. |
| **Core Streaming Engine** | **Python (`chargeproof_engine`)** | `Python >= 3.11` (Running `3.12.10`), pure stdlib | Zero external dependencies inside Condense CTF runtime (`schemas.py`, `engine.py`, `condense_transform.py`, `routing.py`, `evaluation.py`). |
| **Backend API & Bridge** | **FastAPI + Uvicorn + Pydantic + HTTPX** | `fastapi>=0.115.0`, `uvicorn[standard]>=0.32.0`, `pydantic>=2.9.0`, `httpx>=0.27.0` | REST endpoints (`/api/state`, `/api/corridor`, `/api/route/stops`, `/api/location/search`, `/api/location/reverse`, `/api/condense/webhook`, `/api/scenario/*`, `/api/evaluate`, `/api/routes/history`, `/api/audit`), live WebSocket (`/ws/live`). |
| **Persistence** | **SQLite 3 (`backend/chargeproof.db`)** | Python stdlib `sqlite3` | Stores `audit_log` (Condense webhook decisions, alerts, proximity records) and deduplicated `route_history` recent trips. |
| **Routing & Geocoding** | **Google Routes v2 & Places New SAR (optional)** / **OSRM + Nominatim + Photon** | Public HTTP JSON + optional user `GOOGLE_MAPS_API_KEY` | Real turn-by-turn road geometry (`overview=full`), search along route (`routes.googleapis.com`, `places.googleapis.com`), ranked geocoding, zoom-16 reverse addresses. |
| **Basemap Tiles** | **CARTO Voyager Basemaps** + **Leaflet** | `leaflet ^1.9.4`, `@types/leaflet ^1.9.23` | Authenticated crisp light-themed Voyager tiles (`NEXT_PUBLIC_CARTO_TILE_KEY` in `frontend/.env.local`) with automatic OSM fallback. |
| **Frontend Framework** | **Next.js (Turbopack / App Router) + React + TypeScript + Tailwind CSS** | `next 16.4.6`, `react 19.3.0`, `tailwindcss 4.3.3`, `typescript ^5` | Real-time Mission Control dashboard with `Inter` & `Plus Jakarta Sans` Google Fonts typography, empty initial driver state, split Tabs `1–4`. |
| **Automated Verification** | **Pytest + ESLint (`eslint-config-next 16.4.6`) + TypeScript Compiler** | `pytest>=8.3.0`, `eslint ^9`, `next build` | `10` Python unit/integration tests covering OOO/dups, EV-017 rerouting, 4-source faults, trip fares, Condense CTF contract, 200-trip benchmark, non-spam proximity, and coordinate accuracy. |

### Complete Backend REST & WebSocket API Map (`backend/main.py`)

| Method & Endpoint | Request / Params | Role |
|---|---|---|
| `GET /api/health` | — | Health check (`status`, active `mode`, active `corridor`, `events_processed`). |
| `GET /api/state` | — | Full serialized `RuntimeState` snapshot (`stations`, `connectors`, `vehicles`, `decisions`, `alerts`, `corridor`, `trip_plan`, `route_geometry`, `route_history`, `benchmark`, `metrics`). |
| `POST /api/corridor` | `CorridorRequest` | Switch preset or geocode any custom A → B route with exact lat/lon, EV battery pack, start SoC, and non-intrusive charger discovery. |
| `POST /api/route/stops` | `RouteStopsRequest` | Explicitly add or remove a station from `selected_stop_ids` (only `+ Add to Route` modifies polyline & Google Maps waypoints). |
| `POST /api/config/gmaps-key` | `GoogleMapsKeyRequest` | Attach runtime Google Maps API key for Routes API v2 & Places Search Along Route. |
| `GET /api/location/search` | `?q=...` | Combined ranked Nominatim + Photon + exact `CITY_COORDS` Indian autocomplete. |
| `GET /api/location/reverse` | `?lat=...&lon=...` | Reverse-geocode GPS / map-picked pin coordinates into suburb/city label. |
| `POST /api/trip/plan` | `TripParamsRequest` | Update SoC, battery kWh, max vehicle kW, target SoC, or preferred station bookmarks. |
| `POST /api/trip/preferences` | `PreferredStopRequest` | Toggle/save star bookmarked chargers (`preferred_station_ids`). |
| `GET /api/routes/history` | `?limit=8` | Retrieve recent deduplicated trips stored in SQLite `route_history`. |
| `POST /api/ingest` | Event dict or `{"events": [...]}` | Direct ingestion endpoint for local simulation or integration scripts. |
| `POST /api/condense/webhook` | Output records / `events` list | Receives live transformed records pushed from Condense HTTP Output Connector. |
| `POST /api/scenario/{name}` | Scenario slug | Injects scripted test scenarios (`ev017_hero`, `inject_fault_st_b`, `gateway_outage`, `power_derate`, `ghost_heartbeat`, `heavy_traffic`, `approach_alerts`, `recovery`, `chaos_dups`, `reset`). |
| `POST /api/sim/toggle` | `{"running": bool}` | Pause/resume periodic background telemetry heartbeats. |
| `POST /api/mode` | `{"mode": "local" \| "condense"}` | Switch dashboard between Local Simulator mode and live Condense Webhook mode. |
| `POST / GET /api/evaluate` | `?trips=200` | Run 200-trip deterministic Monte Carlo comparison (`Baseline App` vs. `ChargeProof`). |
| `GET /api/audit` | `?limit=40` | Query persisted Condense decision/alert audit records from SQLite. |
| `WS /ws/live` | — | Real-time state streaming websocket pushing updates instantaneously to connected clients. |

---

## 10. Frontend Experience, Indian 4W EV Catalogue & Anti-Spam Notification Design

### 10.1 Verified Indian 4-Wheeler EV Catalogue (`frontend/lib/evCatalog.ts`)
Covers **16 manufacturers, 45 models, and 72 distinct battery/power variants** officially sold in India:
- **Tata.ev:** Tiago.ev (19.2 / 24 kWh), Tigor.ev (26 kWh), Punch.ev (25 / 30 / 35 / 40 kWh), Nexon.ev (30 / 40.2 / 45 kWh), Curvv.ev (45 / 55 kWh), Harrier.ev (65 / 75 kWh)
- **MG Motor:** Comet EV (17.3 kWh), Windsor EV (38 / 52.9 kWh), ZS EV (50.3 kWh), Cyberster (77 kWh), M9 EV (90 kWh)
- **Mahindra Electric:** XUV400 EV (34.5 / 39.4 kWh), BE 6 (59 / 79 kWh), XEV 9e (59 / 79 kWh)
- **Hyundai India:** Creta Electric (42 / 51.4 kWh), Ioniq 5 (72.6 / 84 kWh)
- **Kia India:** Carens Clavis EV (42 / 51.4 kWh), EV6 (77.4 / 84 kWh), EV9 (99.8 kWh)
- **BYD India:** Atto 3 (49.9 / 60.5 kWh), eMAX 7 (55.4 / 71.8 kWh), Seal (61.4 / 82.6 kWh)
- **Maruti Suzuki / Citroen / VinFast / Tesla:** e Vitara (49 / 61 kWh), eC3 (29.2 kWh), VF 6 (59.6 kWh), VF 7 (59.6 / 70.8 kWh), Model Y (60 kWh)
- **Luxury OEMs (BMW, Mercedes-Benz, Volvo, Audi, Porsche, MINI):** BMW iX1 / i4 / i5 / iX / i7; Mercedes EQA / EQB / EQE SUV / EQS Sedan & SUV / G 580 EQ; Volvo EX30 / EX40 / EC40; Audi Q8 e-tron; Porsche Macan Electric / Taycan; MINI Countryman Electric.

Selecting any model + variant automatically sets both **EV Pack (`kWh`)** and **`vehicle_max_kw`**.

### 10.2 Clean 4-Tab Dashboard Architecture (`frontend/app/page.tsx`)
1. **`1. Trip & Charge Zone`:** Starts completely clean (`hasPlannedRoute = false`, `"Your location"`, `"Your destination"`, `"Your battery percentage"`, `"—"` KPIs) until the driver plans a trip or chooses a Quick Route. Shows interactive Voyager **Charge Zone** map with low-contrast `Stop - <Name>` pins (no kW pin clutter), Network / Plug / Speed / Detour / Verified filters, right-hand **Verified Charger Inspector** (`4` verification signals + interactive SoC slider quote calculator + `+ Add to Route` / `Navigate` / `Save`), **Chargers Along Route** cards with rest-stop amenities, and **Journey Feasibility Summary**. Also includes **Auto Google Maps Handoff Popup** (Uber-style modal after route planning).
2. **`2. Charger Health`:** Plain-English live station diagnostics via `ConnectorLedger` + `AlertsAndPipelinePanel` (including a 5-stage Condense Python CTF live throughput overview).
3. **`3. Benchmark & Condense`:** 200-trip Monte Carlo evaluation comparison bars (`EvaluationPanel`), live raw stream audit feed, and Condense Webhook vs. Local mode controls.
4. **`4. Demo Mode`:** Strictly isolated sandbox (`DemoModeWorkspace`) with simulated vehicle travel along route polylines, fault injection scenarios (`ev017_hero`, `inject_fault_st_b`, `power_derate`, `gateway_outage`, `chaos_dups`), side-by-side `Normal Charging App` vs `ChargeProof` comparison (`HeroComparison`), and simulated edge-triggered `5 km` station approach alerts.

### 10.3 Anti-Spam Notification Design
- Removed noisy Background Approach Alerts UI completely.
- Background telemetry ticks pass `"suppress_notifications": True`.
- Proximity alerts in `_maybe_emit_proximity_notification()` enforce per-vehicle-station active keys (`_active_prox_keys`), `PROX_RADIUS_KM = 5.0 km`, exit hysteresis (`PROX_HYSTERESIS_KM = 8.5 km`), and `PROX_COOLDOWN_SEC = 300.0 s`.
- Connector alerts in `_maybe_emit_connector_alert()` fire strictly on state transitions with `ALERT_COOLDOWN_SEC = 180.0 s`.

---

## 11. Simulated Evaluation Benchmark & Honest Limitations

### 11.1 Observed 200-Trip Simulated Benchmark Results
Generated deterministically via `run_simulated_benchmark(num_trips=200, seed=42)` in `chargeproof_engine/evaluation.py`:

| Metric | Value (Observed Output) | Interpretation |
|---|---:|---|
| **Simulated Trips Evaluated** | `200` | Multi-step stochastic Markov fault/recovery generator across 6 stations × 3 connectors (`18` connectors). |
| **Baseline (App-Status Only) Stranded Arrivals** | `109 / 200` (`54.5%`) | Trips routed to `AVAILABLE` ghost, 0-kW, stale, or severely derated units. |
| **ChargeProof Stranded Arrivals** | `6 / 200` (`3.0%`) | 4-source verification + energy-feasibility rerouting avoids dead/derated units. |
| **Stranded Arrivals Reduction** | **`51.5%` fewer drivers stranded** | Net reduction in failed/unfeasible arrivals vs. status-only apps. |
| **Failed-Start Detection Recall** | **`100.0%`** | Every simulated `ZERO_POWER` / `AT_RISK` regime classified accurately. |
| **Readiness Classification Accuracy** | **`93.4%`** | Across `VERIFIED_AVAILABLE`, `AT_RISK`, `POWER_LIMITED`, `UNVERIFIED`. |
| **Healthy False-Alarm Rate** | **`0.0%`** | Bayesian smoothing (`alpha=2.0`) avoids false alarms on healthy connectors. |
| **Recovery Detection Rate** | **`100.0%`** | Verified restoration back to `VERIFIED_AVAILABLE` after healthy heartbeat + BMS session. |
| **Mean Decision Latency** | **`2.115 ms`** | Pure stdlib streaming execution per `VEHICLE_TELEMETRY` decision. |
| **Alert / Decision Noise Reduction** | **`90.9%`** | Over `9,343` processed raw telemetry events compacted into deduplicated actionable state changes. |

> **Honest Scope Statement:** As labeled explicitly inside the engine (`"Simulated evaluation results using synthetic OCPP + BMS fault injection; not real-world field validation."`), these figures measure synthetic simulator outcomes, not live OEM/CPO field deployments.

### 11.2 Known Technical Limitations & Roadmap
- **Constant Power Charging Model:** Feasibility currently assumes flat usable `effective_kw` within the time budget; real DC curves taper sharply above 80% SoC depending on cell chemistry & thermal preconditioning.
- **Public OSM / OSRM Dependencies:** Without a Google Maps API key, live road paths and geocoding depend on OSRM (`router.project-osrm.org`), Nominatim (`nominatim.openstreetmap.org`), and Photon (`photon.komoot.io`). Adding `GOOGLE_MAPS_API_KEY` unlocks Google Routes v2 (`TRAFFIC_AWARE`) and Google Places Search Along Route natively.
- **Next Production Steps:** Subscribe to live OCPP 2.0.1 `TransactionEvent` & OCPI 2.2.1 partner feeds on Condense, ingest real connected-car BMS telemetry via Zeliot vehicle edge agents, and implement nonlinear SoC taper curves per EV catalog variant.

---

## 12. Step-by-Step Condense Core v3.0.0 Deployment & Demo Choreography Runbook

1. **Create Team-Prefixed Kafka Topics in Condense:**
   - `<team-prefix>.telemetry-raw` (3 partitions, keyed by `connector_id` / `vehicle_id`)
   - `<team-prefix>.telemetry-clean`
   - `<team-prefix>.decisions-live`
2. **Add HTTP Input Connector (`Connector #1`):** Webhook JSON → `<team-prefix>.telemetry-raw`.
3. **Wire Prebuilt Transforms:** **Data Utility** (drop invalid schema, attach `ingest_ts`) + **Geofence** (station coordinates, 240–300 m radius) → `<team-prefix>.telemetry-clean`.
4. **Deploy Python Custom Transform (`chargeproof_engine`):** Upload package, set `chargeproof_engine/condense_transform.py` (`init`, `transform`, `cleanup`), wire `<team-prefix>.telemetry-clean` → `<team-prefix>.decisions-live`, **Build → Publish → Deploy**.
5. **Add HTTP Output Connector (`Connector #2`):** `<team-prefix>.decisions-live` → `POST https://<your-tunnel-url>/api/condense/webhook`.
6. **Stream Local Telemetry into Condense:**
   ```powershell
   .\.venv\Scripts\python.exe -m simulator.sim --mode condense --corridor mumbai-pune --url "<CONDENSE_HTTP_INPUT_URL>" --token "<BEARER_TOKEN>" --scenario ev017_hero
   ```
7. **Verify Local Tests & Production Build:**
   ```powershell
   .\.venv\Scripts\python.exe -m pytest -v
   cd frontend
   npm run lint
   npm run build
   ```


---

## 13. Full Source Code Reference: Condense Streaming Engine (`chargeproof_engine/`)


#### File: `chargeproof_engine/__init__.py` (6 lines)

```python
"""ChargeProof portable real-time EV charging feasibility streaming engine."""

from .engine import ChargeProofEngine
from .schemas import ConnectorState, DecisionType

__all__ = ["ChargeProofEngine", "ConnectorState", "DecisionType"]
```

#### File: `chargeproof_engine/schemas.py` (201 lines)

```python
"""Zero-dependency schemas and constants for the ChargeProof streaming engine.

Designed with Python stdlib only so it deploys unchanged inside Condense's
Custom Transformation Framework (CTF) runtime and runs identically locally.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from enum import Enum
from typing import Any


class ConnectorState(str, Enum):
    """Reconstructed connector truth states."""

    VERIFIED_AVAILABLE = "VERIFIED_AVAILABLE"
    UNVERIFIED = "UNVERIFIED"
    AT_RISK = "AT_RISK"
    POWER_LIMITED = "POWER_LIMITED"
    OCCUPIED = "OCCUPIED"
    UNAVAILABLE = "UNAVAILABLE"


class DecisionType(str, Enum):
    """Vehicle charging routing decision."""

    PROCEED = "PROCEED"
    REROUTE = "REROUTE"
    HOLD_UNVERIFIED = "HOLD_UNVERIFIED"
    CRITICAL_LOW_SOC = "CRITICAL_LOW_SOC"


VALID_EVENT_TYPES = frozenset(
    {
        "STATION_CATALOG",
        "HEARTBEAT",
        "STATUS_NOTIFICATION",
        "SESSION_EVENT",
        "METER_VALUES",
        "VEHICLE_BMS_SESSION",
        "VEHICLE_TELEMETRY",
        "CPO_GATEWAY_STATUS",
        "DRIVER_REPORT",
        "CORRIDOR_TRAFFIC",
    }
)


@dataclass
class ConnectorEvidence:
    """Rolling 4-source real-time state for one EVSE connector."""

    connector_id: str
    station_id: str
    connector_type: str = "CCS2"
    rated_kw: float = 60.0
    reported_status: str = "AVAILABLE"
    last_status_ts: float = 0.0
    last_heartbeat_ts: float = 0.0
    last_meter_ts: float = 0.0
    last_meter_kw: float = 0.0
    active_session_id: str | None = None
    active_vehicle_id: str | None = None
    active_session_start_ts: float = 0.0
    expected_release_min: float = 0.0
    fault_code: str | None = None
    last_fault_ts: float = 0.0
    last_recovery_ts: float = 0.0
    # Rolling outcome windows
    recent_attempts: list[dict[str, Any]] = field(default_factory=list)
    recent_bms_sessions: list[dict[str, Any]] = field(default_factory=list)
    bms_mismatch_count: int = 0
    observed_kw_ema: float | None = None
    # Source 3 & 4 mirrors synced from station
    gateway_status: str = "ONLINE"
    driver_report_status: str = "WORKING"
    driver_report_ts: float = 0.0
    # Derived output fields
    truth_state: ConnectorState = ConnectorState.UNVERIFIED
    readiness_score: float = 50.0
    confidence: float = 0.3
    effective_kw: float = 60.0
    reason_codes: list[str] = field(default_factory=list)
    verification_signals: dict[str, Any] = field(default_factory=dict)
    diagnostic_summary: str = ""
    ops_actions: list[str] = field(default_factory=list)
    last_event_ts: float = 0.0

    def to_readiness_dict(self, now_ts: float, station: StationInfo | None = None) -> dict[str, Any]:
        """Serialize current readiness view for downstream topics and UI."""
        hb_age = max(0.0, now_ts - self.last_heartbeat_ts) if self.last_heartbeat_ts > 0 else None
        failed_starts = sum(1 for a in self.recent_attempts if not a.get("start_ok", True))
        return {
            "connector_id": self.connector_id,
            "station_id": self.station_id,
            "connector_type": self.connector_type,
            "rated_kw": round(self.rated_kw, 1),
            "effective_kw": round(self.effective_kw, 1),
            "reported_status": self.reported_status,
            "truth_state": self.truth_state.value,
            "readiness_score": round(self.readiness_score, 1),
            "confidence": round(self.confidence, 2),
            "heartbeat_age_sec": round(hb_age, 1) if hb_age is not None else None,
            "last_meter_kw": round(self.last_meter_kw, 1),
            "active_vehicle_id": self.active_vehicle_id,
            "expected_release_min": round(self.expected_release_min, 1),
            "fault_code": self.fault_code,
            "recent_attempts_count": len(self.recent_attempts),
            "failed_starts_recent": failed_starts,
            "bms_sessions_count": len(self.recent_bms_sessions),
            "bms_mismatch_count": self.bms_mismatch_count,
            "gateway_status": station.gateway_status if station else self.gateway_status,
            "driver_report_status": station.driver_report_status if station else self.driver_report_status,
            "app_name": station.app_name if station else "Unified OCPI Pass",
            "tariff_inr_per_kwh": station.tariff_inr_per_kwh if station else 19.0,
            "min_wallet_preload_inr": station.min_wallet_preload_inr if station else 0.0,
            "supports_upi_roaming": station.supports_upi_roaming if station else True,
            "verification_signals": dict(self.verification_signals),
            "reason_codes": list(self.reason_codes),
            "diagnostic_summary": self.diagnostic_summary,
            "ops_actions": list(self.ops_actions),
            "updated_ts": now_ts,
        }


@dataclass
class StationInfo:
    """Charging hub metadata, geofence, CPO app/tariff & multi-source signals."""

    station_id: str
    name: str
    operator: str
    corridor: str
    lat: float
    lon: float
    geofence_radius_m: float = 250.0
    connector_ids: list[str] = field(default_factory=list)
    km_from_origin: float = 0.0
    # Source 3: CPO App, Tariff & Payment Gateway metadata
    app_name: str = "Statiq App"
    tariff_inr_per_kwh: float = 19.5
    gst_included: bool = False
    min_wallet_preload_inr: float = 0.0
    supports_upi_roaming: bool = True
    gateway_status: str = "ONLINE"
    last_gateway_ts: float = 0.0
    # Source 4: Live Driver Bay Check-In
    driver_report_status: str = "WORKING"
    driver_report_note: str = "Verified clean bay & working gun"
    driver_report_ts: float = 0.0
    amenities: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class VehicleState:
    """Latest vehicle telemetry and routing evaluation."""

    vehicle_id: str
    lat: float
    lon: float
    speed_kph: float
    soc: float
    battery_capacity_kwh: float
    target_soc: float
    vehicle_max_kw: float
    planned_station_id: str | None = None
    planned_connector_id: str | None = None
    eta_minutes: float = 15.0
    departure_budget_min: float = 45.0
    heading_deg: float = 0.0
    inside_geofence_station_id: str | None = None
    last_proximity_stage: str | None = None
    distance_to_next_stop_km: float | None = None
    last_event_ts: float = 0.0
    last_decision: dict[str, Any] | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class OperationalAlert:
    """Deduplicated, actionable alert emitted when state degrades or recovers."""

    alert_id: str
    severity: str
    entity_type: str
    entity_id: str
    title: str
    message: str
    reason_codes: list[str]
    diagnostic_summary: str
    ops_actions: list[str]
    created_ts: float

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)
```

#### File: `chargeproof_engine/condense_transform.py` (143 lines)

```python
"""Condense Custom Transformation Framework (CTF) drop-in adapter.

Deploy this file (alongside `chargeproof_engine/`) inside Condense's built-in IDE
or via Git integration. Exposes `init()`, `transform(record)`, and `cleanup()`,
plus an optional `CONDENSE_OUTPUT_WEBHOOK` forwarder so processed decisions push
directly to the ChargeProof Live Mission Control dashboard.
"""

from __future__ import annotations

import json
import logging
import os
import sys
import urllib.request
from typing import Any

from .engine import ChargeProofEngine

logging.basicConfig(
    stream=sys.stdout,
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("chargeproof-condense-transform")

_ENGINE: ChargeProofEngine | None = None
_WEBHOOK_URL: str | None = None
_WEBHOOK_TOKEN: str | None = None


def init() -> None:
    """Called once when Condense starts the custom transform container."""
    global _ENGINE, _WEBHOOK_URL, _WEBHOOK_TOKEN
    _ENGINE = ChargeProofEngine()
    _WEBHOOK_URL = os.getenv("CHARGEPROOF_WEBHOOK_URL", "").strip() or None
    _WEBHOOK_TOKEN = os.getenv("CHARGEPROOF_WEBHOOK_TOKEN", "").strip() or None
    logger.info("ChargeProof Condense Custom Transform initialized (webhook=%s)", bool(_WEBHOOK_URL))


def _get_engine() -> ChargeProofEngine:
    global _ENGINE
    if _ENGINE is None:
        init()
    assert _ENGINE is not None
    return _ENGINE


def _forward_webhook(payload: dict[str, Any]) -> None:
    if not _WEBHOOK_URL:
        return
    try:
        body = json.dumps(payload).encode("utf-8")
        headers = {"Content-Type": "application/json"}
        if _WEBHOOK_TOKEN:
            headers["Authorization"] = f"Bearer {_WEBHOOK_TOKEN}"
        req = urllib.request.Request(_WEBHOOK_URL, data=body, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=2.0):
            pass
    except Exception as exc:
        logger.warning("Optional webhook push failed (pipeline continues): %s", exc)


def transform(record: dict[str, Any]) -> dict[str, Any] | list[dict[str, Any]] | None:
    """Condense per-message entry point.

    Accepts a Kafka record envelope `{"key": ..., "value": {...}, "timestamp": ...}`
    or a raw payload dict directly. Drops duplicates/invalid events (returns None)
    and emits structured readiness/decision/alert records downstream.
    """
    engine = _get_engine()
    if "value" in record and isinstance(record["value"], (dict, str)):
        raw_val = record["value"]
        payload = json.loads(raw_val) if isinstance(raw_val, str) else dict(raw_val)
        msg_key = record.get("key")
        if "ingest_ts" not in payload and record.get("timestamp") is not None:
            payload["ingest_ts"] = record["timestamp"]
    else:
        payload = dict(record)
        msg_key = payload.get("connector_id") or payload.get("vehicle_id") or payload.get("station_id")

    result = engine.process_event(payload)
    if result.get("status") != "processed":
        return None

    outputs: list[dict[str, Any]] = []
    for readiness in result["connector_readiness"]:
        outputs.append(
            {
                "key": readiness["connector_id"],
                "value": {"output_type": "CONNECTOR_READINESS", **readiness},
            }
        )
    for decision in result["vehicle_decisions"]:
        outputs.append(
            {
                "key": decision["vehicle_id"],
                "value": {"output_type": "VEHICLE_DECISION", **decision},
            }
        )
    for alert in result["alerts"]:
        outputs.append(
            {
                "key": alert["entity_id"],
                "value": {"output_type": "OPERATIONAL_ALERT", **alert},
            }
        )
    for prox in result.get("proximity_events", []):
        outputs.append(
            {
                "key": prox["vehicle_id"],
                "value": {"output_type": "PROXIMITY_ALERT", **prox},
            }
        )
    if result.get("event_type") == "CORRIDOR_TRAFFIC":
        outputs.append(
            {
                "key": result["corridor_conditions"].get("corridor", "corridor"),
                "value": {"output_type": "CORRIDOR_CONDITIONS", **result["corridor_conditions"]},
            }
        )

    if not outputs:
        # Preserve catalog/telemetry heartbeat audit trace
        return {
            "key": msg_key,
            "value": {
                "output_type": "EVENT_ACK",
                "event_id": result["event_id"],
                "event_type": result["event_type"],
                "processing_ms": result["processing_ms"],
            },
        }

    if _WEBHOOK_URL:
        _forward_webhook({"events": [o["value"] for o in outputs], "metrics": engine.metrics})

    return outputs[0] if len(outputs) == 1 else outputs


def cleanup() -> None:
    """Called when Condense shuts down or redeploys the custom transform."""
    logger.info("ChargeProof Condense Custom Transform shutting down.")
```

#### File: `chargeproof_engine/routing.py` (609 lines)

```python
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


def decode_polyline(encoded: str) -> list[list[float]]:
    """Decode an encoded Google/OSRM polyline string into [[lat, lon], ...]."""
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
        coords.append([round(lat / 1e5, 6), round(lng / 1e5, 6)])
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
) -> dict[str, Any]:
    """Calculate the actual road polyline via Google Routes API (if key set) or OSRM."""
    wps = waypoint_coords or []
    cache_key = json.dumps([origin_coords, dest_coords, wps, bool(google_api_key)])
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
```

#### File: `chargeproof_engine/engine.py` (1699 lines)

```python
"""ChargeProof core real-time EV charging feasibility streaming engine.

Pure Python 3.12 standard library implementation. Handles:
1. Shift-Left ingestion hygiene (deduplication, schema checks, event-time vs ingest-time).
2. 4-Source Connector Truth Reconstruction:
   - Source 1: OCPP Hardware Telemetry (heartbeats, status, meter values)
   - Source 2: Connected Vehicle BMS Physics (actual kW delivered vs rated)
   - Source 3: CPO App / Payment Gateway Health & Live Tariff (₹/kWh, wallet lock)
   - Source 4: Driver Bay Micro-Check-In (working / bay blocked / QR broken)
3. Arrival-time energy feasibility, dynamic rerouting & end-to-end trip pit-stop planner.
4. Grounded diagnostic summaries & deduplicated operational alerts.
"""

from __future__ import annotations

import math
import time
from collections import OrderedDict
from datetime import datetime, timezone
from typing import Any
from urllib.parse import quote

from .routing import point_to_polyline_metrics
from .schemas import (
    VALID_EVENT_TYPES,
    ConnectorEvidence,
    ConnectorState,
    DecisionType,
    OperationalAlert,
    StationInfo,
    VehicleState,
)

HEARTBEAT_FRESH_SEC = 90.0
HEARTBEAT_STALE_SEC = 180.0
HEARTBEAT_DEAD_SEC = 360.0
EVIDENCE_WINDOW_SEC = 1800.0
ALERT_COOLDOWN_SEC = 180.0
PROX_COOLDOWN_SEC = 300.0
PROX_RADIUS_KM = 5.0
PROX_HYSTERESIS_KM = 8.5
POWER_DERATE_RATIO = 0.55
BAYESIAN_PRIOR_ALPHA = 2.0
BAYESIAN_PRIOR_RATE = 0.85
DEDUP_CACHE_MAX = 10_000
EFFICIENCY_KM_PER_KWH = 6.2
GST_RATE = 0.18
PETROL_CO2_KG_PER_KM = 0.12  # Conservative net tailpipe CO2 avoided per km vs ICE sedan


def parse_timestamp(value: str | float | int | None, fallback: float) -> float:
    """Parse ISO-8601 UTC timestamp or numeric epoch seconds safely."""
    if value is None:
        return fallback
    if isinstance(value, (int, float)):
        ts = float(value)
        return ts / 1000.0 if ts > 1e12 else ts
    text = str(value).strip()
    if not text:
        return fallback
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    dt = datetime.fromisoformat(text)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.timestamp()


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance between two WGS84 coordinates in kilometers."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2.0 * r * math.asin(math.sqrt(min(1.0, a)))


def build_google_maps_dir_url(
    destination: str,
    origin: str | None = None,
    waypoints: list[str] | None = None,
) -> str:
    """Build a universal, API-key-free Google Maps navigation URL with pit-stop waypoints."""
    params = [f"api=1", f"destination={quote(destination, safe=',')}"]
    if origin:
        params.append(f"origin={quote(origin, safe=',')}")
    clean_wp = [w for w in (waypoints or []) if w][:9]
    if clean_wp:
        encoded_wp = "%7C".join(quote(w, safe=",") for w in clean_wp)
        params.append(f"waypoints={encoded_wp}")
    params.extend(["travelmode=driving", "dir_action=navigate"])
    return "https://www.google.com/maps/dir/?" + "&".join(params)


def compute_charge_quote(
    station: StationInfo,
    effective_kw: float,
    battery_kwh: float,
    charge_delta_pct: float,
) -> dict[str, Any]:
    """Calculate exact kWh, ₹ base fare, 18% GST, time, and trapped wallet risk."""
    pct = max(5.0, min(100.0, charge_delta_pct))
    kwh_needed = max(0.5, battery_kwh * (pct / 100.0))
    rate = station.tariff_inr_per_kwh
    base_fare = kwh_needed * rate
    gst_inr = 0.0 if station.gst_included else base_fare * GST_RATE
    total_payable = base_fare + gst_inr
    usable_kw = max(3.0, effective_kw)
    charge_min = (kwh_needed / usable_kw) * 60.0
    trapped_wallet = (
        0.0
        if station.supports_upi_roaming
        else max(0.0, station.min_wallet_preload_inr - total_payable)
    )
    return {
        "charge_delta_pct": round(pct, 1),
        "kwh_needed": round(kwh_needed, 2),
        "tariff_inr_per_kwh": round(rate, 2),
        "base_fare_inr": round(base_fare, 0),
        "gst_inr": round(gst_inr, 0),
        "total_payable_inr": round(total_payable, 0),
        "charge_minutes": round(charge_min, 0),
        "trapped_wallet_inr": round(trapped_wallet, 0),
        "app_name": station.app_name,
        "supports_upi_roaming": station.supports_upi_roaming,
        "min_wallet_preload_inr": round(station.min_wallet_preload_inr, 0),
    }


class ChargeProofEngine:
    """Stateful 4-source stream processor for vehicle-verified charger trust."""

    def __init__(self) -> None:
        self.stations: dict[str, StationInfo] = {}
        self.connectors: dict[str, ConnectorEvidence] = {}
        self.vehicles: dict[str, VehicleState] = {}
        self.seen_event_ids: OrderedDict[str, float] = OrderedDict()
        self.alerts: list[OperationalAlert] = []
        self.proximity_notifications: list[dict[str, Any]] = []
        self._active_alert_keys: set[str] = set()
        self._alert_last_ts: dict[str, float] = {}
        self._active_prox_keys: set[str] = set()
        self._prox_last_ts: dict[str, float] = {}
        self.corridor_conditions: dict[str, Any] = {
            "corridor": "Default Corridor",
            "avg_speed_kph": 64.0,
            "traffic_level": "MODERATE",
            "road_condition": "SMOOTH_HIGHWAY",
            "delay_min": 0.0,
            "range_factor": 1.0,
            "weather": "Clear",
            "updated_ts": 0.0,
        }
        self.latest_decisions: dict[str, dict[str, Any]] = {}
        self.sim_clock_ts: float = 0.0

        self.metrics: dict[str, Any] = {
            "raw_events_received": 0,
            "events_processed": 0,
            "duplicates_dropped": 0,
            "invalid_events_dropped": 0,
            "out_of_order_events": 0,
            "decisions_emitted": 0,
            "reroutes_triggered": 0,
            "baseline_failures_avoided": 0,
            "alerts_emitted": 0,
            "recoveries_detected": 0,
            "total_latency_ms": 0.0,
        }

    def _current_ts(self, candidate_ts: float) -> float:
        if candidate_ts > self.sim_clock_ts:
            self.sim_clock_ts = candidate_ts
        return self.sim_clock_ts or time.time()

    def _is_duplicate(self, event_id: str, ts: float) -> bool:
        if event_id in self.seen_event_ids:
            return True
        self.seen_event_ids[event_id] = ts
        if len(self.seen_event_ids) > DEDUP_CACHE_MAX:
            self.seen_event_ids.popitem(last=False)
        return False

    def _ensure_connector(
        self,
        connector_id: str,
        station_id: str,
        rated_kw: float = 60.0,
        connector_type: str = "CCS2",
    ) -> ConnectorEvidence:
        if connector_id not in self.connectors:
            st = self.stations.get(station_id)
            self.connectors[connector_id] = ConnectorEvidence(
                connector_id=connector_id,
                station_id=station_id,
                connector_type=connector_type,
                rated_kw=rated_kw,
                effective_kw=rated_kw,
                gateway_status=st.gateway_status if st else "ONLINE",
                driver_report_status=st.driver_report_status if st else "WORKING",
                driver_report_ts=st.driver_report_ts if st else 0.0,
            )
            if st and connector_id not in st.connector_ids:
                st.connector_ids.append(connector_id)
        return self.connectors[connector_id]

    def _station_connectors(self, station_id: str) -> list[ConnectorEvidence]:
        return [c for c in self.connectors.values() if c.station_id == station_id]

    def process_event(self, raw_event: dict[str, Any]) -> dict[str, Any]:
        """Process one incoming telemetry/OCPP/gateway/driver event."""
        start_perf = time.perf_counter()
        self.metrics["raw_events_received"] += 1

        event_type = str(raw_event.get("event_type", "")).strip().upper()
        event_id = str(raw_event.get("event_id", "")).strip()
        if not event_id or event_type not in VALID_EVENT_TYPES:
            self.metrics["invalid_events_dropped"] += 1
            return {"status": "dropped", "reason": "INVALID_SCHEMA"}

        wall_now = time.time()
        event_ts = parse_timestamp(raw_event.get("event_ts"), wall_now)
        ingest_ts = parse_timestamp(raw_event.get("ingest_ts"), wall_now)
        if self._is_duplicate(event_id, event_ts):
            self.metrics["duplicates_dropped"] += 1
            return {"status": "dropped", "reason": "DUPLICATE_EVENT", "event_id": event_id}

        now_ts = self._current_ts(event_ts)
        emitted_readiness: list[dict[str, Any]] = []
        emitted_decisions: list[dict[str, Any]] = []
        emitted_alerts: list[dict[str, Any]] = []
        geofence_events: list[dict[str, Any]] = []
        proximity_events: list[dict[str, Any]] = []

        if event_type == "STATION_CATALOG":
            self._handle_station_catalog(raw_event, event_ts)
        elif event_type == "CORRIDOR_TRAFFIC":
            traffic_alerts = self._handle_corridor_traffic(raw_event, event_ts, now_ts)
            emitted_alerts.extend(traffic_alerts)
        elif event_type == "HEARTBEAT":
            for conn in self._handle_heartbeat(raw_event, event_ts):
                emitted_readiness, emitted_alerts = self._score_and_collect(
                    conn, now_ts, emitted_readiness, emitted_alerts
                )
        elif event_type == "STATUS_NOTIFICATION":
            conn = self._handle_status(raw_event, event_ts)
            emitted_readiness, emitted_alerts = self._score_and_collect(
                conn, now_ts, emitted_readiness, emitted_alerts
            )
        elif event_type == "SESSION_EVENT":
            conn = self._handle_session_event(raw_event, event_ts)
            emitted_readiness, emitted_alerts = self._score_and_collect(
                conn, now_ts, emitted_readiness, emitted_alerts
            )
        elif event_type == "METER_VALUES":
            conn = self._handle_meter_values(raw_event, event_ts)
            emitted_readiness, emitted_alerts = self._score_and_collect(
                conn, now_ts, emitted_readiness, emitted_alerts
            )
        elif event_type == "VEHICLE_BMS_SESSION":
            conn = self._handle_vehicle_bms_session(raw_event, event_ts)
            emitted_readiness, emitted_alerts = self._score_and_collect(
                conn, now_ts, emitted_readiness, emitted_alerts
            )
        elif event_type == "CPO_GATEWAY_STATUS":
            for conn in self._handle_gateway_status(raw_event, event_ts):
                emitted_readiness, emitted_alerts = self._score_and_collect(
                    conn, now_ts, emitted_readiness, emitted_alerts
                )
        elif event_type == "DRIVER_REPORT":
            for conn in self._handle_driver_report(raw_event, event_ts):
                emitted_readiness, emitted_alerts = self._score_and_collect(
                    conn, now_ts, emitted_readiness, emitted_alerts
                )
        elif event_type == "VEHICLE_TELEMETRY":
            self.refresh_all_readiness(now_ts)
            decision, geo_evt, prox_evt, veh_alerts = self._handle_vehicle_telemetry(raw_event, event_ts, now_ts)
            if decision:
                emitted_decisions.append(decision)
            if geo_evt:
                geofence_events.append(geo_evt)
            if prox_evt:
                proximity_events.append(prox_evt)
            emitted_alerts.extend(veh_alerts)

        self.metrics["events_processed"] += 1
        elapsed_ms = (time.perf_counter() - start_perf) * 1000.0
        self.metrics["total_latency_ms"] += elapsed_ms

        return {
            "status": "processed",
            "event_id": event_id,
            "event_type": event_type,
            "event_lag_sec": round(max(0.0, ingest_ts - event_ts), 2),
            "processing_ms": round(elapsed_ms, 3),
            "connector_readiness": emitted_readiness,
            "vehicle_decisions": emitted_decisions,
            "alerts": emitted_alerts,
            "geofence_events": geofence_events,
            "proximity_events": proximity_events,
            "corridor_conditions": dict(self.corridor_conditions),
        }

    def refresh_all_readiness(self, now_ts: float | None = None) -> list[dict[str, Any]]:
        ts = now_ts if now_ts is not None else (self.sim_clock_ts or time.time())
        updates: list[dict[str, Any]] = []
        for conn in self.connectors.values():
            prev_state = conn.truth_state
            self._recompute_connector(conn, ts)
            if conn.truth_state != prev_state:
                alert = self._maybe_emit_connector_alert(conn, prev_state, ts)
                if alert:
                    self.alerts.insert(0, alert)
                    self.alerts = self.alerts[:100]
                updates.append(conn.to_readiness_dict(ts, self.stations.get(conn.station_id)))
        return updates

    def _score_and_collect(
        self,
        conn: ConnectorEvidence,
        now_ts: float,
        readiness_list: list[dict[str, Any]],
        alerts_list: list[dict[str, Any]],
    ) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        prev_state = conn.truth_state
        self._recompute_connector(conn, now_ts)
        readiness_list.append(conn.to_readiness_dict(now_ts, self.stations.get(conn.station_id)))
        if conn.truth_state != prev_state:
            alert = self._maybe_emit_connector_alert(conn, prev_state, now_ts)
            if alert:
                self.alerts.insert(0, alert)
                self.alerts = self.alerts[:100]
                alerts_list.append(alert.to_dict())
        return readiness_list, alerts_list

    # ------------------------------------------------------------------
    # Event Handlers (4 Streaming Sources)
    # ------------------------------------------------------------------

    def _handle_station_catalog(self, ev: dict[str, Any], event_ts: float) -> None:
        station_id = str(ev["station_id"])
        station = StationInfo(
            station_id=station_id,
            name=str(ev.get("name", station_id)),
            operator=str(ev.get("operator", "ChargeNet")),
            corridor=str(ev.get("corridor", "Highway Corridor")),
            lat=float(ev["lat"]),
            lon=float(ev["lon"]),
            geofence_radius_m=float(ev.get("geofence_radius_m", 250.0)),
            km_from_origin=float(ev.get("km_from_origin", 0.0)),
            app_name=str(ev.get("app_name", "Statiq App")),
            tariff_inr_per_kwh=float(ev.get("tariff_inr_per_kwh", 19.5)),
            gst_included=bool(ev.get("gst_included", False)),
            min_wallet_preload_inr=float(ev.get("min_wallet_preload_inr", 0.0)),
            supports_upi_roaming=bool(ev.get("supports_upi_roaming", True)),
            gateway_status=str(ev.get("gateway_status", "ONLINE")).upper(),
            last_gateway_ts=event_ts,
            driver_report_status=str(ev.get("driver_report_status", "WORKING")).upper(),
            driver_report_note=str(ev.get("driver_report_note", "Verified clean bay & working gun")),
            driver_report_ts=event_ts,
            amenities=[str(a) for a in ev.get("amenities", [])],
        )
        self.stations[station_id] = station
        for c_meta in ev.get("connectors", []):
            cid = str(c_meta["connector_id"])
            conn = self._ensure_connector(
                cid,
                station_id,
                rated_kw=float(c_meta.get("rated_kw", 60.0)),
                connector_type=str(c_meta.get("connector_type", "CCS2")),
            )
            conn.rated_kw = float(c_meta.get("rated_kw", conn.rated_kw))
            conn.effective_kw = conn.rated_kw
            if cid not in station.connector_ids:
                station.connector_ids.append(cid)

    def _handle_heartbeat(self, ev: dict[str, Any], event_ts: float) -> list[ConnectorEvidence]:
        station_id = str(ev["station_id"])
        cid = ev.get("connector_id")
        if cid:
            targets = [self._ensure_connector(str(cid), station_id)]
        else:
            targets = self._station_connectors(station_id)
            if not targets:
                targets = [self._ensure_connector(f"{station_id}-C1", station_id)]

        for conn in targets:
            if event_ts < conn.last_heartbeat_ts:
                self.metrics["out_of_order_events"] += 1
            else:
                conn.last_heartbeat_ts = event_ts
            conn.last_event_ts = max(conn.last_event_ts, event_ts)
        return targets

    def _handle_status(self, ev: dict[str, Any], event_ts: float) -> ConnectorEvidence:
        station_id = str(ev["station_id"])
        cid = str(ev["connector_id"])
        conn = self._ensure_connector(cid, station_id)

        if event_ts < conn.last_status_ts:
            self.metrics["out_of_order_events"] += 1
            return conn

        conn.last_status_ts = event_ts
        conn.last_event_ts = max(conn.last_event_ts, event_ts)
        conn.reported_status = str(ev.get("status", "AVAILABLE")).upper()
        fault_code = ev.get("fault_code")
        if fault_code:
            conn.fault_code = str(fault_code)
            conn.last_fault_ts = event_ts
        elif conn.reported_status == "AVAILABLE" and ev.get("clear_fault"):
            if conn.fault_code is not None:
                conn.last_recovery_ts = max(conn.last_recovery_ts, event_ts)
            conn.fault_code = None

        if conn.reported_status == "AVAILABLE":
            conn.active_session_id = None
            conn.active_vehicle_id = None
            conn.expected_release_min = 0.0
        return conn

    def _handle_session_event(self, ev: dict[str, Any], event_ts: float) -> ConnectorEvidence:
        station_id = str(ev["station_id"])
        cid = str(ev["connector_id"])
        conn = self._ensure_connector(cid, station_id)
        if event_ts < conn.last_event_ts:
            self.metrics["out_of_order_events"] += 1

        conn.last_event_ts = max(conn.last_event_ts, event_ts)
        phase = str(ev.get("phase", "")).upper()
        session_id = str(ev.get("session_id", ""))
        vehicle_id = ev.get("vehicle_id")

        if phase in {"START_OK", "AUTH_OK"}:
            conn.active_session_id = session_id or conn.active_session_id
            conn.active_vehicle_id = str(vehicle_id) if vehicle_id else conn.active_vehicle_id
            conn.active_session_start_ts = event_ts
            conn.expected_release_min = float(ev.get("expected_duration_min", 18.0))
            if phase == "START_OK":
                conn.recent_attempts.append(
                    {"event_ts": event_ts, "session_id": session_id, "start_ok": True, "completed_ok": True}
                )
        elif phase in {"AUTH_FAIL", "HANDSHAKE_FAIL"}:
            conn.recent_attempts.append(
                {
                    "event_ts": event_ts,
                    "session_id": session_id,
                    "start_ok": False,
                    "completed_ok": False,
                    "reason": ev.get("reason", phase),
                }
            )
            conn.fault_code = str(ev.get("reason") or phase)
            conn.last_fault_ts = event_ts
        elif phase in {"ABORTED", "METER_STOP", "COMPLETED"}:
            delivered_kw = ev.get("delivered_power_kw")
            completed_ok = phase == "COMPLETED"
            matched = next(
                (a for a in reversed(conn.recent_attempts) if a.get("session_id") == session_id),
                None,
            )
            if matched:
                matched["completed_ok"] = completed_ok
                if delivered_kw is not None and float(delivered_kw) <= 0.5:
                    matched["start_ok"] = False
            else:
                conn.recent_attempts.append(
                    {"event_ts": event_ts, "session_id": session_id, "start_ok": completed_ok, "completed_ok": completed_ok}
                )
            if phase == "ABORTED":
                conn.fault_code = str(ev.get("reason") or "SESSION_ABORTED")
                conn.last_fault_ts = event_ts
            conn.active_session_id = None
            conn.active_vehicle_id = None
            conn.expected_release_min = 0.0

        self._prune_windows(conn, max(self.sim_clock_ts, event_ts))
        return conn

    def _handle_meter_values(self, ev: dict[str, Any], event_ts: float) -> ConnectorEvidence:
        station_id = str(ev["station_id"])
        cid = str(ev["connector_id"])
        conn = self._ensure_connector(cid, station_id)
        if event_ts < conn.last_meter_ts:
            self.metrics["out_of_order_events"] += 1
            return conn

        power_kw = float(ev.get("power_kw", 0.0))
        conn.last_meter_ts = event_ts
        conn.last_meter_kw = power_kw
        conn.last_event_ts = max(conn.last_event_ts, event_ts)
        if power_kw > 1.0:
            conn.observed_kw_ema = power_kw if conn.observed_kw_ema is None else (0.45 * power_kw + 0.55 * conn.observed_kw_ema)
        return conn

    def _handle_vehicle_bms_session(self, ev: dict[str, Any], event_ts: float) -> ConnectorEvidence:
        """Ingest Source 2: Ground-truth BMS charging physics reported by the EV itself."""
        station_id = str(ev["station_id"])
        cid = str(ev["connector_id"])
        conn = self._ensure_connector(cid, station_id)
        if event_ts < conn.last_event_ts:
            self.metrics["out_of_order_events"] += 1

        conn.last_event_ts = max(conn.last_event_ts, event_ts)
        bms_req = max(1.0, float(ev.get("bms_requested_kw", conn.rated_kw)))
        bms_rx = max(0.0, float(ev.get("bms_received_kw", 0.0)))
        outcome = str(ev.get("session_outcome", "NORMAL")).upper()
        expected_cap = min(conn.rated_kw, bms_req)
        delivery_ratio = min(1.2, bms_rx / max(1.0, expected_cap))

        conn.recent_bms_sessions.append(
            {
                "event_ts": event_ts,
                "vehicle_id": ev.get("vehicle_id"),
                "session_id": ev.get("session_id"),
                "bms_requested_kw": bms_req,
                "bms_received_kw": bms_rx,
                "delivery_ratio": delivery_ratio,
                "outcome": outcome,
            }
        )

        if outcome in {"ZERO_POWER", "ABORTED"} or delivery_ratio < 0.15:
            conn.bms_mismatch_count += 1
            conn.fault_code = f"BMS_{outcome}"
            conn.last_fault_ts = event_ts
            conn.recent_attempts.append(
                {
                    "event_ts": event_ts,
                    "session_id": ev.get("session_id", ""),
                    "start_ok": False,
                    "completed_ok": False,
                    "reason": f"BMS_{outcome}",
                }
            )
        elif outcome == "DERATED" or delivery_ratio < POWER_DERATE_RATIO:
            conn.bms_mismatch_count += 1
            conn.observed_kw_ema = bms_rx if conn.observed_kw_ema is None else (0.7 * bms_rx + 0.3 * conn.observed_kw_ema)
            conn.recent_attempts.append(
                {"event_ts": event_ts, "session_id": ev.get("session_id", ""), "start_ok": True, "completed_ok": True}
            )
        else:
            has_prior_failures = (
                conn.fault_code is not None
                or conn.last_fault_ts > conn.last_recovery_ts
                or any(not a.get("start_ok", True) and a["event_ts"] >= conn.last_recovery_ts for a in conn.recent_attempts)
                or (conn.observed_kw_ema is not None and conn.observed_kw_ema < conn.rated_kw * POWER_DERATE_RATIO)
            )
            if has_prior_failures and event_ts >= conn.last_fault_ts:
                conn.observed_kw_ema = bms_rx
                conn.last_recovery_ts = max(conn.last_recovery_ts, event_ts)
            else:
                conn.observed_kw_ema = bms_rx if conn.observed_kw_ema is None else (0.65 * bms_rx + 0.35 * conn.observed_kw_ema)
            conn.fault_code = None
            conn.recent_attempts.append(
                {"event_ts": event_ts, "session_id": ev.get("session_id", ""), "start_ok": True, "completed_ok": True}
            )

        self._prune_windows(conn, max(self.sim_clock_ts, event_ts))
        return conn

    def _handle_gateway_status(self, ev: dict[str, Any], event_ts: float) -> list[ConnectorEvidence]:
        """Ingest Source 3: Live CPO app server health, tariff, and wallet preload rules."""
        station_id = str(ev["station_id"])
        st = self.stations.get(station_id)
        gw_status = str(ev.get("gateway_status", "ONLINE")).upper()
        if st:
            if event_ts < st.last_gateway_ts:
                self.metrics["out_of_order_events"] += 1
                return self._station_connectors(station_id)
            st.last_gateway_ts = event_ts
            st.gateway_status = gw_status
            if "tariff_inr_per_kwh" in ev:
                st.tariff_inr_per_kwh = float(ev["tariff_inr_per_kwh"])
            if "app_name" in ev:
                st.app_name = str(ev["app_name"])
            if "min_wallet_preload_inr" in ev:
                st.min_wallet_preload_inr = float(ev["min_wallet_preload_inr"])
            if "supports_upi_roaming" in ev:
                st.supports_upi_roaming = bool(ev["supports_upi_roaming"])

        targets = self._station_connectors(station_id)
        for conn in targets:
            conn.gateway_status = gw_status
            if gw_status == "ONLINE" and conn.fault_code == "CPO_GATEWAY_DOWN":
                conn.fault_code = None
                conn.last_recovery_ts = max(conn.last_recovery_ts, event_ts)
            conn.last_event_ts = max(conn.last_event_ts, event_ts)
        return targets

    def _handle_driver_report(self, ev: dict[str, Any], event_ts: float) -> list[ConnectorEvidence]:
        """Ingest Source 4: Real-time driver bay micro-check-in."""
        station_id = str(ev["station_id"])
        cid = ev.get("connector_id")
        st = self.stations.get(station_id)
        rep = str(ev.get("report_status", "WORKING")).upper()
        note = str(ev.get("note", rep.replace("_", " ").title()))
        if st:
            if event_ts >= st.driver_report_ts:
                st.driver_report_status = rep
                st.driver_report_note = note
                st.driver_report_ts = event_ts

        targets = [self._ensure_connector(str(cid), station_id)] if cid else self._station_connectors(station_id)
        for conn in targets:
            conn.driver_report_status = rep
            conn.driver_report_ts = max(conn.driver_report_ts, event_ts)
            if rep == "WORKING" and conn.fault_code in {"DRIVER_BAY_BLOCKED", "DRIVER_QR_BROKEN", "DRIVER_APP_FAILED"}:
                conn.fault_code = None
                conn.last_recovery_ts = max(conn.last_recovery_ts, event_ts)
            conn.last_event_ts = max(conn.last_event_ts, event_ts)
        return targets

    def _handle_corridor_traffic(
        self, ev: dict[str, Any], event_ts: float, now_ts: float
    ) -> list[dict[str, Any]]:
        """Ingest live corridor traffic, speed & road conditions affecting EV range & ETA."""
        if event_ts < float(self.corridor_conditions.get("updated_ts", 0.0)):
            self.metrics["out_of_order_events"] += 1
            return []

        prev_level = str(self.corridor_conditions.get("traffic_level", "MODERATE")).upper()
        level = str(ev.get("traffic_level", prev_level)).upper()
        road = str(ev.get("road_condition", self.corridor_conditions.get("road_condition", "SMOOTH_HIGHWAY"))).upper()
        avg_speed = max(18.0, float(ev.get("avg_speed_kph", self.corridor_conditions.get("avg_speed_kph", 64.0))))
        delay_min = max(0.0, float(ev.get("delay_min", 0.0)))
        range_factor = max(0.65, min(1.15, float(ev.get("range_factor", 1.0))))
        weather = str(ev.get("weather", self.corridor_conditions.get("weather", "Clear")))

        self.corridor_conditions = {
            "corridor": str(ev.get("corridor", self.corridor_conditions.get("corridor", "Corridor"))),
            "avg_speed_kph": round(avg_speed, 1),
            "traffic_level": level,
            "road_condition": road,
            "delay_min": round(delay_min, 0),
            "range_factor": round(range_factor, 2),
            "weather": weather,
            "updated_ts": event_ts,
        }

        emitted: list[dict[str, Any]] = []
        if level == "HEAVY" and prev_level != "HEAVY":
            self.metrics["alerts_emitted"] += 1
            alert = OperationalAlert(
                alert_id=f"ALT-TRF-{int(now_ts * 1000) % 10_000_000}",
                severity="HIGH",
                entity_type="CORRIDOR",
                entity_id=self.corridor_conditions["corridor"],
                title=f"Heavy Traffic & Road Drag ({avg_speed:.0f} km/h)",
                message=(
                    f"{road.replace('_', ' ').title()} / {weather}: average speed dropped to {avg_speed:.0f} km/h "
                    f"(+{int(delay_min)}m ETA) and safe EV efficiency factor is {int(range_factor * 100)}%."
                ),
                reason_codes=["CORRIDOR_CONGESTION", f"ROAD_{road}"],
                diagnostic_summary="Live traffic & HVAC/road load reduced EV safe range; pit-stop reach recalculated.",
                ops_actions=["Verify earlier fast-charger stop before reserve margin"],
                created_ts=now_ts,
            )
            self.alerts.insert(0, alert)
            self.alerts = self.alerts[:100]
            emitted.append(alert.to_dict())
        elif level != "HEAVY" and prev_level == "HEAVY":
            self.metrics["alerts_emitted"] += 1
            alert = OperationalAlert(
                alert_id=f"ALT-TRF-CLR-{int(now_ts * 1000) % 10_000_000}",
                severity="INFO",
                entity_type="CORRIDOR",
                entity_id=self.corridor_conditions["corridor"],
                title=f"Highway Traffic Cleared ({avg_speed:.0f} km/h)",
                message=f"Corridor flow restored to {avg_speed:.0f} km/h ({int(range_factor * 100)}% range efficiency).",
                reason_codes=["TRAFFIC_CLEARED"],
                diagnostic_summary="Nominal highway speed and range restored.",
                ops_actions=["Normal pit-stop cadence active"],
                created_ts=now_ts,
            )
            self.alerts.insert(0, alert)
            self.alerts = self.alerts[:100]
            emitted.append(alert.to_dict())

        return emitted

    def _prune_windows(self, conn: ConnectorEvidence, now_ts: float) -> None:
        cutoff = now_ts - EVIDENCE_WINDOW_SEC
        conn.recent_attempts = [a for a in conn.recent_attempts if a["event_ts"] >= cutoff][-20:]
        conn.recent_bms_sessions = [b for b in conn.recent_bms_sessions if b["event_ts"] >= cutoff][-12:]

    # ------------------------------------------------------------------
    # 4-Source Connector Readiness & Truth Reconstruction
    # ------------------------------------------------------------------

    def _recompute_connector(self, conn: ConnectorEvidence, now_ts: float) -> None:
        self._prune_windows(conn, now_ts)
        reasons: list[str] = []
        st = self.stations.get(conn.station_id)

        # Source 1: OCPP Heartbeat freshness F
        if conn.last_heartbeat_ts <= 0:
            hb_age = None
            f_score = 0.35
            ocpp_ok = False
            reasons.append("NO_HEARTBEAT_HISTORY")
        else:
            hb_age = max(0.0, now_ts - conn.last_heartbeat_ts)
            if hb_age <= HEARTBEAT_FRESH_SEC:
                f_score = 1.0
                ocpp_ok = True
            elif hb_age >= HEARTBEAT_DEAD_SEC:
                f_score = 0.0
                ocpp_ok = False
                reasons.append("STALE_HEARTBEAT")
            else:
                f_score = 1.0 - (hb_age - HEARTBEAT_FRESH_SEC) / (HEARTBEAT_DEAD_SEC - HEARTBEAT_FRESH_SEC)
                ocpp_ok = hb_age <= HEARTBEAT_STALE_SEC
                if not ocpp_ok:
                    reasons.append("STALE_HEARTBEAT")

        # Source 2a: Bayesian-smoothed charge-start & completion reliability
        active_attempts = [a for a in conn.recent_attempts if a["event_ts"] >= conn.last_recovery_ts]
        total_attempts = len(active_attempts)
        ok_starts = sum(1 for a in active_attempts if a.get("start_ok", True))
        ok_completes = sum(1 for a in active_attempts if a.get("completed_ok", True))
        s_score = (ok_starts + BAYESIAN_PRIOR_ALPHA * BAYESIAN_PRIOR_RATE) / (total_attempts + BAYESIAN_PRIOR_ALPHA)
        c_score = (ok_completes + BAYESIAN_PRIOR_ALPHA * BAYESIAN_PRIOR_RATE) / (total_attempts + BAYESIAN_PRIOR_ALPHA)

        failed_starts = total_attempts - ok_starts
        if failed_starts >= 2:
            reasons.append("RECENT_CHARGE_START_FAILURES")
        elif failed_starts == 1:
            reasons.append("SINGLE_START_FAILURE_WATCH")

        # Source 2b: Vehicle-BMS-verified power delivery P
        effective_kw = conn.rated_kw
        bms_ok = True
        if conn.recent_bms_sessions:
            latest_bms = conn.recent_bms_sessions[-1]
            post_fault = [
                b for b in conn.recent_bms_sessions
                if conn.last_fault_ts <= 0 or b["event_ts"] > conn.last_fault_ts
            ]
            recent = (post_fault or conn.recent_bms_sessions)[-3:]
            weights = [0.2, 0.3, 0.5][-len(recent):]
            weighted_ratio = sum(b["delivery_ratio"] * w for b, w in zip(recent, weights)) / sum(weights)

            if latest_bms["outcome"] in {"ZERO_POWER", "ABORTED"} or latest_bms["delivery_ratio"] < 0.15:
                p_score = 0.05
                effective_kw = 0.0
                bms_ok = False
                reasons.append("BMS_ZERO_POWER_SESSION")
            elif latest_bms["outcome"] == "DERATED" or latest_bms["delivery_ratio"] < POWER_DERATE_RATIO:
                cur_ratio = min(latest_bms["delivery_ratio"], weighted_ratio)
                p_score = max(0.15, cur_ratio)
                effective_kw = max(3.0, min(latest_bms["bms_received_kw"], conn.rated_kw * cur_ratio))
                bms_ok = False
                reasons.append("BMS_POWER_DERATED")
            else:
                p_score = min(1.0, weighted_ratio)
                effective_kw = conn.observed_kw_ema or (conn.rated_kw * weighted_ratio)
        elif conn.observed_kw_ema is not None:
            ratio = min(1.0, conn.observed_kw_ema / max(1.0, conn.rated_kw))
            p_score = ratio
            effective_kw = conn.observed_kw_ema
            if ratio < POWER_DERATE_RATIO:
                bms_ok = False
                reasons.append("METER_POWER_DERATED")
        else:
            p_score = 0.65
            reasons.append("NO_RECENT_POWER_EVIDENCE")

        # Source 3: CPO App / Payment Gateway status
        gw_status = (st.gateway_status if st else conn.gateway_status).upper()
        gateway_ok = gw_status == "ONLINE"
        if gw_status == "DOWN":
            reasons.append("CPO_APP_GATEWAY_DOWN")
        elif gw_status == "DEGRADED":
            reasons.append("CPO_APP_GATEWAY_DEGRADED")

        # Source 4: Live Driver Bay Check-In
        drv_status = (st.driver_report_status if st else conn.driver_report_status).upper()
        drv_ts = st.driver_report_ts if st else conn.driver_report_ts
        driver_recent = drv_ts > 0 and (now_ts - drv_ts) <= 1800.0
        driver_ok = (drv_status == "WORKING") or not driver_recent
        if driver_recent and drv_status != "WORKING":
            reasons.append(f"DRIVER_REPORT:{drv_status}")

        # Fault-history health H
        if conn.fault_code and conn.last_fault_ts > 0:
            fault_age = max(0.0, now_ts - conn.last_fault_ts)
            if fault_age < 900.0:
                h_score = max(0.0, 0.25 * (fault_age / 900.0))
                reasons.append(f"FAULT:{conn.fault_code}")
            else:
                h_score = 0.85
        elif conn.last_fault_ts > 0 and (now_ts - conn.last_fault_ts) < 900.0 and conn.last_recovery_ts <= conn.last_fault_ts:
            h_score = 0.7
        else:
            h_score = 1.0

        raw_score = 100.0 * (0.25 * f_score + 0.25 * s_score + 0.20 * c_score + 0.15 * p_score + 0.15 * h_score)
        if not gateway_ok:
            raw_score = min(raw_score, 32.0 if gw_status == "DOWN" else 58.0)
        if not driver_ok:
            raw_score = min(raw_score, 35.0)
        if "BMS_POWER_DERATED" in reasons or "METER_POWER_DERATED" in reasons:
            raw_score = min(raw_score, 74.0)
        conn.readiness_score = max(0.0, min(100.0, raw_score))
        conn.effective_kw = effective_kw

        conn.verification_signals = {
            "ocpp_ok": ocpp_ok,
            "bms_ok": bms_ok and failed_starts == 0,
            "gateway_ok": gateway_ok,
            "driver_ok": driver_ok,
            "verified_count": int(ocpp_ok) + int(bms_ok and failed_starts == 0) + int(gateway_ok) + int(driver_ok),
        }

        evidence_points = (1.0 if ocpp_ok else 0.0) + min(
            1.0, len(conn.recent_bms_sessions) * 0.35 + total_attempts * 0.2
        )
        conn.confidence = round(max(0.15, min(0.99, 0.25 + 0.37 * evidence_points)), 2)

        latest_bms_zero = bool(
            conn.recent_bms_sessions
            and conn.recent_bms_sessions[-1]["outcome"] in {"ZERO_POWER", "ABORTED"}
            and (now_ts - conn.recent_bms_sessions[-1]["event_ts"]) < 900.0
        )
        latest_bms_derated = bool(
            conn.recent_bms_sessions
            and (
                conn.recent_bms_sessions[-1]["outcome"] == "DERATED"
                or conn.recent_bms_sessions[-1]["delivery_ratio"] < POWER_DERATE_RATIO
            )
            and (now_ts - conn.recent_bms_sessions[-1]["event_ts"]) < 1200.0
        )

        if conn.reported_status in {"FAULTED", "UNAVAILABLE"}:
            conn.truth_state = ConnectorState.UNAVAILABLE
            reasons.append("CONFIRMED_OFFLINE_OR_FAULTED")
        elif conn.reported_status == "CHARGING" or conn.active_session_id is not None:
            conn.truth_state = ConnectorState.POWER_LIMITED if latest_bms_derated else ConnectorState.OCCUPIED
        elif (
            latest_bms_zero
            or failed_starts >= 2
            or gw_status == "DOWN"
            or not driver_ok
            or (conn.fault_code and (now_ts - conn.last_fault_ts) < 900.0)
        ):
            conn.truth_state = ConnectorState.AT_RISK
        elif latest_bms_derated or (
            conn.observed_kw_ema is not None and conn.observed_kw_ema / max(1.0, conn.rated_kw) < POWER_DERATE_RATIO
        ):
            conn.truth_state = ConnectorState.POWER_LIMITED
        elif hb_age is None or hb_age > HEARTBEAT_STALE_SEC or not gateway_ok or (not conn.recent_bms_sessions and total_attempts == 0 and hb_age > HEARTBEAT_FRESH_SEC):
            conn.truth_state = ConnectorState.UNVERIFIED
        elif conn.readiness_score >= 60.0:
            conn.truth_state = ConnectorState.VERIFIED_AVAILABLE
            if "VERIFIED_HEALTHY_EVIDENCE" not in reasons:
                reasons.append("VERIFIED_HEALTHY_EVIDENCE")
        else:
            conn.truth_state = ConnectorState.AT_RISK

        conn.reason_codes = list(dict.fromkeys(reasons))
        conn.diagnostic_summary, conn.ops_actions = self._build_diagnostic_brief(conn, hb_age, st)

    def _build_diagnostic_brief(
        self, conn: ConnectorEvidence, hb_age: float | None, st: StationInfo | None
    ) -> tuple[str, list[str]]:
        hb_str = f"{int(hb_age)}s old" if hb_age is not None else "missing"
        failed_starts = sum(1 for a in conn.recent_attempts if not a.get("start_ok", True))
        app_name = st.app_name if st else "CPO App"
        gw = st.gateway_status if st else conn.gateway_status

        if conn.truth_state == ConnectorState.VERIFIED_AVAILABLE:
            return (
                f"{conn.connector_id} passed all 4 checks (OCPP {hb_str}, BMS {conn.effective_kw:.0f} kW, "
                f"{app_name} gateway {gw}, driver check-in WORKING).",
                ["Ready for priority dispatch"],
            )
        if conn.truth_state == ConnectorState.AT_RISK:
            return (
                f"{conn.connector_id} claims '{conn.reported_status}' but failed verification (score {conn.readiness_score:.0f}/100): "
                f"HB={hb_str}, failed_starts={failed_starts}, gateway={gw}, driver_report={st.driver_report_status if st else conn.driver_report_status}.",
                [
                    "Divert approaching EVs to verified alternative hub",
                    f"Check {app_name} gateway / EVSE contactor logs",
                ],
            )
        if conn.truth_state == ConnectorState.POWER_LIMITED:
            return (
                f"{conn.connector_id} is POWER_LIMITED ({conn.effective_kw:.1f} kW observed vs "
                f"{conn.rated_kw:.0f} kW rated via BMS). Avoid for fast highway turnaround.",
                ["Inspect power module cooling & cabinet load sharing"],
            )
        if conn.truth_state == ConnectorState.UNVERIFIED:
            return (
                f"{conn.connector_id} reports '{conn.reported_status}' but is UNVERIFIED (HB {hb_str}, gateway {gw}).",
                ["Ping station controller & hold priority low-SoC routing"],
            )
        if conn.truth_state == ConnectorState.OCCUPIED:
            return (
                f"{conn.connector_id} is OCCUPIED (~{conn.expected_release_min:.0f} min remaining, {conn.effective_kw:.0f} kW).",
                ["Track live meter for connector release"],
            )
        return (
            f"{conn.connector_id} is confirmed UNAVAILABLE (status={conn.reported_status}).",
            ["Dispatch technician & exclude from routing"],
        )

    def _maybe_emit_connector_alert(
        self, conn: ConnectorEvidence, prev_state: ConnectorState, now_ts: float
    ) -> OperationalAlert | None:
        if prev_state == conn.truth_state:
            return None

        if conn.truth_state == ConnectorState.VERIFIED_AVAILABLE and prev_state in {
            ConnectorState.AT_RISK,
            ConnectorState.UNVERIFIED,
            ConnectorState.POWER_LIMITED,
            ConnectorState.UNAVAILABLE,
        }:
            for k in list(self._active_alert_keys):
                if k.startswith(f"CONN:{conn.connector_id}:"):
                    self._active_alert_keys.discard(k)
            key = f"CONN:{conn.connector_id}:RECOVERED"
            if (now_ts - self._alert_last_ts.get(key, 0.0)) < ALERT_COOLDOWN_SEC:
                return None
            self._alert_last_ts[key] = now_ts
            self.metrics["recoveries_detected"] += 1
            severity, title = "INFO", f"Recovery Verified: {conn.connector_id}"
            msg = f"{conn.connector_id} restored from {prev_state.value} to VERIFIED_AVAILABLE ({conn.effective_kw:.0f} kW)."
        elif conn.truth_state in {ConnectorState.AT_RISK, ConnectorState.UNAVAILABLE}:
            key = f"CONN:{conn.connector_id}:{conn.truth_state.value}"
            if key in self._active_alert_keys or (now_ts - self._alert_last_ts.get(key, 0.0)) < ALERT_COOLDOWN_SEC:
                return None
            self._active_alert_keys.add(key)
            self._alert_last_ts[key] = now_ts
            severity = "CRITICAL" if conn.reported_status == "AVAILABLE" else "HIGH"
            title = f"4-Source Trust Failure: {conn.connector_id}"
            msg = f"App claims {conn.reported_status}, stream truth flipped {prev_state.value} -> {conn.truth_state.value}."
        elif conn.truth_state in {ConnectorState.POWER_LIMITED, ConnectorState.UNVERIFIED}:
            key = f"CONN:{conn.connector_id}:{conn.truth_state.value}"
            if key in self._active_alert_keys or (now_ts - self._alert_last_ts.get(key, 0.0)) < ALERT_COOLDOWN_SEC:
                return None
            self._active_alert_keys.add(key)
            self._alert_last_ts[key] = now_ts
            severity, title = "MEDIUM", f"Degraded Trust: {conn.connector_id}"
            msg = f"{conn.connector_id} transitioned {prev_state.value} -> {conn.truth_state.value}."
        else:
            return None

        self.metrics["alerts_emitted"] += 1
        return OperationalAlert(
            alert_id=f"ALT-{conn.connector_id}-{int(now_ts * 1000) % 10_000_000}",
            severity=severity,
            entity_type="CONNECTOR",
            entity_id=conn.connector_id,
            title=title,
            message=msg,
            reason_codes=list(conn.reason_codes),
            diagnostic_summary=conn.diagnostic_summary,
            ops_actions=list(conn.ops_actions),
            created_ts=now_ts,
        )

    # ------------------------------------------------------------------
    # End-to-End Corridor Trip Planner (Pit Stops + ₹ Fare + Wallet + CO2)
    # ------------------------------------------------------------------

    def plan_corridor_trip(
        self,
        origin_name: str,
        dest_name: str,
        total_distance_km: float,
        start_soc: float = 24.0,
        battery_kwh: float = 50.0,
        vehicle_max_kw: float = 60.0,
        target_stop_soc: float = 80.0,
        origin_coords: tuple[float, float] | None = None,
        dest_coords: tuple[float, float] | None = None,
        preferred_station_ids: list[str] | None = None,
        selected_stop_ids: list[str] | None = None,
        route_polyline: list[list[float]] | None = None,
        route_distance_km: float | None = None,
        route_duration_min: float | None = None,
        external_chargers: list[dict[str, Any]] | None = None,
    ) -> dict[str, Any]:
        """Calculate direct/explicit-stop route metrics, discover along-route chargers, and quote fares."""
        now_ts = self.sim_clock_ts or time.time()
        dist_km = round(route_distance_km if route_distance_km and route_distance_km > 1 else total_distance_km, 1)
        ordered_stations = sorted(self.stations.values(), key=lambda s: s.km_from_origin)
        avg_speed_kph = max(22.0, float(self.corridor_conditions.get("avg_speed_kph", 64.0)))
        delay_min = max(0.0, float(self.corridor_conditions.get("delay_min", 0.0)))
        range_factor = max(0.65, min(1.15, float(self.corridor_conditions.get("range_factor", 1.0))))
        effective_km_per_kwh = EFFICIENCY_KM_PER_KWH * range_factor
        full_range_km = max(105.0, battery_kwh * effective_km_per_kwh)
        reserve_km = full_range_km * 0.16
        current_range_km = (start_soc / 100.0) * full_range_km
        preferred_set = set(preferred_station_ids or [])
        explicit_mode = selected_stop_ids is not None
        explicit_set = set(selected_stop_ids or [])

        def best_conn_for_station(st: StationInfo) -> ConnectorEvidence | None:
            conns = self._station_connectors(st.station_id)
            if not conns:
                return None
            order = {
                ConnectorState.VERIFIED_AVAILABLE: 0,
                ConnectorState.POWER_LIMITED: 1,
                ConnectorState.OCCUPIED: 2,
                ConnectorState.UNVERIFIED: 3,
                ConnectorState.AT_RISK: 4,
                ConnectorState.UNAVAILABLE: 5,
            }
            return min(conns, key=lambda c: (order[c.truth_state], -c.effective_kw))

        # Discover charging hubs along the actual road polyline WITHOUT modifying the route
        discoverable_chargers: list[dict[str, Any]] = []
        skipped_traps: list[dict[str, Any]] = []
        total_trapped_avoided_inr = 0.0

        for st in ordered_stations:
            best = best_conn_for_station(st)
            if not best:
                continue
            st_conns = self._station_connectors(st.station_id)
            conn_types = sorted({c.connector_type for c in st_conns})
            max_rated = max((c.rated_kw for c in st_conns), default=60.0)
            if route_polyline and len(route_polyline) >= 2:
                detour_km, along_km = point_to_polyline_metrics(st.lat, st.lon, route_polyline)
            else:
                detour_km, along_km = 0.6, round(st.km_from_origin, 1)
            detour_min = round(max(1.0, (detour_km * 2.0 / 36.0) * 60.0), 0) if detour_km >= 0.4 else 0.0
            sample_quote = compute_charge_quote(st, min(vehicle_max_kw, best.effective_kw), battery_kwh, 50.0)

            discoverable_chargers.append(
                {
                    "station_id": st.station_id,
                    "station_name": st.name,
                    "operator": st.operator,
                    "lat": st.lat,
                    "lon": st.lon,
                    "km_along_route": along_km,
                    "detour_km": detour_km,
                    "detour_minutes": detour_min,
                    "connector_id": best.connector_id,
                    "connector_types": conn_types,
                    "rated_kw": round(max_rated, 0),
                    "effective_kw": round(best.effective_kw, 0),
                    "truth_state": best.truth_state.value,
                    "verified_available": best.truth_state == ConnectorState.VERIFIED_AVAILABLE,
                    "readiness_score": round(best.readiness_score, 0),
                    "verification_signals": dict(best.verification_signals),
                    "app_name": st.app_name,
                    "tariff_inr_per_kwh": st.tariff_inr_per_kwh,
                    "supports_upi_roaming": st.supports_upi_roaming,
                    "min_wallet_preload_inr": st.min_wallet_preload_inr,
                    "est_charge_fare_inr": sample_quote["total_payable_inr"],
                    "amenities": list(st.amenities),
                    "is_preferred": st.station_id in preferred_set,
                    "added_to_route": st.station_id in explicit_set,
                    "google_maps_stop_url": build_google_maps_dir_url(destination=f"{st.lat},{st.lon}"),
                    "source": "chargeproof_network",
                }
            )

            if best.truth_state in {ConnectorState.AT_RISK, ConnectorState.UNAVAILABLE, ConnectorState.UNVERIFIED}:
                skipped_traps.append(
                    {
                        "station_id": st.station_id,
                        "station_name": st.name,
                        "km_from_origin": along_km,
                        "reported_status": best.reported_status,
                        "truth_state": best.truth_state.value,
                        "app_name": st.app_name,
                        "min_wallet_preload_inr": st.min_wallet_preload_inr,
                        "reasons": list(best.reason_codes),
                    }
                )
                if not st.supports_upi_roaming and st.min_wallet_preload_inr > 0:
                    total_trapped_avoided_inr += max(0.0, st.min_wallet_preload_inr - 180.0)

        # Optionally include external Google Places API (New) Search Along Route stations
        for ext in external_chargers or []:
            elat, elon = float(ext["lat"]), float(ext["lon"])
            if any(haversine_km(elat, elon, d["lat"], d["lon"]) < 0.8 for d in discoverable_chargers):
                continue
            detour_km, along_km = (
                point_to_polyline_metrics(elat, elon, route_polyline)
                if route_polyline and len(route_polyline) >= 2
                else (float(ext.get("route_leg_km", 1.5)), 0.0)
            )
            discoverable_chargers.append(
                {
                    "station_id": ext["place_id"],
                    "station_name": ext["name"],
                    "operator": "Google Places EV",
                    "lat": elat,
                    "lon": elon,
                    "km_along_route": along_km,
                    "detour_km": detour_km,
                    "detour_minutes": float(ext.get("route_leg_min", round((detour_km * 2 / 36) * 60))),
                    "connector_id": f"{ext['place_id']}-C1",
                    "connector_types": ext.get("connector_types", ["CCS2"]),
                    "rated_kw": round(float(ext.get("max_kw", 60.0)), 0),
                    "effective_kw": round(float(ext.get("max_kw", 60.0)), 0),
                    "truth_state": ConnectorState.UNVERIFIED.value,
                    "verified_available": False,
                    "readiness_score": 65.0,
                    "verification_signals": {"ocpp_ok": False, "bms_ok": False, "gateway_ok": True, "driver_ok": True},
                    "app_name": "Check On-Site App",
                    "tariff_inr_per_kwh": 20.0,
                    "supports_upi_roaming": True,
                    "min_wallet_preload_inr": 0.0,
                    "est_charge_fare_inr": round(battery_kwh * 0.5 * 20.0 * 1.18, 0),
                    "amenities": [],
                    "is_preferred": False,
                    "added_to_route": ext["place_id"] in explicit_set,
                    "google_maps_stop_url": build_google_maps_dir_url(destination=f"{elat},{elon}"),
                    "source": "google_places_sar",
                }
            )

        discoverable_chargers.sort(key=lambda c: (c["detour_km"] > 12.0, c["km_along_route"], c["detour_km"]))

        # Build stops list:
        # - In explicit user mode (`selected_stop_ids is not None`): ONLY include stations the user explicitly added!
        # - In legacy suggestion mode (`selected_stop_ids is None`): compute candidate stops without modifying UI routes.
        verified_stops: list[dict[str, Any]] = []
        total_fare_inr = 0.0
        total_charge_min = 0.0
        chargeproof_apps_needed: set[str] = set()

        def _append_stop_quote(chosen_st: StationInfo, chosen_conn: ConnectorEvidence, cur_km_ref: float, is_first: bool) -> float:
            nonlocal total_fare_inr, total_charge_min, total_trapped_avoided_inr
            arrival_soc = (
                max(10.0, start_soc - ((chosen_st.km_from_origin - cur_km_ref) / full_range_km) * 100.0)
                if is_first
                else max(16.0, target_stop_soc - ((chosen_st.km_from_origin - cur_km_ref) / full_range_km) * 100.0)
            )
            delta_pct = max(15.0, target_stop_soc - arrival_soc)
            quote = compute_charge_quote(
                chosen_st,
                min(vehicle_max_kw, chosen_conn.effective_kw),
                battery_kwh,
                delta_pct,
            )
            total_fare_inr += quote["total_payable_inr"]
            total_charge_min += quote["charge_minutes"]
            chargeproof_apps_needed.add(
                "Direct UPI / OCPI Pass" if chosen_st.supports_upi_roaming else chosen_st.app_name
            )
            if not chosen_st.supports_upi_roaming:
                total_trapped_avoided_inr += quote["trapped_wallet_inr"]
            eta_from_start = round(
                (chosen_st.km_from_origin / avg_speed_kph) * 60.0
                + delay_min * (chosen_st.km_from_origin / max(1.0, dist_km)),
                0,
            )
            verified_stops.append(
                {
                    "stop_number": len(verified_stops) + 1,
                    "station_id": chosen_st.station_id,
                    "station_name": chosen_st.name,
                    "connector_id": chosen_conn.connector_id,
                    "lat": chosen_st.lat,
                    "lon": chosen_st.lon,
                    "km_from_origin": round(chosen_st.km_from_origin, 1),
                    "eta_from_start_min": eta_from_start,
                    "arrival_soc_pct": round(arrival_soc, 0),
                    "target_soc_pct": round(arrival_soc + delta_pct, 0),
                    "truth_state": chosen_conn.truth_state.value,
                    "readiness_score": round(chosen_conn.readiness_score, 0),
                    "effective_kw": round(min(vehicle_max_kw, chosen_conn.effective_kw), 0),
                    "verification_signals": chosen_conn.verification_signals,
                    "amenities": list(chosen_st.amenities),
                    "is_preferred": chosen_st.station_id in preferred_set,
                    "google_maps_stop_url": build_google_maps_dir_url(
                        destination=f"{chosen_st.lat},{chosen_st.lon}"
                    ),
                    **quote,
                }
            )
            return chosen_st.km_from_origin

        cur_km = 0.0
        if explicit_mode:
            chosen_ordered = [st for st in ordered_stations if st.station_id in explicit_set]
            for st in chosen_ordered:
                best = best_conn_for_station(st)
                if best:
                    cur_km = _append_stop_quote(st, best, cur_km, len(verified_stops) == 0)
        elif current_range_km - reserve_km < dist_km or start_soc < 35.0:
            idx = 0
            while cur_km + (current_range_km - reserve_km) < dist_km or (
                not verified_stops and start_soc < 35.0 and ordered_stations
            ):
                reachable_limit = cur_km + max(15.0, current_range_km - reserve_km)
                candidates = [
                    s for s in ordered_stations if s.km_from_origin > cur_km + 2.0 and s.km_from_origin <= reachable_limit
                ]
                if not candidates:
                    forward = [s for s in ordered_stations if s.km_from_origin > cur_km]
                    candidates = forward[:2]
                if not candidates:
                    break
                scored_cands: list[tuple[float, StationInfo, ConnectorEvidence]] = []
                for s in candidates:
                    c = best_conn_for_station(s)
                    if not c:
                        continue
                    is_healthy = c.truth_state == ConnectorState.VERIFIED_AVAILABLE
                    if c.truth_state not in {ConnectorState.VERIFIED_AVAILABLE, ConnectorState.POWER_LIMITED, ConnectorState.OCCUPIED}:
                        continue
                    pref_bonus = 22.0 if (is_healthy and s.station_id in preferred_set) else 0.0
                    score = (
                        (120.0 if is_healthy else 35.0)
                        + pref_bonus
                        + (18.0 if s.supports_upi_roaming else -12.0)
                        + (s.km_from_origin - cur_km) * 0.45
                        - (s.tariff_inr_per_kwh * 0.8)
                    )
                    scored_cands.append((score, s, c))
                if not scored_cands:
                    break
                scored_cands.sort(key=lambda x: x[0], reverse=True)
                _, chosen_st, chosen_conn = scored_cands[0]
                cur_km = _append_stop_quote(chosen_st, chosen_conn, cur_km, len(verified_stops) == 0)
                current_range_km = (target_stop_soc / 100.0) * full_range_km
                idx += 1
                if idx >= 6 or (dist_km < 60.0 and len(verified_stops) >= 1):
                    break

        # Compute realistic journey charging cost even when user hasn't added any mandatory stops yet
        total_trip_kwh = dist_km / max(2.5, effective_km_per_kwh)
        usable_start_kwh = battery_kwh * max(0.0, (start_soc - 16.0) / 100.0)
        deficit_kwh = max(0.0, total_trip_kwh - usable_start_kwh)
        verified_rates = [d["tariff_inr_per_kwh"] for d in discoverable_chargers if d["verified_available"]]
        avg_rate = sum(verified_rates) / len(verified_rates) if verified_rates else 20.0
        est_trip_charge_kwh = round(deficit_kwh if deficit_kwh > 0 else min(total_trip_kwh, battery_kwh * 0.25), 1)
        est_trip_fare_inr = round(deficit_kwh * avg_rate * (1.0 + GST_RATE), 0) if deficit_kwh > 0 else 0.0
        if explicit_mode and not verified_stops:
            total_fare_inr = est_trip_fare_inr
            est_charge_min_forecast = round((deficit_kwh / max(15.0, min(vehicle_max_kw, 60.0))) * 60.0, 0) if deficit_kwh > 0 else 0.0
            total_charge_min = est_charge_min_forecast

        base_drive_min = (
            float(route_duration_min)
            if route_duration_min and route_duration_min > 0
            else (dist_km / avg_speed_kph) * 60.0
        )
        drive_minutes = round(base_drive_min + delay_min, 0)
        total_trip_minutes = round(drive_minutes + total_charge_min, 0)

        origin_param = f"{origin_coords[0]},{origin_coords[1]}" if origin_coords else f"{origin_name}, India"
        dest_param = f"{dest_coords[0]},{dest_coords[1]}" if dest_coords else f"{dest_name}, India"
        waypoints_param = [f"{s['lat']},{s['lon']}" for s in verified_stops]
        google_maps_url = build_google_maps_dir_url(
            destination=dest_param,
            origin=origin_param,
            waypoints=waypoints_param,
        )

        est_wallet_waste_without_cp = max(
            round(total_trapped_avoided_inr, 0),
            280.0 if dist_km > 120 else 120.0,
        )
        co2_saved_kg = round(dist_km * PETROL_CO2_KG_PER_KM, 1)

        return {
            "origin": origin_name,
            "destination": dest_name,
            "total_distance_km": dist_km,
            "drive_minutes": drive_minutes,
            "total_trip_minutes": total_trip_minutes,
            "avg_speed_kph": round(avg_speed_kph, 1),
            "traffic_level": self.corridor_conditions.get("traffic_level", "MODERATE"),
            "road_condition": self.corridor_conditions.get("road_condition", "SMOOTH_HIGHWAY"),
            "delay_min": round(delay_min, 0),
            "range_factor": round(range_factor, 2),
            "effective_range_km": round(full_range_km, 0),
            "weather": self.corridor_conditions.get("weather", "Clear"),
            "start_soc": round(start_soc, 0),
            "battery_kwh": round(battery_kwh, 1),
            "selected_stop_ids": list(selected_stop_ids or []),
            "pit_stops_count": len(verified_stops),
            "pit_stops": verified_stops,
            "discoverable_chargers": discoverable_chargers,
            "verified_along_route_count": sum(1 for c in discoverable_chargers if c["verified_available"]),
            "skipped_traps": skipped_traps,
            "preferred_stops_used": [s["station_id"] for s in verified_stops if s.get("is_preferred")],
            "estimated_trip_charge_kwh": est_trip_charge_kwh,
            "estimated_charging_fare_inr": est_trip_fare_inr,
            "total_fare_inr": round(total_fare_inr, 0),
            "total_charge_minutes": round(total_charge_min, 0),
            "wallet_waste_avoided_inr": round(est_wallet_waste_without_cp, 0),
            "apps_required": sorted(chargeproof_apps_needed) if chargeproof_apps_needed else ["Direct UPI / OCPI Pass"],
            "co2_saved_kg": co2_saved_kg,
            "google_maps_url": google_maps_url,
            "badge": {
                "title": "Clean Highway Pioneer" if dist_km > 100 else "Zero-Strand Commuter",
                "subtitle": f"Saved ~{co2_saved_kg} kg CO₂ & ₹{int(est_wallet_waste_without_cp)} wallet waste (simulated)",
            },
            "updated_ts": now_ts,
        }

    # ------------------------------------------------------------------
    # Vehicle Geofence + Arrival-Time Feasibility & Rerouting
    # ------------------------------------------------------------------

    def _handle_vehicle_telemetry(
        self, ev: dict[str, Any], event_ts: float, now_ts: float
    ) -> tuple[dict[str, Any] | None, dict[str, Any] | None, dict[str, Any] | None, list[dict[str, Any]]]:
        vid = str(ev["vehicle_id"])
        lat = float(ev["lat"])
        lon = float(ev["lon"])
        speed_kph = float(ev.get("speed_kph", 35.0))
        soc = float(ev["soc"])
        cap_kwh = float(ev.get("battery_capacity_kwh", 60.0))
        target_soc = float(ev.get("target_soc", 80.0))
        veh_max_kw = float(ev.get("vehicle_max_kw", 60.0))
        planned_station_id = ev.get("planned_station_id")
        planned_connector_id = ev.get("planned_connector_id")
        budget_min = float(ev.get("departure_budget_min", 45.0))

        prev_veh = self.vehicles.get(vid)
        prev_geo = prev_veh.inside_geofence_station_id if prev_veh else None
        prev_stage = prev_veh.last_proximity_stage if prev_veh else None
        prev_target_sid = (
            prev_veh.last_decision.get("recommended_station_id")
            if prev_veh and prev_veh.last_decision
            else (prev_veh.planned_station_id if prev_veh else None)
        )

        veh = VehicleState(
            vehicle_id=vid,
            lat=lat,
            lon=lon,
            speed_kph=speed_kph,
            soc=soc,
            battery_capacity_kwh=cap_kwh,
            target_soc=target_soc,
            vehicle_max_kw=veh_max_kw,
            planned_station_id=str(planned_station_id) if planned_station_id else None,
            planned_connector_id=str(planned_connector_id) if planned_connector_id else None,
            eta_minutes=float(ev.get("eta_minutes", 12.0)),
            departure_budget_min=budget_min,
            heading_deg=float(ev.get("heading_deg", 0.0)),
            inside_geofence_station_id=prev_geo,
            last_proximity_stage=prev_stage,
            last_event_ts=event_ts,
        )

        geo_event: dict[str, Any] | None = None
        current_geo: str | None = None
        for st in self.stations.values():
            if haversine_km(lat, lon, st.lat, st.lon) * 1000.0 <= st.geofence_radius_m:
                current_geo = st.station_id
                break
        if current_geo != prev_geo:
            veh.inside_geofence_station_id = current_geo
            geo_event = {
                "vehicle_id": vid,
                "transition": "ENTER" if current_geo else "EXIT",
                "station_id": current_geo or prev_geo,
                "event_ts": event_ts,
            }

        decision = self._evaluate_vehicle_routing(veh, now_ts)
        target_sid = (
            decision.get("recommended_station_id")
            if decision.get("decision") == DecisionType.REROUTE.value
            else (veh.planned_station_id or decision.get("recommended_station_id"))
        )
        target_st = self.stations.get(target_sid) if target_sid else None
        prox_event: dict[str, Any] | None = None

        if target_st:
            dist_km = round(haversine_km(lat, lon, target_st.lat, target_st.lon) * 1.32, 2)
            veh.distance_to_next_stop_km = dist_km
            if not ev.get("suppress_notifications"):
                prox_event = self._maybe_emit_proximity_notification(veh, target_st, dist_km, decision, now_ts)

        veh.last_decision = decision
        self.vehicles[vid] = veh
        self.latest_decisions[vid] = decision
        self.metrics["decisions_emitted"] += 1

        emitted_alerts: list[dict[str, Any]] = []
        if decision["decision"] == DecisionType.REROUTE.value:
            self.metrics["reroutes_triggered"] += 1
            if decision["baseline_would_fail"]:
                self.metrics["baseline_failures_avoided"] += 1
            reroute_key = f"REROUTE:{vid}:{decision['recommended_station_id']}"
            if reroute_key not in self._active_alert_keys and (
                now_ts - self._alert_last_ts.get(reroute_key, 0.0)
            ) >= ALERT_COOLDOWN_SEC:
                self._active_alert_keys.add(reroute_key)
                self._alert_last_ts[reroute_key] = now_ts
                alert = OperationalAlert(
                    alert_id=f"ALT-{vid}-{int(now_ts * 1000) % 10_000_000}",
                    severity="HIGH",
                    entity_type="VEHICLE",
                    entity_id=vid,
                    title=f"Live Reroute: {vid} -> {decision['recommended_station_id']}",
                    message=decision["explanation"],
                    reason_codes=decision["reason_codes"],
                    diagnostic_summary=decision["explanation"],
                    ops_actions=[f"Divert {vid} to {decision['recommended_connector_id']}"],
                    created_ts=now_ts,
                )
                self.alerts.insert(0, alert)
                self.alerts = self.alerts[:100]
                self.metrics["alerts_emitted"] += 1
                emitted_alerts.append(alert.to_dict())

        return decision, geo_event, prox_event, emitted_alerts

    def _maybe_emit_proximity_notification(
        self,
        veh: VehicleState,
        station: StationInfo,
        dist_km: float,
        decision: dict[str, Any],
        now_ts: float,
    ) -> dict[str, Any] | None:
        """Strictly deduplicated, cooldown-protected proximity alert triggered only inside radius."""
        prox_key = f"PROX:{veh.vehicle_id}:{station.station_id}"
        if dist_km > PROX_HYSTERESIS_KM:
            self._active_prox_keys.discard(prox_key)
            if veh.last_proximity_stage is not None:
                veh.last_proximity_stage = None
            return None

        if dist_km > PROX_RADIUS_KM:
            return None

        if prox_key in self._active_prox_keys:
            return None
        last_sent = self._prox_last_ts.get(prox_key, 0.0)
        if last_sent > 0 and (now_ts - last_sent) < PROX_COOLDOWN_SEC:
            return None

        self._active_prox_keys.add(prox_key)
        self._prox_last_ts[prox_key] = now_ts
        veh.last_proximity_stage = "PROXIMITY"

        conns = self._station_connectors(station.station_id)
        rec_cid = decision.get("recommended_connector_id")
        conn = next((c for c in conns if c.connector_id == rec_cid), conns[0] if conns else None)
        truth = conn.truth_state.value if conn else "VERIFIED_AVAILABLE"
        is_degraded = truth in {ConnectorState.AT_RISK.value, ConnectorState.UNAVAILABLE.value}
        eta_min = max(1, round((dist_km / max(24.0, veh.speed_kph)) * 60.0))
        fare = int(round(decision.get("estimated_fare_inr") or 0))
        kw = round(conn.effective_kw if conn else 60.0)
        status_phrase = (
            f"Issue reported — consider another bay"
            if is_degraded
            else f"Ready ({kw} kW verified)"
        )
        notif = {
            "notif_id": f"PROX-{veh.vehicle_id}-{station.station_id}-{int(now_ts * 1000) % 1_000_000}",
            "vehicle_id": veh.vehicle_id,
            "stage": "NEARBY",
            "distance_km": dist_km,
            "eta_minutes": eta_min,
            "station_id": station.station_id,
            "station_name": station.name,
            "connector_id": conn.connector_id if conn else None,
            "truth_state": truth,
            "app_name": station.app_name,
            "est_fare_inr": fare,
            "amenities": list(station.amenities),
            "severity": "CRITICAL" if is_degraded else "INFO",
            "title": f"Approaching {station.name} ({dist_km:.1f} km)",
            "body": (
                f"{dist_km:.1f} km ({eta_min} min) away • {status_phrase} • App: {station.app_name}"
                + (f" • Est. ₹{fare}" if fare > 0 else "")
            ),
            "google_maps_stop_url": build_google_maps_dir_url(destination=f"{station.lat},{station.lon}"),
            "created_ts": now_ts,
        }
        self.proximity_notifications.insert(0, notif)
        self.proximity_notifications = self.proximity_notifications[:20]
        self.metrics["alerts_emitted"] += 1
        return notif

    def _evaluate_vehicle_routing(self, veh: VehicleState, now_ts: float) -> dict[str, Any]:
        req_kwh = max(1.0, veh.battery_capacity_kwh * max(0.0, veh.target_soc - veh.soc) / 100.0)
        range_factor = max(0.65, min(1.15, float(self.corridor_conditions.get("range_factor", 1.0))))
        est_range_km = max(1.0, (veh.soc / 100.0) * veh.battery_capacity_kwh * EFFICIENCY_KM_PER_KWH * range_factor)

        if not self.connectors:
            return {
                "vehicle_id": veh.vehicle_id,
                "decision": DecisionType.HOLD_UNVERIFIED.value,
                "baseline_station_id": veh.planned_station_id,
                "baseline_connector_id": veh.planned_connector_id,
                "baseline_would_fail": False,
                "baseline_failure_reason": None,
                "recommended_station_id": None,
                "recommended_connector_id": None,
                "energy_required_kwh": round(req_kwh, 2),
                "energy_deliverable_kwh": 0.0,
                "feasibility_ratio": 0.0,
                "detour_min": 0.0,
                "estimated_charge_min": 0.0,
                "reason_codes": ["NO_CATALOG_AVAILABLE"],
                "explanation": "Waiting for station catalog stream.",
                "alternatives": [],
                "decision_ts": now_ts,
            }

        baseline_conn = self._pick_baseline_connector(veh)
        baseline_eta = self._estimate_eta_min(veh, baseline_conn.station_id)
        baseline_eval = self._score_candidate(veh, baseline_conn, req_kwh, est_range_km, baseline_eta)

        scored = [self._score_candidate(veh, c, req_kwh, est_range_km, baseline_eta) for c in self.connectors.values()]
        scored.sort(key=lambda c: c["utility_score"], reverse=True)

        best = scored[0]
        baseline_failed = baseline_conn.truth_state in {
            ConnectorState.AT_RISK,
            ConnectorState.UNAVAILABLE,
        } or (
            baseline_conn.truth_state == ConnectorState.POWER_LIMITED and baseline_eval["feasibility_ratio"] < 0.85
        ) or (
            baseline_conn.truth_state == ConnectorState.UNVERIFIED and baseline_conn.readiness_score < 50.0
        )

        if not best["reachable"]:
            decision_type = DecisionType.CRITICAL_LOW_SOC
        elif best["connector_id"] != baseline_conn.connector_id and (
            baseline_failed
            or baseline_conn.truth_state == ConnectorState.UNVERIFIED
            or (best["utility_score"] - baseline_eval["utility_score"] >= 14.0)
        ):
            decision_type = DecisionType.REROUTE
        elif best["truth_state"] == ConnectorState.UNVERIFIED.value:
            decision_type = DecisionType.HOLD_UNVERIFIED
        else:
            decision_type = DecisionType.PROCEED

        reason_codes = list(baseline_conn.reason_codes) if decision_type == DecisionType.REROUTE else list(best["reason_codes"])
        rec_st = self.stations.get(best["station_id"])
        quote = compute_charge_quote(rec_st, best["effective_kw"], veh.battery_capacity_kwh, max(10.0, veh.target_soc - veh.soc)) if rec_st else None

        if decision_type == DecisionType.REROUTE:
            explanation = (
                f"Normal apps route {veh.vehicle_id} to {baseline_conn.connector_id} ('{baseline_conn.reported_status}'), "
                f"but 4-source truth marks it {baseline_conn.truth_state.value}. "
                f"Rerouting to {best['connector_id']} ({best['effective_kw']:.0f} kW verified, "
                f"₹{int(quote['total_payable_inr']) if quote else 0} est. fare via {rec_st.app_name if rec_st else 'UPI'})."
            )
        elif decision_type == DecisionType.CRITICAL_LOW_SOC:
            explanation = f"CRITICAL: {veh.vehicle_id} at {veh.soc:.0f}% SoC needs urgent nearest stall {best['connector_id']}."
        else:
            explanation = f"{best['connector_id']} is {best['truth_state']} ({best['effective_kw']:.0f} kW verified)."

        return {
            "vehicle_id": veh.vehicle_id,
            "decision": decision_type.value,
            "baseline_station_id": baseline_conn.station_id,
            "baseline_connector_id": baseline_conn.connector_id,
            "baseline_reported_status": baseline_conn.reported_status,
            "baseline_truth_state": baseline_conn.truth_state.value,
            "baseline_would_fail": baseline_failed,
            "baseline_failure_reason": baseline_conn.reason_codes[0] if baseline_failed and baseline_conn.reason_codes else None,
            "recommended_station_id": best["station_id"],
            "recommended_connector_id": best["connector_id"],
            "recommended_truth_state": best["truth_state"],
            "recommended_readiness_score": best["readiness_score"],
            "energy_required_kwh": round(req_kwh, 2),
            "energy_deliverable_kwh": best["energy_deliverable_kwh"],
            "feasibility_ratio": best["feasibility_ratio"],
            "detour_min": best["detour_min"],
            "estimated_charge_min": best["estimated_charge_min"],
            "estimated_fare_inr": quote["total_payable_inr"] if quote else 0.0,
            "recommended_app": rec_st.app_name if rec_st else "Direct UPI",
            "reason_codes": reason_codes,
            "explanation": explanation,
            "alternatives": scored[:4],
            "decision_ts": now_ts,
        }

    def _pick_baseline_connector(self, veh: VehicleState) -> ConnectorEvidence:
        if veh.planned_connector_id and veh.planned_connector_id in self.connectors:
            return self.connectors[veh.planned_connector_id]
        if veh.planned_station_id:
            st_conns = self._station_connectors(veh.planned_station_id)
            if st_conns:
                avail = [c for c in st_conns if c.reported_status == "AVAILABLE"]
                return avail[0] if avail else st_conns[0]

        available = [c for c in self.connectors.values() if c.reported_status == "AVAILABLE"]
        pool = available if available else list(self.connectors.values())
        return min(pool, key=lambda c: self._estimate_eta_min(veh, c.station_id))

    def _estimate_eta_min(self, veh: VehicleState, station_id: str) -> float:
        if station_id == veh.planned_station_id and veh.eta_minutes > 0:
            return veh.eta_minutes
        st = self.stations.get(station_id)
        if not st:
            return 15.0
        road_km = haversine_km(veh.lat, veh.lon, st.lat, st.lon) * 1.32
        return max(1.0, (road_km / max(24.0, veh.speed_kph)) * 60.0)

    def _score_candidate(
        self,
        veh: VehicleState,
        conn: ConnectorEvidence,
        req_kwh: float,
        est_range_km: float,
        baseline_eta: float,
    ) -> dict[str, Any]:
        st = self.stations.get(conn.station_id)
        dist_km = haversine_km(veh.lat, veh.lon, st.lat, st.lon) * 1.32 if st else 4.0
        reachable = est_range_km >= dist_km * 1.15
        eta_min = self._estimate_eta_min(veh, conn.station_id)
        detour_min = max(0.0, eta_min - baseline_eta)
        wait_min = conn.expected_release_min if conn.truth_state == ConnectorState.OCCUPIED else 0.0

        usable_kw = min(veh.vehicle_max_kw, max(0.0, conn.effective_kw))
        if conn.truth_state in {ConnectorState.AT_RISK, ConnectorState.UNAVAILABLE}:
            usable_kw = 0.0

        avail_charge_min = max(0.0, veh.departure_budget_min - eta_min - wait_min)
        deliverable_kwh = usable_kw * (avail_charge_min / 60.0)
        feasibility = min(2.0, deliverable_kwh / max(0.5, req_kwh))
        est_charge_min = (req_kwh / max(1.0, usable_kw)) * 60.0 if usable_kw > 0 else 999.0

        state_bonus = {
            ConnectorState.VERIFIED_AVAILABLE: 45.0,
            ConnectorState.OCCUPIED: 12.0 if wait_min <= 8.0 else -15.0,
            ConnectorState.POWER_LIMITED: 15.0 if feasibility >= 1.0 else -25.0,
            ConnectorState.UNVERIFIED: -20.0,
            ConnectorState.AT_RISK: -80.0,
            ConnectorState.UNAVAILABLE: -100.0,
        }[conn.truth_state]

        feasibility_pts = min(32.0, feasibility * 26.0)
        if feasibility < 0.85:
            feasibility_pts -= (0.85 - feasibility) * 55.0
        trust_pts = conn.readiness_score * 0.35
        upi_bonus = 6.0 if (st and st.supports_upi_roaming) else -4.0
        detour_penalty = detour_min * 0.6 + wait_min * 1.1
        reach_penalty = 0.0 if reachable else -90.0

        utility = state_bonus + feasibility_pts + trust_pts + upi_bonus - detour_penalty + reach_penalty
        return {
            "station_id": conn.station_id,
            "station_name": st.name if st else conn.station_id,
            "connector_id": conn.connector_id,
            "truth_state": conn.truth_state.value,
            "reported_status": conn.reported_status,
            "readiness_score": round(conn.readiness_score, 1),
            "effective_kw": round(usable_kw, 1),
            "eta_min": round(eta_min, 1),
            "detour_min": round(detour_min, 1),
            "wait_min": round(wait_min, 1),
            "estimated_charge_min": round(est_charge_min, 1),
            "energy_deliverable_kwh": round(deliverable_kwh, 2),
            "feasibility_ratio": round(feasibility, 2),
            "reachable": reachable,
            "utility_score": round(utility, 2),
            "reason_codes": list(conn.reason_codes),
        }

    def snapshot(self) -> dict[str, Any]:
        now_ts = self.sim_clock_ts or time.time()
        raw_count = self.metrics["raw_events_received"]
        decisions = self.metrics["decisions_emitted"] + self.metrics["alerts_emitted"]
        noise_reduction = max(0.0, (1.0 - (decisions / max(1, raw_count))) * 100.0) if raw_count > 0 else 0.0
        avg_latency = (
            self.metrics["total_latency_ms"] / max(1, self.metrics["events_processed"])
            if self.metrics["events_processed"] > 0
            else 0.0
        )
        state_counts: dict[str, int] = {s.value: 0 for s in ConnectorState}
        for c in self.connectors.values():
            state_counts[c.truth_state.value] += 1

        return {
            "sim_clock_ts": now_ts,
            "stations": [s.to_dict() for s in self.stations.values()],
            "connectors": [
                c.to_readiness_dict(now_ts, self.stations.get(c.station_id)) for c in self.connectors.values()
            ],
            "vehicles": [v.to_dict() for v in self.vehicles.values()],
            "decisions": list(self.latest_decisions.values()),
            "alerts": [a.to_dict() for a in self.alerts[:30]],
            "proximity_notifications": list(self.proximity_notifications[:12]),
            "corridor_conditions": dict(self.corridor_conditions),
            "state_counts": state_counts,
            "metrics": {
                **self.metrics,
                "avg_processing_ms": round(avg_latency, 3),
                "noise_reduction_pct": round(noise_reduction, 1),
            },
        }
```

#### File: `chargeproof_engine/evaluation.py` (367 lines)

```python
"""Simulated 200-trip evaluation comparing Legacy App Status vs. ChargeProof.

All metrics produced here are explicitly simulated benchmark results against
synthetic ground-truth fault profiles (healthy, ghost stale heartbeat, handshake
abort / 0-kW BMS fault, power derating, confirmed fault, and recovery).
"""

from __future__ import annotations

import random
import time
from datetime import datetime, timezone
from typing import Any

from .engine import ChargeProofEngine
from .schemas import ConnectorState


def _iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def run_simulated_benchmark(num_trips: int = 200, seed: int = 42) -> dict[str, Any]:
    """Run deterministic Monte Carlo evaluation over N simulated charging trips."""
    rng = random.Random(seed)
    engine = ChargeProofEngine()
    base_ts = 1_795_860_000.0

    # Setup 6 stations x 3 connectors = 18 connectors
    stations = [
        ("ST-A", "Hub Alpha", 12.910, 77.620),
        ("ST-B", "Hub Beta", 12.930, 77.625),
        ("ST-C", "Hub Gamma", 12.950, 77.638),
        ("ST-D", "Hub Delta", 12.922, 77.652),
        ("ST-E", "Hub Echo", 12.968, 77.615),
        ("ST-F", "Hub Foxtrot", 12.900, 77.645),
    ]
    all_connectors: list[tuple[str, str, float]] = []
    for st_id, name, lat, lon in stations:
        conns = []
        for idx in range(1, 4):
            cid = f"{st_id}-C{idx}"
            rated = 60.0 if idx <= 2 else 30.0
            conns.append({"connector_id": cid, "connector_type": "CCS2", "rated_kw": rated})
            all_connectors.append((st_id, cid, rated))
        engine.process_event(
            {
                "event_id": f"CAT-{st_id}",
                "event_type": "STATION_CATALOG",
                "station_id": st_id,
                "name": name,
                "lat": lat,
                "lon": lon,
                "geofence_radius_m": 250.0,
                "connectors": conns,
                "event_ts": _iso(base_ts),
                "ingest_ts": _iso(base_ts),
            }
        )

    baseline_stranded = 0
    chargeproof_stranded = 0
    failed_start_truth_total = 0
    failed_start_detected = 0
    healthy_total = 0
    healthy_false_alarms = 0
    recovery_injected = 0
    recovery_detected = 0
    correct_state_preds = 0
    total_state_checks = 0
    decision_latencies_ms: list[float] = []

    # Assign initial realistic regimes per connector (persistent until transition)
    regimes: dict[str, str] = {}
    for _, cid, _ in all_connectors:
        r = rng.random()
        if r < 0.60:
            regimes[cid] = "HEALTHY"
        elif r < 0.76:
            regimes[cid] = "ZERO_POWER"
        elif r < 0.88:
            regimes[cid] = "DERATED"
        else:
            regimes[cid] = "STALE"

    for trip_idx in range(num_trips):
        t = base_ts + (trip_idx + 1) * 45.0
        # Realistic state transitions across ~15% of connectors per step
        for _, cid, _ in all_connectors:
            if rng.random() < 0.15:
                cur = regimes[cid]
                if cur == "HEALTHY":
                    regimes[cid] = rng.choice(["ZERO_POWER", "DERATED", "STALE"])
                elif cur in {"ZERO_POWER", "DERATED"}:
                    regimes[cid] = "HEALTHY"  # repaired / recovered
                else:
                    regimes[cid] = rng.choice(["HEALTHY", "STALE"])

        ground_truth_usable: dict[str, tuple[bool, float, ConnectorState]] = {}

        for st_id, cid, rated in all_connectors:
            regime = regimes[cid]
            if regime == "HEALTHY":
                # Healthy verified connector
                ground_truth_usable[cid] = (True, rated * 0.93, ConnectorState.VERIFIED_AVAILABLE)
                engine.process_event(
                    {
                        "event_id": f"HB-{trip_idx}-{cid}",
                        "event_type": "HEARTBEAT",
                        "station_id": st_id,
                        "connector_id": cid,
                        "event_ts": _iso(t - 5),
                        "ingest_ts": _iso(t - 4),
                    }
                )
                engine.process_event(
                    {
                        "event_id": f"ST-{trip_idx}-{cid}",
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st_id,
                        "connector_id": cid,
                        "status": "AVAILABLE",
                        "clear_fault": True,
                        "event_ts": _iso(t - 4),
                        "ingest_ts": _iso(t - 3),
                    }
                )
                engine.process_event(
                    {
                        "event_id": f"BMS-{trip_idx}-{cid}",
                        "event_type": "VEHICLE_BMS_SESSION",
                        "vehicle_id": f"EV-PROBE-{trip_idx}",
                        "station_id": st_id,
                        "connector_id": cid,
                        "session_id": f"S-{trip_idx}-{cid}",
                        "bms_requested_kw": rated,
                        "bms_received_kw": round(rated * 0.93, 1),
                        "session_outcome": "NORMAL",
                        "event_ts": _iso(t - 2),
                        "ingest_ts": _iso(t - 1),
                    }
                )
            elif regime == "ZERO_POWER":
                # Ghost dead unit: app says AVAILABLE, but BMS observed 0-kW / handshake failure
                ground_truth_usable[cid] = (False, 0.0, ConnectorState.AT_RISK)
                engine.process_event(
                    {
                        "event_id": f"ST-{trip_idx}-{cid}",
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st_id,
                        "connector_id": cid,
                        "status": "AVAILABLE",
                        "event_ts": _iso(t - 3),
                        "ingest_ts": _iso(t - 2),
                    }
                )
                engine.process_event(
                    {
                        "event_id": f"BMS-{trip_idx}-{cid}",
                        "event_type": "VEHICLE_BMS_SESSION",
                        "vehicle_id": f"EV-VICTIM-{trip_idx}",
                        "station_id": st_id,
                        "connector_id": cid,
                        "session_id": f"SF-{trip_idx}-{cid}",
                        "bms_requested_kw": rated,
                        "bms_received_kw": 0.0,
                        "session_outcome": "ZERO_POWER",
                        "event_ts": _iso(t - 2),
                        "ingest_ts": _iso(t - 1),
                    }
                )
            elif regime == "DERATED":
                # Power derated unit: app says AVAILABLE, delivers only 25% power
                ground_truth_usable[cid] = (True, rated * 0.25, ConnectorState.POWER_LIMITED)
                engine.process_event(
                    {
                        "event_id": f"HB-{trip_idx}-{cid}",
                        "event_type": "HEARTBEAT",
                        "station_id": st_id,
                        "connector_id": cid,
                        "event_ts": _iso(t - 5),
                        "ingest_ts": _iso(t - 4),
                    }
                )
                engine.process_event(
                    {
                        "event_id": f"ST-{trip_idx}-{cid}",
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st_id,
                        "connector_id": cid,
                        "status": "AVAILABLE",
                        "event_ts": _iso(t - 4),
                        "ingest_ts": _iso(t - 3),
                    }
                )
                engine.process_event(
                    {
                        "event_id": f"BMS-{trip_idx}-{cid}",
                        "event_type": "VEHICLE_BMS_SESSION",
                        "vehicle_id": f"EV-DRT-{trip_idx}",
                        "station_id": st_id,
                        "connector_id": cid,
                        "session_id": f"SD-{trip_idx}-{cid}",
                        "bms_requested_kw": rated,
                        "bms_received_kw": round(rated * 0.25, 1),
                        "session_outcome": "DERATED",
                        "event_ts": _iso(t - 2),
                        "ingest_ts": _iso(t - 1),
                    }
                )
            else:
                # Stale heartbeat ghost (app says AVAILABLE, heartbeat 300s old)
                ground_truth_usable[cid] = (False, 0.0, ConnectorState.UNVERIFIED)
                engine.process_event(
                    {
                        "event_id": f"HB-{trip_idx}-{cid}",
                        "event_type": "HEARTBEAT",
                        "station_id": st_id,
                        "connector_id": cid,
                        "event_ts": _iso(t - 280),
                        "ingest_ts": _iso(t - 279),
                    }
                )
                engine.process_event(
                    {
                        "event_id": f"ST-{trip_idx}-{cid}",
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st_id,
                        "connector_id": cid,
                        "status": "AVAILABLE",
                        "event_ts": _iso(t - 3),
                        "ingest_ts": _iso(t - 2),
                    }
                )

            # Check classification metrics
            pred_state = engine.connectors[cid].truth_state
            gt_usable, _, expected_state = ground_truth_usable[cid]
            total_state_checks += 1
            if pred_state == expected_state:
                correct_state_preds += 1
            if expected_state == ConnectorState.AT_RISK:
                failed_start_truth_total += 1
                if pred_state in {ConnectorState.AT_RISK, ConnectorState.UNAVAILABLE}:
                    failed_start_detected += 1
            if expected_state == ConnectorState.VERIFIED_AVAILABLE:
                healthy_total += 1
                if pred_state in {ConnectorState.AT_RISK, ConnectorState.UNAVAILABLE}:
                    healthy_false_alarms += 1

        # Test explicit recovery every 10th trip
        if trip_idx % 10 == 5:
            recovery_injected += 1
            engine.process_event(
                {
                    "event_id": f"REC-HB-{trip_idx}",
                    "event_type": "HEARTBEAT",
                    "station_id": "ST-A",
                    "connector_id": "ST-A-C1",
                    "event_ts": _iso(t),
                    "ingest_ts": _iso(t),
                }
            )
            engine.process_event(
                {
                    "event_id": f"REC-ST-{trip_idx}",
                    "event_type": "STATUS_NOTIFICATION",
                    "station_id": "ST-A",
                    "connector_id": "ST-A-C1",
                    "status": "AVAILABLE",
                    "clear_fault": True,
                    "event_ts": _iso(t),
                    "ingest_ts": _iso(t),
                }
            )
            engine.process_event(
                {
                    "event_id": f"REC-BMS-{trip_idx}",
                    "event_type": "VEHICLE_BMS_SESSION",
                    "vehicle_id": f"EV-REC-{trip_idx}",
                    "station_id": "ST-A",
                    "connector_id": "ST-A-C1",
                    "session_id": f"SR-{trip_idx}",
                    "bms_requested_kw": 60.0,
                    "bms_received_kw": 56.0,
                    "session_outcome": "NORMAL",
                    "event_ts": _iso(t),
                    "ingest_ts": _iso(t),
                }
            )
            ground_truth_usable["ST-A-C1"] = (True, 56.0, ConnectorState.VERIFIED_AVAILABLE)
            if engine.connectors["ST-A-C1"].truth_state == ConnectorState.VERIFIED_AVAILABLE:
                recovery_detected += 1

        # Simulate vehicle arrival request with realistic DC fast-charge time window
        planned_st, planned_cid, _ = rng.choice(all_connectors)
        req_soc = rng.uniform(18.0, 32.0)
        target_soc = rng.uniform(55.0, 68.0)
        cap_kwh = 50.0
        req_kwh = cap_kwh * (target_soc - req_soc) / 100.0
        budget_min = rng.uniform(48.0, 62.0)

        t0 = time.perf_counter()
        out = engine.process_event(
            {
                "event_id": f"TRIP-{trip_idx}",
                "event_type": "VEHICLE_TELEMETRY",
                "vehicle_id": f"EV-SIM-{trip_idx:03d}",
                "lat": rng.uniform(12.905, 12.965),
                "lon": rng.uniform(77.615, 77.650),
                "speed_kph": 38.0,
                "soc": req_soc,
                "battery_capacity_kwh": cap_kwh,
                "target_soc": target_soc,
                "vehicle_max_kw": 60.0,
                "planned_station_id": planned_st,
                "planned_connector_id": planned_cid,
                "departure_budget_min": budget_min,
                "event_ts": _iso(t),
                "ingest_ts": _iso(t),
            }
        )
        decision_latencies_ms.append((time.perf_counter() - t0) * 1000.0)
        decision = out["vehicle_decisions"][0]

        base_cid = decision["baseline_connector_id"]
        cp_cid = decision["recommended_connector_id"]

        base_usable, base_kw, _ = ground_truth_usable[base_cid]
        base_eta = engine._estimate_eta_min(engine.vehicles[f"EV-SIM-{trip_idx:03d}"], base_cid.rsplit("-", 1)[0])
        base_deliv = base_kw * max(0.0, budget_min - base_eta) / 60.0
        if not base_usable or base_deliv < req_kwh * 0.85:
            baseline_stranded += 1

        cp_usable, cp_kw, _ = ground_truth_usable[cp_cid]
        cp_eta = engine._estimate_eta_min(engine.vehicles[f"EV-SIM-{trip_idx:03d}"], cp_cid.rsplit("-", 1)[0])
        cp_deliv = cp_kw * max(0.0, budget_min - cp_eta) / 60.0
        if not cp_usable or cp_deliv < req_kwh * 0.85:
            chargeproof_stranded += 1

    base_rate = (baseline_stranded / num_trips) * 100.0
    cp_rate = (chargeproof_stranded / num_trips) * 100.0
    recall = (failed_start_detected / max(1, failed_start_truth_total)) * 100.0
    fa_rate = (healthy_false_alarms / max(1, healthy_total)) * 100.0
    acc = (correct_state_preds / max(1, total_state_checks)) * 100.0
    rec_rate = (recovery_detected / max(1, recovery_injected)) * 100.0
    avg_lat = sum(decision_latencies_ms) / max(1, len(decision_latencies_ms))
    raw_evts = engine.metrics["raw_events_received"]
    dec_evts = engine.metrics["decisions_emitted"] + engine.metrics["alerts_emitted"]
    noise_red = max(0.0, (1.0 - dec_evts / max(1, raw_evts)) * 100.0)

    return {
        "disclaimer": "Simulated evaluation results using synthetic OCPP + BMS fault injection; not real-world field validation.",
        "num_trips": num_trips,
        "baseline_stranded_arrivals": baseline_stranded,
        "chargeproof_stranded_arrivals": chargeproof_stranded,
        "baseline_stranded_rate_pct": round(base_rate, 1),
        "chargeproof_stranded_rate_pct": round(cp_rate, 1),
        "stranded_reduction_pct": round(max(0.0, base_rate - cp_rate), 1),
        "failed_start_detection_recall_pct": round(recall, 1),
        "healthy_false_alarm_rate_pct": round(fa_rate, 1),
        "readiness_classification_accuracy_pct": round(acc, 1),
        "recovery_detection_rate_pct": round(rec_rate, 1),
        "mean_decision_latency_ms": round(avg_lat, 3),
        "raw_events_processed": raw_evts,
        "noise_reduction_pct": round(noise_red, 1),
    }
```


---

## 14. Full Source Code Reference: FastAPI Bridge & SQLite Persistence (`backend/`)


#### File: `backend/requirements.txt` (5 lines)

```text
fastapi>=0.115.0
uvicorn[standard]>=0.32.0
pydantic>=2.9.0
httpx>=0.27.0
pytest>=8.3.0
```

#### File: `backend/main.py` (733 lines)

```python
"""FastAPI backend bridging Condense streams / local simulator to the Mission Control UI."""

from __future__ import annotations

import asyncio
import json
import os
import sqlite3
import sys
import time
from collections import deque
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from chargeproof_engine.engine import ChargeProofEngine  # noqa: E402
from chargeproof_engine.evaluation import run_simulated_benchmark  # noqa: E402
from chargeproof_engine.routing import (  # noqa: E402
    fetch_real_road_route,
    geocode_nominatim,
    reverse_geocode_nominatim,
    search_locations_osm,
    search_places_along_route_google,
)
from chargeproof_engine.schemas import ConnectorState  # noqa: E402
from simulator.sim import TelemetrySimulator  # noqa: E402
from simulator.topology import CITY_COORDS, PRESET_CORRIDORS  # noqa: E402

DB_PATH = Path(__file__).resolve().parent / "chargeproof.db"


class StreamRuntime:
    """In-memory runtime state + WebSocket connection manager + SQLite audit log."""

    def __init__(self) -> None:
        self.engine = ChargeProofEngine()
        self.sim = TelemetrySimulator(seed=2026, corridor_id="mumbai-pune")
        self.mode: str = "local"
        self.sim_running: bool = True
        self.start_soc: float = 22.0
        self.battery_kwh: float = 50.0
        self.vehicle_max_kw: float = 60.0
        self.target_stop_soc: float = 80.0
        self.preferred_station_ids: list[str] = []
        self.selected_stop_ids: list[str] = []
        self.google_maps_api_key: str | None = os.getenv("GOOGLE_MAPS_API_KEY", "").strip() or None
        self.route_data: dict[str, Any] = {
            "polyline": [],
            "encoded_polyline": "",
            "distance_km": 0.0,
            "duration_min": 0.0,
            "source": "osrm",
        }
        self.external_chargers: list[dict[str, Any]] = []
        self.recent_stream: deque[dict[str, Any]] = deque(maxlen=60)
        self.clients: set[WebSocket] = set()
        self.last_benchmark: dict[str, Any] | None = None
        self._lock = asyncio.Lock()
        self._init_db()

    def _init_db(self) -> None:
        with sqlite3.connect(DB_PATH) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS audit_log (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_ts REAL NOT NULL,
                    record_type TEXT NOT NULL,
                    entity_id TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    payload_json TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS route_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_ts REAL NOT NULL,
                    corridor_id TEXT NOT NULL,
                    origin TEXT NOT NULL,
                    destination TEXT NOT NULL,
                    distance_km REAL NOT NULL,
                    start_soc REAL NOT NULL,
                    battery_kwh REAL NOT NULL,
                    pit_stops_count INTEGER NOT NULL,
                    total_fare_inr REAL NOT NULL,
                    drive_minutes REAL NOT NULL,
                    google_maps_url TEXT NOT NULL
                )
                """
            )
            conn.commit()

    def _record_route_history(self, corridor: dict[str, Any], plan: dict[str, Any]) -> None:
        with sqlite3.connect(DB_PATH) as conn:
            conn.execute(
                """
                INSERT INTO route_history (
                    created_ts, corridor_id, origin, destination, distance_km,
                    start_soc, battery_kwh, pit_stops_count, total_fare_inr, drive_minutes, google_maps_url
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    time.time(),
                    corridor["corridor_id"],
                    corridor["origin"],
                    corridor["destination"],
                    corridor["distance_km"],
                    plan["start_soc"],
                    plan["battery_kwh"],
                    plan["pit_stops_count"],
                    plan["total_fare_inr"],
                    plan.get("drive_minutes", 0),
                    plan.get("google_maps_url", ""),
                ),
            )
            conn.commit()

    def get_route_history(self, limit: int = 8) -> list[dict[str, Any]]:
        with sqlite3.connect(DB_PATH) as conn:
            rows = conn.execute(
                """
                SELECT id, created_ts, corridor_id, origin, destination, distance_km,
                       start_soc, battery_kwh, pit_stops_count, total_fare_inr, drive_minutes, google_maps_url
                FROM route_history
                ORDER BY id DESC
                LIMIT ?
                """,
                (max(1, min(30, limit * 3)),),
            ).fetchall()
        seen: set[str] = set()
        items: list[dict[str, Any]] = []
        for r in rows:
            slug = f"{r[3]}->{r[4]}".lower()
            if slug in seen:
                continue
            seen.add(slug)
            items.append(
                {
                    "id": r[0],
                    "created_ts": r[1],
                    "corridor_id": r[2],
                    "origin": r[3],
                    "destination": r[4],
                    "distance_km": r[5],
                    "start_soc": r[6],
                    "battery_kwh": r[7],
                    "pit_stops_count": r[8],
                    "total_fare_inr": r[9],
                    "drive_minutes": r[10],
                    "google_maps_url": r[11],
                }
            )
            if len(items) >= limit:
                break
        return items

    def _log_audit(self, record_type: str, entity_id: str, summary: str, payload: dict[str, Any]) -> None:
        with sqlite3.connect(DB_PATH) as conn:
            conn.execute(
                "INSERT INTO audit_log (created_ts, record_type, entity_id, summary, payload_json) VALUES (?, ?, ?, ?, ?)",
                (time.time(), record_type, entity_id, summary, json.dumps(payload)),
            )
            conn.commit()

    def _resolve_endpoint_coords(
        self, name: str | None, coords: tuple[float, float] | None
    ) -> tuple[float, float] | None:
        if coords is not None:
            return coords
        if not name:
            return None
        key = name.strip().lower()
        # Normalize explicit bare city aliases without ever substring-snapping suburbs/streets
        bare = key.replace(", india", "").replace(", maharashtra", "").replace(", karnataka", "").replace(", rajasthan", "").replace(", delhi", "").strip()
        if bare in CITY_COORDS and "," not in bare:
            return CITY_COORDS[bare]
        geo = geocode_nominatim(name)
        if geo:
            return (geo["lat"], geo["lon"])
        if key in CITY_COORDS:
            return CITY_COORDS[key]
        return None

    def _recompute_route_geometry(self) -> None:
        c = self.sim.corridor
        o_coords = (float(c["origin_lat"]), float(c["origin_lon"]))
        d_coords = (float(c["dest_lat"]), float(c["dest_lon"]))
        wp_coords: list[tuple[float, float]] = []
        if self.selected_stop_ids:
            selected_set = set(self.selected_stop_ids)
            ordered = sorted(self.engine.stations.values(), key=lambda s: s.km_from_origin)
            for st in ordered:
                if st.station_id in selected_set:
                    wp_coords.append((st.lat, st.lon))
            for ext in self.external_chargers:
                if ext.get("place_id") in selected_set:
                    wp_coords.append((float(ext["lat"]), float(ext["lon"])))

        self.route_data = fetch_real_road_route(
            o_coords,
            d_coords,
            waypoint_coords=wp_coords,
            google_api_key=self.google_maps_api_key,
        )
        if self.google_maps_api_key and not wp_coords and not self.external_chargers:
            self.external_chargers = search_places_along_route_google(
                encoded_polyline=self.route_data.get("encoded_polyline", ""),
                origin_coords=o_coords,
                google_api_key=self.google_maps_api_key,
            )

    def bootstrap(
        self,
        corridor_id: str | None = "mumbai-pune",
        origin: str | None = None,
        destination: str | None = None,
        origin_coords: tuple[float, float] | None = None,
        dest_coords: tuple[float, float] | None = None,
        reset_stops: bool = True,
    ) -> None:
        self.engine = ChargeProofEngine()
        if reset_stops:
            self.selected_stop_ids = []
            self.external_chargers = []

        resolved_o = origin_coords
        resolved_d = dest_coords
        base_polyline: list[list[float]] | None = None
        is_preset = bool(corridor_id and corridor_id in PRESET_CORRIDORS and resolved_o is None and resolved_d is None)
        if not is_preset and origin and destination:
            resolved_o = self._resolve_endpoint_coords(origin, resolved_o)
            resolved_d = self._resolve_endpoint_coords(destination, resolved_d)
            if resolved_o and resolved_d:
                base_route = fetch_real_road_route(
                    resolved_o, resolved_d, google_api_key=self.google_maps_api_key
                )
                base_polyline = base_route.get("polyline")

        self.sim = TelemetrySimulator(
            seed=2026,
            corridor_id=corridor_id,
            origin=origin,
            destination=destination,
            origin_coords=resolved_o,
            dest_coords=resolved_d,
            route_polyline=base_polyline,
        )
        self.recent_stream.clear()
        now = time.time()
        for ev in self.sim.build_bootstrap_events(now_ts=now):
            self._ingest_one(ev)
        self._recompute_route_geometry()
        if self.last_benchmark is None:
            self.last_benchmark = run_simulated_benchmark(num_trips=200, seed=42)

    def _ingest_one(self, ev: dict[str, Any]) -> dict[str, Any]:
        res = self.engine.process_event(ev)
        self.recent_stream.appendleft(
            {
                "event_id": ev.get("event_id", "?"),
                "event_type": ev.get("event_type", "?"),
                "entity": ev.get("connector_id") or ev.get("vehicle_id") or ev.get("station_id") or "-",
                "status": res.get("status"),
                "reason": res.get("reason"),
                "processing_ms": res.get("processing_ms", 0.0),
                "ts": time.time(),
            }
        )
        for dec in res.get("vehicle_decisions", []):
            if dec.get("decision") == "REROUTE":
                self._log_audit("REROUTE", dec["vehicle_id"], dec["explanation"], dec)
        for alert in res.get("alerts", []):
            self._log_audit("ALERT", alert["entity_id"], alert["title"], alert)
        return res

    def apply_condense_webhook(self, payload: dict[str, Any]) -> dict[str, Any]:
        events = payload.get("events") if isinstance(payload.get("events"), list) else [payload]
        applied = 0
        for item in events:
            if not isinstance(item, dict):
                continue
            out_type = item.get("output_type")
            if out_type == "CONNECTOR_READINESS":
                cid = item["connector_id"]
                conn = self.engine._ensure_connector(cid, item["station_id"], float(item.get("rated_kw", 60.0)))
                conn.reported_status = item.get("reported_status", conn.reported_status)
                if item.get("truth_state") in {s.value for s in ConnectorState}:
                    conn.truth_state = ConnectorState(item["truth_state"])
                conn.readiness_score = float(item.get("readiness_score", conn.readiness_score))
                conn.effective_kw = float(item.get("effective_kw", conn.effective_kw))
                conn.reason_codes = list(item.get("reason_codes", []))
                conn.diagnostic_summary = item.get("diagnostic_summary", "")
                conn.ops_actions = list(item.get("ops_actions", []))
                self.recent_stream.appendleft(
                    {
                        "event_id": f"COND-{cid}",
                        "event_type": "CONDENSE_READINESS",
                        "entity": cid,
                        "status": "processed",
                        "reason": item.get("truth_state"),
                        "processing_ms": 0.4,
                        "ts": time.time(),
                    }
                )
                applied += 1
            elif out_type == "VEHICLE_DECISION":
                vid = item["vehicle_id"]
                self.engine.latest_decisions[vid] = item
                self._log_audit("CONDENSE_DECISION", vid, item.get("explanation", ""), item)
                applied += 1
            elif out_type == "OPERATIONAL_ALERT":
                self._log_audit("CONDENSE_ALERT", item.get("entity_id", "?"), item.get("title", ""), item)
                applied += 1
            elif out_type == "PROXIMITY_ALERT":
                self.engine.proximity_notifications.insert(0, item)
                self.engine.proximity_notifications = self.engine.proximity_notifications[:30]
                self._log_audit("CONDENSE_PROXIMITY", item.get("vehicle_id", "?"), item.get("title", ""), item)
                applied += 1
            elif out_type == "CORRIDOR_CONDITIONS":
                self.engine.corridor_conditions.update(item)
                applied += 1
            elif "event_type" in item:
                self._ingest_one(item)
                applied += 1

        if isinstance(payload.get("metrics"), dict):
            self.engine.metrics.update(payload["metrics"])
        return {"applied": applied, "mode": self.mode}

    def full_state(self) -> dict[str, Any]:
        snap = self.engine.snapshot()
        c = self.sim.corridor
        snap["mode"] = self.mode
        snap["sim_running"] = self.sim_running
        snap["preferred_station_ids"] = list(self.preferred_station_ids)
        snap["selected_stop_ids"] = list(self.selected_stop_ids)
        snap["route_geometry"] = self.route_data.get("polyline", [])
        snap["route_source"] = self.route_data.get("source", "osrm")
        snap["gmaps_api_enabled"] = bool(self.google_maps_api_key)
        effective_dist = self.route_data.get("distance_km") or c["distance_km"]
        snap["corridor"] = {
            "corridor_id": c["corridor_id"],
            "origin": c["origin"],
            "destination": c["destination"],
            "origin_lat": c["origin_lat"],
            "origin_lon": c["origin_lon"],
            "dest_lat": c["dest_lat"],
            "dest_lon": c["dest_lon"],
            "distance_km": effective_dist,
        }
        snap["trip_plan"] = self.engine.plan_corridor_trip(
            origin_name=c["origin"],
            dest_name=c["destination"],
            total_distance_km=effective_dist,
            start_soc=self.start_soc,
            battery_kwh=self.battery_kwh,
            vehicle_max_kw=self.vehicle_max_kw,
            target_stop_soc=self.target_stop_soc,
            origin_coords=(c["origin_lat"], c["origin_lon"]),
            dest_coords=(c["dest_lat"], c["dest_lon"]),
            preferred_station_ids=self.preferred_station_ids,
            selected_stop_ids=self.selected_stop_ids,
            route_polyline=self.route_data.get("polyline"),
            route_distance_km=self.route_data.get("distance_km"),
            route_duration_min=self.route_data.get("duration_min"),
            external_chargers=self.external_chargers,
        )
        snap["route_history"] = self.get_route_history(8)
        snap["recent_stream"] = list(self.recent_stream)[:25]
        snap["benchmark"] = self.last_benchmark
        return snap

    async def broadcast(self) -> None:
        if not self.clients:
            return
        message = json.dumps({"type": "state", "data": self.full_state()})
        dead: list[WebSocket] = []
        for ws in list(self.clients):
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.clients.discard(ws)


runtime = StreamRuntime()


async def _sim_loop() -> None:
    while True:
        await asyncio.sleep(3.0)
        if runtime.mode == "local" and runtime.sim_running:
            async with runtime._lock:
                # Heartbeats & traffic updates only (no wandering vehicles or popup notification spam)
                for ev in runtime.sim.generate_tick_events(now_ts=time.time(), include_fleet=False):
                    runtime._ingest_one(ev)
            await runtime.broadcast()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    runtime.bootstrap(corridor_id="mumbai-pune")
    task = asyncio.create_task(_sim_loop())
    try:
        yield
    finally:
        task.cancel()


app = FastAPI(
    title="ChargeProof Real-Time EV Charging Feasibility API",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ModeRequest(BaseModel):
    mode: str


class SimToggleRequest(BaseModel):
    running: bool


class CorridorRequest(BaseModel):
    corridor_id: str | None = None
    origin: str | None = None
    destination: str | None = None
    origin_lat: float | None = None
    origin_lon: float | None = None
    dest_lat: float | None = None
    dest_lon: float | None = None
    start_soc: float | None = None
    battery_kwh: float | None = None
    vehicle_max_kw: float | None = None
    preferred_station_ids: list[str] | None = None
    selected_stop_ids: list[str] | None = None
    google_maps_api_key: str | None = None


class RouteStopsRequest(BaseModel):
    selected_stop_ids: list[str] | None = None
    toggle_station_id: str | None = None


class GoogleMapsKeyRequest(BaseModel):
    api_key: str


class TripParamsRequest(BaseModel):
    start_soc: float = 22.0
    battery_kwh: float = 50.0
    vehicle_max_kw: float = 60.0
    target_stop_soc: float = 80.0
    preferred_station_ids: list[str] | None = None


class PreferredStopRequest(BaseModel):
    preferred_station_ids: list[str] | None = None
    toggle_station_id: str | None = None


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "mode": runtime.mode,
        "corridor": runtime.sim.corridor["corridor_id"],
        "events_processed": runtime.engine.metrics["events_processed"],
    }


@app.get("/api/state")
def get_state() -> dict[str, Any]:
    return runtime.full_state()


@app.post("/api/corridor")
async def switch_corridor(body: CorridorRequest) -> dict[str, Any]:
    async with runtime._lock:
        if body.start_soc is not None:
            runtime.start_soc = max(5.0, min(95.0, body.start_soc))
        if body.battery_kwh is not None:
            runtime.battery_kwh = max(12.0, min(160.0, body.battery_kwh))
        if body.vehicle_max_kw is not None:
            runtime.vehicle_max_kw = max(7.0, min(300.0, body.vehicle_max_kw))
        if body.preferred_station_ids is not None:
            runtime.preferred_station_ids = list(dict.fromkeys(body.preferred_station_ids))
        if body.google_maps_api_key:
            runtime.google_maps_api_key = body.google_maps_api_key.strip() or None

        o_coords = (body.origin_lat, body.origin_lon) if (body.origin_lat is not None and body.origin_lon is not None) else None
        d_coords = (body.dest_lat, body.dest_lon) if (body.dest_lat is not None and body.dest_lon is not None) else None

        runtime.bootstrap(
            corridor_id=body.corridor_id,
            origin=body.origin,
            destination=body.destination,
            origin_coords=o_coords,
            dest_coords=d_coords,
            reset_stops=body.selected_stop_ids is None,
        )
        if body.selected_stop_ids is not None:
            runtime.selected_stop_ids = list(dict.fromkeys(body.selected_stop_ids))
            runtime._recompute_route_geometry()
        state = runtime.full_state()
        runtime._record_route_history(runtime.sim.corridor, state["trip_plan"])
        state["route_history"] = runtime.get_route_history(8)
    await runtime.broadcast()
    return {"corridor": runtime.sim.corridor["corridor_id"], "state": state}


@app.post("/api/route/stops")
async def update_route_stops(body: RouteStopsRequest) -> dict[str, Any]:
    """Explicitly add/remove an EV charger stop on the calculated route."""
    async with runtime._lock:
        if body.selected_stop_ids is not None:
            runtime.selected_stop_ids = list(dict.fromkeys(body.selected_stop_ids))
        elif body.toggle_station_id:
            sid = body.toggle_station_id
            if sid in runtime.selected_stop_ids:
                runtime.selected_stop_ids = [x for x in runtime.selected_stop_ids if x != sid]
            else:
                runtime.selected_stop_ids.append(sid)
        runtime._recompute_route_geometry()
        state = runtime.full_state()
    await runtime.broadcast()
    return {"selected_stop_ids": runtime.selected_stop_ids, "state": state}


@app.post("/api/config/gmaps-key")
async def set_gmaps_key(body: GoogleMapsKeyRequest) -> dict[str, Any]:
    """Optionally attach a Google Maps API key at runtime for Routes API & Places Search Along Route."""
    async with runtime._lock:
        runtime.google_maps_api_key = body.api_key.strip() or None
        runtime.external_chargers = []
        runtime._recompute_route_geometry()
        state = runtime.full_state()
    await runtime.broadcast()
    return {"gmaps_api_enabled": bool(runtime.google_maps_api_key), "state": state}


@app.get("/api/location/search")
def search_locations(q: str = "") -> dict[str, Any]:
    """Search exact OpenStreetMap Nominatim/Photon places + known Indian EV city hubs."""
    query = q.strip().lower()
    results: list[dict[str, Any]] = []
    if query:
        for m in search_locations_osm(q):
            results.append(m)
    for name, coords in CITY_COORDS.items():
        if not query or name.startswith(query):
            if not any(abs(coords[0] - r["lat"]) < 0.005 and abs(coords[1] - r["lon"]) < 0.005 for r in results):
                results.append(
                    {
                        "name": name.title(),
                        "display_name": f"{name.title()}, India",
                        "lat": coords[0],
                        "lon": coords[1],
                    }
                )
    return {"results": results[:10]}


@app.get("/api/location/reverse")
def reverse_location(lat: float, lon: float) -> dict[str, Any]:
    """Resolve user GPS lat/lon to a readable location label."""
    label = reverse_geocode_nominatim(lat, lon) or f"My Location ({lat:.4f}, {lon:.4f})"
    return {"lat": lat, "lon": lon, "label": label}


@app.post("/api/trip/plan")
async def update_trip_params(body: TripParamsRequest) -> dict[str, Any]:
    async with runtime._lock:
        runtime.start_soc = max(5.0, min(95.0, body.start_soc))
        runtime.battery_kwh = max(20.0, min(120.0, body.battery_kwh))
        runtime.vehicle_max_kw = max(11.0, min(200.0, body.vehicle_max_kw))
        runtime.target_stop_soc = max(30.0, min(100.0, body.target_stop_soc))
        if body.preferred_station_ids is not None:
            runtime.preferred_station_ids = list(dict.fromkeys(body.preferred_station_ids))
    await runtime.broadcast()
    return {"state": runtime.full_state()}


@app.post("/api/trip/preferences")
async def update_preferred_stops(body: PreferredStopRequest) -> dict[str, Any]:
    async with runtime._lock:
        if body.preferred_station_ids is not None:
            runtime.preferred_station_ids = list(dict.fromkeys(body.preferred_station_ids))
        elif body.toggle_station_id:
            sid = body.toggle_station_id
            if sid in runtime.preferred_station_ids:
                runtime.preferred_station_ids = [x for x in runtime.preferred_station_ids if x != sid]
            else:
                runtime.preferred_station_ids.append(sid)
    await runtime.broadcast()
    return {"preferred_station_ids": runtime.preferred_station_ids, "state": runtime.full_state()}


@app.get("/api/routes/history")
def list_route_history(limit: int = 8) -> dict[str, Any]:
    return {
        "routes": runtime.get_route_history(limit),
        "preferred_station_ids": runtime.preferred_station_ids,
    }


@app.post("/api/ingest")
async def ingest_events(payload: dict[str, Any]) -> dict[str, Any]:
    events = payload.get("events") if isinstance(payload.get("events"), list) else [payload]
    results = []
    async with runtime._lock:
        for ev in events:
            if isinstance(ev, dict):
                results.append(runtime._ingest_one(ev))
    await runtime.broadcast()
    return {"count": len(results), "results": results}


@app.post("/api/condense/webhook")
async def condense_webhook(payload: dict[str, Any]) -> dict[str, Any]:
    async with runtime._lock:
        res = runtime.apply_condense_webhook(payload)
    await runtime.broadcast()
    return res


@app.post("/api/scenario/{name}")
async def trigger_scenario(name: str) -> dict[str, Any]:
    valid = {
        "ev017_hero",
        "inject_fault_st_b",
        "gateway_outage",
        "power_derate",
        "ghost_heartbeat",
        "heavy_traffic",
        "approach_alerts",
        "recovery",
        "chaos_dups",
        "reset",
    }
    if name not in valid:
        raise HTTPException(status_code=404, detail=f"Unknown scenario '{name}'")

    async with runtime._lock:
        if name == "reset":
            c = runtime.sim.corridor
            runtime.bootstrap(
                corridor_id=c["corridor_id"] if c["corridor_id"] in {"pune-jalgaon", "mumbai-pune", "delhi-jaipur", "bengaluru-metro"} else None,
                origin=c["origin"],
                destination=c["destination"],
            )
            results = [{"status": "reset"}]
        else:
            events = runtime.sim.build_scenario(name, now_ts=time.time())
            results = [runtime._ingest_one(ev) for ev in events]
    await runtime.broadcast()
    return {"scenario": name, "events_injected": len(results), "state": runtime.full_state()}


@app.post("/api/sim/toggle")
async def toggle_sim(body: SimToggleRequest) -> dict[str, Any]:
    runtime.sim_running = body.running
    await runtime.broadcast()
    return {"sim_running": runtime.sim_running}


@app.post("/api/mode")
async def switch_mode(body: ModeRequest) -> dict[str, Any]:
    if body.mode not in {"local", "condense"}:
        raise HTTPException(status_code=400, detail="mode must be 'local' or 'condense'")
    runtime.mode = body.mode
    if body.mode == "condense":
        runtime.sim_running = False
    await runtime.broadcast()
    return {"mode": runtime.mode, "sim_running": runtime.sim_running}


@app.post("/api/evaluate")
@app.get("/api/evaluate")
def evaluate_benchmark(trips: int = 200) -> dict[str, Any]:
    clamped = max(50, min(1000, trips))
    report = run_simulated_benchmark(num_trips=clamped, seed=42)
    runtime.last_benchmark = report
    return report


@app.get("/api/audit")
def get_audit(limit: int = 40) -> dict[str, Any]:
    with sqlite3.connect(DB_PATH) as conn:
        rows = conn.execute(
            "SELECT id, created_ts, record_type, entity_id, summary FROM audit_log ORDER BY id DESC LIMIT ?",
            (max(1, min(200, limit)),),
        ).fetchall()
    return {
        "records": [
            {"id": r[0], "created_ts": r[1], "record_type": r[2], "entity_id": r[3], "summary": r[4]}
            for r in rows
        ]
    }


@app.websocket("/ws/live")
async def websocket_live(ws: WebSocket) -> None:
    await ws.accept()
    runtime.clients.add(ws)
    try:
        await ws.send_text(json.dumps({"type": "state", "data": runtime.full_state()}))
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        runtime.clients.discard(ws)
    except Exception:
        runtime.clients.discard(ws)
```


---

## 15. Full Source Code Reference: Telemetry Simulator & Verified Indian Highway Topology (`simulator/`)


#### File: `simulator/topology.py` (850 lines)

```python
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
```

#### File: `simulator/sim.py` (758 lines)

```python
"""Multi-corridor deterministic & live-stream EV + 4-source telemetry simulator."""

from __future__ import annotations

import argparse
import json
import math
import random
import time
import urllib.request
import uuid
from datetime import datetime, timezone
from typing import Any

from .topology import build_vehicles_for_corridor, resolve_corridor


def _iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _eid(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}"


class TelemetrySimulator:
    """Stateful synthetic 4-stream generator for any Indian EV corridor."""

    def __init__(
        self,
        seed: int = 2026,
        corridor_id: str | None = "bengaluru-metro",
        origin: str | None = None,
        destination: str | None = None,
        origin_coords: tuple[float, float] | None = None,
        dest_coords: tuple[float, float] | None = None,
        route_polyline: list[list[float]] | None = None,
    ) -> None:
        self.rng = random.Random(seed)
        self.tick_count = 0
        self.corridor = resolve_corridor(
            corridor_id=corridor_id,
            origin=origin,
            destination=destination,
            origin_coords=origin_coords,
            dest_coords=dest_coords,
            route_polyline=route_polyline,
        )
        self.stations: list[dict[str, Any]] = self.corridor["stations"]
        self.vehicles: list[dict[str, Any]] = build_vehicles_for_corridor(self.corridor)
        self.faulted_connectors: set[str] = set()
        self.stale_connectors: set[str] = set()
        self.derated_connectors: set[str] = set()
        self.down_gateways: set[str] = set()
        self.heavy_traffic: bool = False

    def set_corridor(
        self,
        corridor_id: str | None = None,
        origin: str | None = None,
        destination: str | None = None,
        origin_coords: tuple[float, float] | None = None,
        dest_coords: tuple[float, float] | None = None,
        route_polyline: list[list[float]] | None = None,
    ) -> dict[str, Any]:
        self.corridor = resolve_corridor(
            corridor_id=corridor_id,
            origin=origin,
            destination=destination,
            origin_coords=origin_coords,
            dest_coords=dest_coords,
            route_polyline=route_polyline,
        )
        self.stations = self.corridor["stations"]
        self.vehicles = build_vehicles_for_corridor(self.corridor)
        self.faulted_connectors.clear()
        self.stale_connectors.clear()
        self.derated_connectors.clear()
        self.down_gateways.clear()
        self.heavy_traffic = False
        return self.corridor

    def build_bootstrap_events(self, now_ts: float | None = None) -> list[dict[str, Any]]:
        """Generate initial catalog + all 4 verification streams + fleet pings."""
        ts = now_ts or time.time()
        events: list[dict[str, Any]] = []

        for st in self.stations:
            st_id = st["station_id"]
            events.append(
                {
                    "event_id": _eid("CAT"),
                    "event_type": "STATION_CATALOG",
                    "event_ts": _iso(ts - 60),
                    "ingest_ts": _iso(ts - 59),
                    **st,
                }
            )
            # Source 3: CPO Gateway & Tariff stream
            events.append(
                {
                    "event_id": _eid("GW"),
                    "event_type": "CPO_GATEWAY_STATUS",
                    "station_id": st_id,
                    "app_name": st["app_name"],
                    "tariff_inr_per_kwh": st["tariff_inr_per_kwh"],
                    "min_wallet_preload_inr": st["min_wallet_preload_inr"],
                    "supports_upi_roaming": st["supports_upi_roaming"],
                    "gateway_status": "ONLINE",
                    "event_ts": _iso(ts - 30),
                    "ingest_ts": _iso(ts - 29),
                }
            )
            # Source 4: Recent Driver Check-In
            events.append(
                {
                    "event_id": _eid("DRV"),
                    "event_type": "DRIVER_REPORT",
                    "station_id": st_id,
                    "report_status": "WORKING",
                    "note": "Bay clear, QR & gun working smoothly",
                    "event_ts": _iso(ts - 90),
                    "ingest_ts": _iso(ts - 89),
                }
            )

            for conn in st["connectors"]:
                cid = conn["connector_id"]
                rated = conn["rated_kw"]
                if cid == "ST-01-C2" and len(self.stations) >= 6:
                    events.extend(
                        [
                            {
                                "event_id": _eid("HB"),
                                "event_type": "HEARTBEAT",
                                "station_id": st_id,
                                "connector_id": cid,
                                "event_ts": _iso(ts - 15),
                                "ingest_ts": _iso(ts - 14),
                            },
                            {
                                "event_id": _eid("ST"),
                                "event_type": "STATUS_NOTIFICATION",
                                "station_id": st_id,
                                "connector_id": cid,
                                "status": "CHARGING",
                                "event_ts": _iso(ts - 12),
                                "ingest_ts": _iso(ts - 11),
                            },
                            {
                                "event_id": _eid("SES"),
                                "event_type": "SESSION_EVENT",
                                "station_id": st_id,
                                "connector_id": cid,
                                "session_id": "SES-INIT-01",
                                "vehicle_id": "EV-901",
                                "phase": "START_OK",
                                "expected_duration_min": 14.0,
                                "event_ts": _iso(ts - 12),
                                "ingest_ts": _iso(ts - 11),
                            },
                            {
                                "event_id": _eid("MTR"),
                                "event_type": "METER_VALUES",
                                "station_id": st_id,
                                "connector_id": cid,
                                "session_id": "SES-INIT-01",
                                "power_kw": round(rated * 0.91, 1),
                                "event_ts": _iso(ts - 5),
                                "ingest_ts": _iso(ts - 4),
                            },
                        ]
                    )
                    continue

                if cid == "ST-04-C3":
                    events.append(
                        {
                            "event_id": _eid("ST"),
                            "event_type": "STATUS_NOTIFICATION",
                            "station_id": st_id,
                            "connector_id": cid,
                            "status": "FAULTED",
                            "fault_code": "GROUND_FAULT",
                            "event_ts": _iso(ts - 40),
                            "ingest_ts": _iso(ts - 39),
                        }
                    )
                    continue

                events.extend(
                    [
                        {
                            "event_id": _eid("HB"),
                            "event_type": "HEARTBEAT",
                            "station_id": st_id,
                            "connector_id": cid,
                            "event_ts": _iso(ts - 20),
                            "ingest_ts": _iso(ts - 19),
                        },
                        {
                            "event_id": _eid("ST"),
                            "event_type": "STATUS_NOTIFICATION",
                            "station_id": st_id,
                            "connector_id": cid,
                            "status": "AVAILABLE",
                            "event_ts": _iso(ts - 18),
                            "ingest_ts": _iso(ts - 17),
                        },
                        {
                            "event_id": _eid("BMS"),
                            "event_type": "VEHICLE_BMS_SESSION",
                            "vehicle_id": f"EV-HIST-{cid[-2:]}",
                            "station_id": st_id,
                            "connector_id": cid,
                            "session_id": _eid("HIST"),
                            "bms_requested_kw": rated,
                            "bms_received_kw": round(rated * 0.93, 1),
                            "battery_temp_c": 31.5,
                            "soc_start": 25.0,
                            "soc_end": 78.0,
                            "session_outcome": "NORMAL",
                            "event_ts": _iso(ts - 220),
                            "ingest_ts": _iso(ts - 218),
                        },
                    ]
                )

        cond = dict(self.corridor.get("conditions", {}))
        if cond:
            events.append(
                {
                    "event_id": _eid("TRF"),
                    "event_type": "CORRIDOR_TRAFFIC",
                    "event_ts": _iso(ts - 20),
                    "ingest_ts": _iso(ts - 19),
                    **cond,
                }
            )

        for v in self.vehicles:
            events.append(
                {
                    "event_id": _eid("VEH"),
                    "event_type": "VEHICLE_TELEMETRY",
                    "event_ts": _iso(ts),
                    "ingest_ts": _iso(ts),
                    "suppress_notifications": True,
                    **v,
                }
            )
        return events

    def generate_tick_events(
        self, now_ts: float | None = None, include_fleet: bool = False
    ) -> list[dict[str, Any]]:
        ts = now_ts or time.time()
        self.tick_count += 1
        events: list[dict[str, Any]] = []

        if not self.heavy_traffic and self.tick_count % 3 == 0:
            base_cond = dict(self.corridor.get("conditions", {}))
            if base_cond:
                jitter = self.rng.uniform(-3.0, 3.0)
                base_cond["avg_speed_kph"] = round(max(24.0, float(base_cond.get("avg_speed_kph", 64.0)) + jitter), 1)
                events.append(
                    {
                        "event_id": _eid("TRF"),
                        "event_type": "CORRIDOR_TRAFFIC",
                        "event_ts": _iso(ts),
                        "ingest_ts": _iso(ts),
                        **base_cond,
                    }
                )

        for st in self.stations:
            for conn in st["connectors"]:
                cid = conn["connector_id"]
                if cid in self.stale_connectors:
                    continue
                if self.tick_count % 2 == 0:
                    events.append(
                        {
                            "event_id": _eid("HB"),
                            "event_type": "HEARTBEAT",
                            "station_id": st["station_id"],
                            "connector_id": cid,
                            "event_ts": _iso(ts),
                            "ingest_ts": _iso(ts),
                        }
                    )

        if not include_fleet:
            return events

        station_lookup = {s["station_id"]: s for s in self.stations}
        for v in self.vehicles:
            target = station_lookup.get(v.get("planned_station_id") or self.stations[0]["station_id"])
            if target:
                dlat = target["lat"] - v["lat"]
                dlon = target["lon"] - v["lon"]
                dist = math.hypot(dlat, dlon)
                if dist > 0.008:
                    step = 0.004
                    v["lat"] = round(v["lat"] + (dlat / dist) * step, 6)
                    v["lon"] = round(v["lon"] + (dlon / dist) * step, 6)
                    v["heading_deg"] = round(math.degrees(math.atan2(dlon, dlat)) % 360, 1)
                    v["soc"] = round(max(16.0, v["soc"] - 0.1), 1)
                else:
                    v["soc"] = round(min(82.0, v["soc"] + 4.5), 1)
                    if v["soc"] >= 80.0 and v["vehicle_id"] != "EV-017":
                        next_st = self.rng.choice(self.stations)
                        v["planned_station_id"] = next_st["station_id"]
                        v["planned_connector_id"] = next_st["connectors"][0]["connector_id"]
                        v["soc"] = round(self.rng.uniform(18.0, 34.0), 1)
                v["eta_minutes"] = round(max(2.0, dist * 111.0 / 0.85), 1)

            events.append(
                {
                    "event_id": _eid("VEH"),
                    "event_type": "VEHICLE_TELEMETRY",
                    "event_ts": _iso(ts),
                    "ingest_ts": _iso(ts + self.rng.uniform(0.05, 0.5)),
                    "suppress_notifications": True,
                    **v,
                }
            )
        return events

    def build_scenario(self, name: str, now_ts: float | None = None) -> list[dict[str, Any]]:
        ts = now_ts or time.time()
        events: list[dict[str, Any]] = []
        st1 = self.stations[0]
        st2 = self.stations[min(1, len(self.stations) - 1)]
        st5 = self.stations[min(4, len(self.stations) - 1)]
        st4 = self.stations[min(3, len(self.stations) - 1)]

        if name == "ev017_hero":
            cid1 = st1["connectors"][0]["connector_id"]
            cid2 = st2["connectors"][0]["connector_id"]
            self.stale_connectors.add(cid1)
            self.faulted_connectors.add(cid1)
            events.extend(
                [
                    {
                        "event_id": _eid("HB"),
                        "event_type": "HEARTBEAT",
                        "station_id": st1["station_id"],
                        "connector_id": cid1,
                        "event_ts": _iso(ts - 365),
                        "ingest_ts": _iso(ts - 364),
                    },
                    {
                        "event_id": _eid("ST"),
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st1["station_id"],
                        "connector_id": cid1,
                        "status": "AVAILABLE",
                        "event_ts": _iso(ts - 15),
                        "ingest_ts": _iso(ts - 14),
                    },
                    {
                        "event_id": _eid("SES"),
                        "event_type": "SESSION_EVENT",
                        "station_id": st1["station_id"],
                        "connector_id": cid1,
                        "session_id": "SES-FAIL-1",
                        "vehicle_id": "EV-102",
                        "phase": "HANDSHAKE_FAIL",
                        "reason": "EVSE_PILOT_TIMEOUT",
                        "event_ts": _iso(ts - 120),
                        "ingest_ts": _iso(ts - 118),
                    },
                    {
                        "event_id": _eid("BMS"),
                        "event_type": "VEHICLE_BMS_SESSION",
                        "vehicle_id": "EV-105",
                        "station_id": st1["station_id"],
                        "connector_id": cid1,
                        "session_id": "SES-FAIL-2",
                        "bms_requested_kw": 55.0,
                        "bms_received_kw": 0.0,
                        "session_outcome": "ZERO_POWER",
                        "event_ts": _iso(ts - 45),
                        "ingest_ts": _iso(ts - 44),
                    },
                    {
                        "event_id": _eid("HB"),
                        "event_type": "HEARTBEAT",
                        "station_id": st2["station_id"],
                        "connector_id": cid2,
                        "event_ts": _iso(ts - 4),
                        "ingest_ts": _iso(ts - 3),
                    },
                    {
                        "event_id": _eid("ST"),
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st2["station_id"],
                        "connector_id": cid2,
                        "status": "AVAILABLE",
                        "clear_fault": True,
                        "event_ts": _iso(ts - 3),
                        "ingest_ts": _iso(ts - 2),
                    },
                    {
                        "event_id": _eid("BMS"),
                        "event_type": "VEHICLE_BMS_SESSION",
                        "vehicle_id": "EV-201",
                        "station_id": st2["station_id"],
                        "connector_id": cid2,
                        "session_id": "SES-GOOD-B1",
                        "bms_requested_kw": 58.0,
                        "bms_received_kw": 56.5,
                        "session_outcome": "NORMAL",
                        "event_ts": _iso(ts - 90),
                        "ingest_ts": _iso(ts - 89),
                    },
                ]
            )
            ev017 = next(v for v in self.vehicles if v["vehicle_id"] == "EV-017")
            # Ensure EV-017 is positioned approaching ST-01 with realistic SoC to reach ST-02 on long highways
            ev017["lat"] = round(st1["lat"] - (st1["lat"] - self.corridor["origin_lat"]) * 0.15, 5)
            ev017["lon"] = round(st1["lon"] - (st1["lon"] - self.corridor["origin_lon"]) * 0.15, 5)
            d_st2_km = math.hypot(st2["lat"] - ev017["lat"], st2["lon"] - ev017["lon"]) * 111.0 * 1.32
            needed_soc = (d_st2_km * 1.3) / (ev017["battery_capacity_kwh"] * 6.2) * 100.0
            ev017["soc"] = round(max(19.0, min(48.0, needed_soc)), 1)
            ev017["planned_station_id"] = st1["station_id"]
            ev017["planned_connector_id"] = cid1
            ev017["eta_minutes"] = 8.0
            events.append(
                {
                    "event_id": _eid("VEH"),
                    "event_type": "VEHICLE_TELEMETRY",
                    "event_ts": _iso(ts),
                    "ingest_ts": _iso(ts),
                    **ev017,
                }
            )

        elif name == "inject_fault_st_b":
            for conn in st2["connectors"]:
                cid = conn["connector_id"]
                self.faulted_connectors.add(cid)
                events.extend(
                    [
                        {
                            "event_id": _eid("ST"),
                            "event_type": "STATUS_NOTIFICATION",
                            "station_id": st2["station_id"],
                            "connector_id": cid,
                            "status": "AVAILABLE",
                            "event_ts": _iso(ts - 2),
                            "ingest_ts": _iso(ts - 1),
                        },
                        {
                            "event_id": _eid("BMS"),
                            "event_type": "VEHICLE_BMS_SESSION",
                            "vehicle_id": "EV-882",
                            "station_id": st2["station_id"],
                            "connector_id": cid,
                            "session_id": _eid("ABRT"),
                            "bms_requested_kw": 60.0,
                            "bms_received_kw": 0.0,
                            "session_outcome": "ABORTED",
                            "event_ts": _iso(ts - 1),
                            "ingest_ts": _iso(ts),
                        },
                    ]
                )
            ev017 = next(v for v in self.vehicles if v["vehicle_id"] == "EV-017")
            ev017["planned_station_id"] = st2["station_id"]
            ev017["planned_connector_id"] = st2["connectors"][0]["connector_id"]
            events.append(
                {
                    "event_id": _eid("VEH"),
                    "event_type": "VEHICLE_TELEMETRY",
                    "event_ts": _iso(ts),
                    "ingest_ts": _iso(ts),
                    **ev017,
                }
            )

        elif name == "gateway_outage":
            # Source 3 + Source 4 fault: CPO app payment server goes DOWN while charger claims AVAILABLE
            self.down_gateways.add(st2["station_id"])
            events.extend(
                [
                    {
                        "event_id": _eid("GW"),
                        "event_type": "CPO_GATEWAY_STATUS",
                        "station_id": st2["station_id"],
                        "gateway_status": "DOWN",
                        "event_ts": _iso(ts - 1),
                        "ingest_ts": _iso(ts),
                    },
                    {
                        "event_id": _eid("DRV"),
                        "event_type": "DRIVER_REPORT",
                        "station_id": st2["station_id"],
                        "report_status": "APP_FAILED",
                        "note": "Payment wallet server 504 timeout at bay",
                        "event_ts": _iso(ts),
                        "ingest_ts": _iso(ts),
                    },
                ]
            )

        elif name == "power_derate":
            cid5 = st5["connectors"][0]["connector_id"]
            self.derated_connectors.add(cid5)
            events.extend(
                [
                    {
                        "event_id": _eid("ST"),
                        "event_type": "STATUS_NOTIFICATION",
                        "station_id": st5["station_id"],
                        "connector_id": cid5,
                        "status": "AVAILABLE",
                        "event_ts": _iso(ts - 5),
                        "ingest_ts": _iso(ts - 4),
                    },
                    {
                        "event_id": _eid("BMS"),
                        "event_type": "VEHICLE_BMS_SESSION",
                        "vehicle_id": "EV-031",
                        "station_id": st5["station_id"],
                        "connector_id": cid5,
                        "session_id": _eid("DRT"),
                        "bms_requested_kw": 55.0,
                        "bms_received_kw": 11.2,
                        "session_outcome": "DERATED",
                        "event_ts": _iso(ts - 1),
                        "ingest_ts": _iso(ts),
                    },
                ]
            )
            if len(self.vehicles) >= 3:
                ev031 = self.vehicles[2]
                ev031["departure_budget_min"] = 24.0
                events.append(
                    {
                        "event_id": _eid("VEH"),
                        "event_type": "VEHICLE_TELEMETRY",
                        "event_ts": _iso(ts),
                        "ingest_ts": _iso(ts),
                        **ev031,
                    }
                )

        elif name == "ghost_heartbeat":
            cid4 = st4["connectors"][0]["connector_id"]
            self.stale_connectors.add(cid4)
            events.append(
                {
                    "event_id": _eid("HB"),
                    "event_type": "HEARTBEAT",
                    "station_id": st4["station_id"],
                    "connector_id": cid4,
                    "event_ts": _iso(ts - 260),
                    "ingest_ts": _iso(ts - 258),
                }
            )

        elif name == "heavy_traffic":
            self.heavy_traffic = True
            events.append(
                {
                    "event_id": _eid("TRF"),
                    "event_type": "CORRIDOR_TRAFFIC",
                    "corridor": f"{self.corridor['origin']} → {self.corridor['destination']}",
                    "avg_speed_kph": 36.0,
                    "traffic_level": "HEAVY",
                    "road_condition": "MONSOON_BOTTLENECK",
                    "delay_min": 34.0,
                    "range_factor": 0.84,
                    "weather": "Heavy Rain & Slow Traffic",
                    "event_ts": _iso(ts - 1),
                    "ingest_ts": _iso(ts),
                }
            )
            ev017 = next(v for v in self.vehicles if v["vehicle_id"] == "EV-017")
            ev017["speed_kph"] = 36.0
            ev017["eta_minutes"] = 22.0
            events.append(
                {
                    "event_id": _eid("VEH"),
                    "event_type": "VEHICLE_TELEMETRY",
                    "event_ts": _iso(ts),
                    "ingest_ts": _iso(ts),
                    **ev017,
                }
            )

        elif name == "approach_alerts":
            ev017 = next(v for v in self.vehicles if v["vehicle_id"] == "EV-017")
            target_st = st2 if st1["connectors"][0]["connector_id"] in self.faulted_connectors else st1
            ev017["planned_station_id"] = target_st["station_id"]
            ev017["planned_connector_id"] = target_st["connectors"][0]["connector_id"]
            for idx, (road_km, offset_s) in enumerate(((9.2, 4), (4.6, 2), (1.8, 0))):
                dlat = (road_km / 1.32) / 111.0
                ev017["lat"] = round(target_st["lat"] - dlat, 5)
                ev017["lon"] = round(target_st["lon"], 5)
                ev017["eta_minutes"] = round((road_km / max(24.0, ev017["speed_kph"])) * 60.0, 1)
                ev017["soc"] = round(max(14.0, ev017["soc"] - (0.8 if idx > 0 else 0.0)), 1)
                events.append(
                    {
                        "event_id": _eid("VEH"),
                        "event_type": "VEHICLE_TELEMETRY",
                        "event_ts": _iso(ts - offset_s),
                        "ingest_ts": _iso(ts - offset_s),
                        **ev017,
                    }
                )

        elif name == "recovery":
            self.stale_connectors.clear()
            self.faulted_connectors.clear()
            self.derated_connectors.clear()
            self.down_gateways.clear()
            self.heavy_traffic = False
            base_cond = dict(self.corridor.get("conditions", {}))
            if base_cond:
                events.append(
                    {
                        "event_id": _eid("TRF"),
                        "event_type": "CORRIDOR_TRAFFIC",
                        "event_ts": _iso(ts - 1),
                        "ingest_ts": _iso(ts),
                        **base_cond,
                    }
                )
            for st in self.stations:
                events.extend(
                    [
                        {
                            "event_id": _eid("GW"),
                            "event_type": "CPO_GATEWAY_STATUS",
                            "station_id": st["station_id"],
                            "gateway_status": "ONLINE",
                            "event_ts": _iso(ts - 2),
                            "ingest_ts": _iso(ts - 1),
                        },
                        {
                            "event_id": _eid("DRV"),
                            "event_type": "DRIVER_REPORT",
                            "station_id": st["station_id"],
                            "report_status": "WORKING",
                            "note": "Bay clear and charging verified",
                            "event_ts": _iso(ts - 1),
                            "ingest_ts": _iso(ts),
                        },
                    ]
                )
                for conn in st["connectors"]:
                    cid = conn["connector_id"]
                    rated = conn["rated_kw"]
                    events.extend(
                        [
                            {
                                "event_id": _eid("HB"),
                                "event_type": "HEARTBEAT",
                                "station_id": st["station_id"],
                                "connector_id": cid,
                                "event_ts": _iso(ts - 2),
                                "ingest_ts": _iso(ts - 1),
                            },
                            {
                                "event_id": _eid("ST"),
                                "event_type": "STATUS_NOTIFICATION",
                                "station_id": st["station_id"],
                                "connector_id": cid,
                                "status": "AVAILABLE",
                                "clear_fault": True,
                                "event_ts": _iso(ts - 1),
                                "ingest_ts": _iso(ts),
                            },
                            {
                                "event_id": _eid("BMS"),
                                "event_type": "VEHICLE_BMS_SESSION",
                                "vehicle_id": "EV-TEST-OK",
                                "station_id": st["station_id"],
                                "connector_id": cid,
                                "session_id": _eid("REC"),
                                "bms_requested_kw": rated,
                                "bms_received_kw": round(rated * 0.94, 1),
                                "session_outcome": "NORMAL",
                                "event_ts": _iso(ts),
                                "ingest_ts": _iso(ts),
                            },
                        ]
                    )

        elif name == "chaos_dups":
            dup_id = _eid("DUP")
            st3 = self.stations[min(2, len(self.stations) - 1)]
            cid3 = st3["connectors"][0]["connector_id"]
            base_evt = {
                "event_id": dup_id,
                "event_type": "HEARTBEAT",
                "station_id": st3["station_id"],
                "connector_id": cid3,
                "event_ts": _iso(ts),
                "ingest_ts": _iso(ts),
            }
            events.extend([base_evt, dict(base_evt), dict(base_evt)])
            events.append(
                {
                    "event_id": _eid("OOO"),
                    "event_type": "STATUS_NOTIFICATION",
                    "station_id": st3["station_id"],
                    "connector_id": cid3,
                    "status": "FAULTED",
                    "event_ts": _iso(ts - 5000),
                    "ingest_ts": _iso(ts),
                }
            )
            events.append({"event_id": "", "event_type": "BAD_SCHEMA"})

        return events


def push_events(url: str, events: list[dict[str, Any]], token: str | None = None) -> None:
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    for ev in events:
        data = json.dumps(ev).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=5.0) as resp:
            if resp.status >= 400:
                raise RuntimeError(f"HTTP {resp.status} pushing event {ev.get('event_id')}")


def main() -> None:
    parser = argparse.ArgumentParser(description="ChargeProof EV & 4-Source Telemetry Simulator")
    parser.add_argument("--mode", choices=["local", "condense"], default="local")
    parser.add_argument("--corridor", default="pune-jalgaon")
    parser.add_argument("--url", default="http://127.0.0.1:8008/api/ingest")
    parser.add_argument("--token", default="")
    parser.add_argument("--interval", type=float, default=1.5)
    parser.add_argument("--scenario", default="")
    args = parser.parse_args()

    sim = TelemetrySimulator(corridor_id=args.corridor)
    print(f"[ChargeProof Sim] Pushing {sim.corridor['origin']} -> {sim.corridor['destination']} -> {args.url}")
    push_events(args.url, sim.build_bootstrap_events(), args.token or None)

    if args.scenario:
        push_events(args.url, sim.build_scenario(args.scenario), args.token or None)
        return

    while True:
        push_events(args.url, sim.generate_tick_events(), args.token or None)
        time.sleep(args.interval)


if __name__ == "__main__":
    main()
```


---

## 16. Full Source Code Reference: Automated Verification Suite (`tests/`)


#### File: `pyproject.toml` (9 lines)

```toml
[project]
name = "chargeproof"
version = "1.0.0"
description = "Vehicle-verified EV charging feasibility engine for Condense Configure 2026"
requires-python = ">=3.11"

[tool.pytest.ini_options]
pythonpath = ["."]
testpaths = ["tests"]
```

#### File: `tests/test_engine.py` (301 lines)

```python
"""Unit & scenario tests for ChargeProof 4-source streaming engine and corridor trip planner."""

from __future__ import annotations

from datetime import datetime, timezone

from chargeproof_engine import ChargeProofEngine, ConnectorState, DecisionType
from chargeproof_engine.condense_transform import init, transform
from chargeproof_engine.engine import compute_charge_quote
from chargeproof_engine.evaluation import run_simulated_benchmark
from simulator.sim import TelemetrySimulator


def _iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def test_shift_left_deduplication_and_out_of_order() -> None:
    engine = ChargeProofEngine()
    now = 1_795_860_000.0
    engine.process_event(
        {
            "event_id": "CAT-1",
            "event_type": "STATION_CATALOG",
            "station_id": "ST-1",
            "name": "Hub 1",
            "lat": 12.92,
            "lon": 77.62,
            "connectors": [{"connector_id": "ST-1-C1", "rated_kw": 60.0}],
            "event_ts": _iso(now - 60),
        }
    )
    evt = {
        "event_id": "DUP-EVT-1",
        "event_type": "STATUS_NOTIFICATION",
        "station_id": "ST-1",
        "connector_id": "ST-1-C1",
        "status": "AVAILABLE",
        "event_ts": _iso(now),
    }
    first = engine.process_event(evt)
    second = engine.process_event(evt)
    assert first["status"] == "processed"
    assert second["status"] == "dropped"
    assert second["reason"] == "DUPLICATE_EVENT"
    assert engine.metrics["duplicates_dropped"] == 1

    old_fault = {
        "event_id": "OOO-EVT-1",
        "event_type": "STATUS_NOTIFICATION",
        "station_id": "ST-1",
        "connector_id": "ST-1-C1",
        "status": "FAULTED",
        "event_ts": _iso(now - 100),
    }
    engine.process_event(old_fault)
    assert engine.connectors["ST-1-C1"].reported_status == "AVAILABLE"
    assert engine.metrics["out_of_order_events"] == 1


def test_ev017_hero_reroute_and_midtrip_fault_flip() -> None:
    sim = TelemetrySimulator(seed=2026, corridor_id="bengaluru-metro")
    engine = ChargeProofEngine()
    now = 1_795_860_000.0

    for ev in sim.build_bootstrap_events(now_ts=now):
        engine.process_event(ev)

    for ev in sim.build_scenario("ev017_hero", now_ts=now + 10):
        engine.process_event(ev)

    assert engine.connectors["ST-01-C1"].truth_state == ConnectorState.AT_RISK
    ev017_dec = engine.latest_decisions["EV-017"]
    assert ev017_dec["decision"] == DecisionType.REROUTE.value
    assert ev017_dec["baseline_station_id"] == "ST-01"
    assert ev017_dec["baseline_would_fail"] is True
    assert ev017_dec["recommended_station_id"] != "ST-01"

    for ev in sim.build_scenario("inject_fault_st_b", now_ts=now + 20):
        engine.process_event(ev)

    assert engine.connectors["ST-02-C1"].truth_state == ConnectorState.AT_RISK
    new_dec = engine.latest_decisions["EV-017"]
    assert new_dec["decision"] == DecisionType.REROUTE.value
    assert new_dec["recommended_station_id"] not in {"ST-01", "ST-02"}


def test_four_source_gateway_outage_and_driver_report() -> None:
    sim = TelemetrySimulator(seed=11, corridor_id="pune-jalgaon")
    engine = ChargeProofEngine()
    now = 1_795_860_000.0

    for ev in sim.build_bootstrap_events(now_ts=now):
        engine.process_event(ev)

    assert engine.connectors["ST-02-C1"].verification_signals["verified_count"] == 4
    for ev in sim.build_scenario("gateway_outage", now_ts=now + 10):
        engine.process_event(ev)

    assert engine.connectors["ST-02-C1"].truth_state == ConnectorState.AT_RISK
    assert engine.connectors["ST-02-C1"].verification_signals["gateway_ok"] is False
    assert engine.connectors["ST-02-C1"].verification_signals["driver_ok"] is False

    for ev in sim.build_scenario("recovery", now_ts=now + 20):
        engine.process_event(ev)
    assert engine.connectors["ST-02-C1"].truth_state == ConnectorState.VERIFIED_AVAILABLE
    assert engine.connectors["ST-02-C1"].verification_signals["verified_count"] == 4


def test_pune_to_jalgaon_trip_planner_and_fare_percentage_quote() -> None:
    sim = TelemetrySimulator(seed=5, corridor_id="pune-jalgaon")
    engine = ChargeProofEngine()
    now = 1_795_860_000.0
    for ev in sim.build_bootstrap_events(now_ts=now):
        engine.process_event(ev)

    plan = engine.plan_corridor_trip(
        origin_name="Pune",
        dest_name="Jalgaon",
        total_distance_km=405.0,
        start_soc=22.0,
        battery_kwh=50.0,
        vehicle_max_kw=60.0,
    )
    assert plan["pit_stops_count"] >= 2
    assert plan["total_fare_inr"] > 0
    assert plan["co2_saved_kg"] > 30.0

    st = engine.stations["ST-02"]
    q10 = compute_charge_quote(st, 60.0, 50.0, 10.0)
    q100 = compute_charge_quote(st, 60.0, 50.0, 100.0)
    assert q10["total_payable_inr"] < q100["total_payable_inr"]
    assert q10["trapped_wallet_inr"] > 0  # Proprietary ₹500 wallet traps leftover balance on 10% charge


def test_power_derating_and_recovery_lifecycle() -> None:
    sim = TelemetrySimulator(seed=7, corridor_id="bengaluru-metro")
    engine = ChargeProofEngine()
    now = 1_795_860_000.0

    for ev in sim.build_bootstrap_events(now_ts=now):
        engine.process_event(ev)
    for ev in sim.build_scenario("power_derate", now_ts=now + 15):
        engine.process_event(ev)

    assert engine.connectors["ST-05-C1"].truth_state == ConnectorState.POWER_LIMITED
    assert engine.connectors["ST-05-C1"].effective_kw < 30.0

    for ev in sim.build_scenario("recovery", now_ts=now + 30):
        engine.process_event(ev)

    assert engine.connectors["ST-05-C1"].truth_state == ConnectorState.VERIFIED_AVAILABLE
    assert engine.connectors["ST-01-C1"].truth_state == ConnectorState.VERIFIED_AVAILABLE
    assert engine.metrics["recoveries_detected"] >= 2


def test_condense_transform_contract() -> None:
    init()
    now = 1_795_860_000.0
    cat_out = transform(
        {
            "key": "ST-1",
            "timestamp": int(now * 1000),
            "value": {
                "event_id": "CTF-CAT-1",
                "event_type": "STATION_CATALOG",
                "station_id": "ST-1",
                "name": "Condense Hub",
                "lat": 12.92,
                "lon": 77.62,
                "connectors": [{"connector_id": "ST-1-C1", "rated_kw": 60.0}],
                "event_ts": _iso(now),
            },
        }
    )
    assert isinstance(cat_out, dict)
    assert cat_out["value"]["output_type"] == "EVENT_ACK"

    dup_out = transform(
        {
            "key": "ST-1",
            "value": {
                "event_id": "CTF-CAT-1",
                "event_type": "STATION_CATALOG",
                "station_id": "ST-1",
                "lat": 12.92,
                "lon": 77.62,
            },
        }
    )
    assert dup_out is None


def test_simulated_benchmark_shows_clear_gain() -> None:
    report = run_simulated_benchmark(num_trips=100, seed=42)
    assert report["num_trips"] == 100
    assert report["chargeproof_stranded_rate_pct"] < report["baseline_stranded_rate_pct"]
    assert report["failed_start_detection_recall_pct"] >= 90.0
    assert report["healthy_false_alarm_rate_pct"] <= 5.0
    assert report["readiness_classification_accuracy_pct"] >= 85.0
    assert report["recovery_detection_rate_pct"] >= 90.0


def test_corridor_traffic_proximity_alerts_maps_and_preferred_stops() -> None:
    sim = TelemetrySimulator(seed=19, corridor_id="pune-jalgaon")
    engine = ChargeProofEngine()
    now = 1_795_860_000.0
    for ev in sim.build_bootstrap_events(now_ts=now):
        engine.process_event(ev)

    base_plan = engine.plan_corridor_trip(
        origin_name="Pune",
        dest_name="Jalgaon",
        total_distance_km=405.0,
        start_soc=22.0,
        battery_kwh=50.0,
        origin_coords=(18.5204, 73.8567),
        dest_coords=(21.0077, 75.5626),
        preferred_station_ids=["ST-03"],
    )
    assert "https://www.google.com/maps/dir/?" in base_plan["google_maps_url"]
    assert "dir_action=navigate" in base_plan["google_maps_url"]
    assert "%7C" in base_plan["google_maps_url"] or base_plan["pit_stops_count"] == 1
    assert base_plan["pit_stops"][0]["amenities"]

    # Inject heavy traffic & monsoon bottleneck
    for ev in sim.build_scenario("heavy_traffic", now_ts=now + 10):
        engine.process_event(ev)
    heavy_plan = engine.plan_corridor_trip(
        origin_name="Pune",
        dest_name="Jalgaon",
        total_distance_km=405.0,
        start_soc=22.0,
        battery_kwh=50.0,
    )
    assert heavy_plan["traffic_level"] == "HEAVY"
    assert heavy_plan["drive_minutes"] > base_plan["drive_minutes"]
    assert heavy_plan["effective_range_km"] < base_plan["effective_range_km"]

    # Explicit empty stop list preserves original route without forcing chargers into waypoints
    direct_plan = engine.plan_corridor_trip(
        origin_name="Pune",
        dest_name="Jalgaon",
        total_distance_km=405.0,
        start_soc=22.0,
        battery_kwh=50.0,
        origin_coords=(18.5204, 73.8567),
        dest_coords=(21.0077, 75.5626),
        selected_stop_ids=[],
    )
    assert direct_plan["pit_stops_count"] == 0
    assert "waypoints=" not in direct_plan["google_maps_url"]
    assert len(direct_plan["discoverable_chargers"]) >= 5

    # Proximity notification triggers strictly ONCE inside radius and deduplicates repeated ticks
    for ev in sim.build_scenario("approach_alerts", now_ts=now + 20):
        engine.process_event(ev)
    assert len(engine.proximity_notifications) == 1
    assert engine.proximity_notifications[0]["stage"] == "NEARBY"


def test_coordinate_precision_and_no_substring_snap(monkeypatch) -> None:
    from backend.main import StreamRuntime
    from chargeproof_engine.routing import _score_geo_candidate, point_to_polyline_metrics
    from simulator.topology import PRESET_CORRIDORS, resolve_corridor

    # Populate city/suburb must strongly outrank district/taluka administrative polygon centroids
    city_score = _score_geo_candidate("Jalgaon", "Jalgaon", "Jalgaon, Maharashtra, India", "city", "place")
    admin_score = _score_geo_candidate("Jalgaon", "Jalgaon", "Jalgaon, Maharashtra, India", "administrative", "boundary")
    assert city_score > admin_score + 100

    # Specific suburbs must NOT substring-snap to bare city center coordinates
    monkeypatch.setattr(
        "backend.main.geocode_nominatim",
        lambda q: {"lat": 18.55128, "lon": 73.94166, "label": "Kharadi", "matches": []}
        if "kharadi" in q.lower()
        else None,
    )
    rt = StreamRuntime()
    resolved = rt._resolve_endpoint_coords("Kharadi, Pune", None)
    assert resolved == (18.55128, 73.94166)
    assert rt._resolve_endpoint_coords("Pune", None) == (18.5204, 73.8567)

    # Verified Newase Phata preset lies on actual NH-753F location (not 6 km north)
    newasa = next(s for s in PRESET_CORRIDORS["pune-jalgaon"]["stations"] if "Newasa" in s["name"])
    assert abs(newasa["lat"] - 19.52151) < 0.002 and abs(newasa["lon"] - 74.96035) < 0.002

    # Short intra-city route keeps exact local distance and places dynamic hubs on the route polyline
    monkeypatch.setattr("chargeproof_engine.routing.reverse_highway_stop_name", lambda lat, lon: None)
    local_poly = [[18.5204 + i * 0.004, 73.8567 + i * 0.006] for i in range(15)]
    custom = resolve_corridor(
        origin="Shivajinagar, Pune",
        destination="Kharadi, Pune",
        origin_coords=(18.5204, 73.8567),
        dest_coords=(18.55128, 73.94166),
        route_polyline=local_poly,
    )
    assert custom["distance_km"] < 15.0
    for st in custom["stations"]:
        det_km, _ = point_to_polyline_metrics(st["lat"], st["lon"], local_poly)
        assert det_km <= 0.1
```

#### File: `tests/test_api.py` (103 lines)

```python
"""FastAPI API, corridor search, 4-source scenario & webhook integration tests."""

from __future__ import annotations

from fastapi.testclient import TestClient

from backend.main import app


def test_api_corridors_scenarios_and_condense_webhook() -> None:
    with TestClient(app) as client:
        res = client.get("/api/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

        # Switch corridor dynamically to Pune -> Jalgaon (direct route, 0 forced charger stops)
        pj = client.post(
            "/api/corridor",
            json={"origin": "Pune", "destination": "Jalgaon", "start_soc": 22, "battery_kwh": 50},
        )
        assert pj.status_code == 200
        pj_state = pj.json()["state"]
        assert pj_state["corridor"]["origin"] == "Pune"
        assert pj_state["corridor"]["destination"] == "Jalgaon"
        assert pj_state["trip_plan"]["pit_stops_count"] == 0
        assert "waypoints=" not in pj_state["trip_plan"]["google_maps_url"]
        assert len(pj_state["trip_plan"]["discoverable_chargers"]) >= 4
        assert len(pj_state["route_geometry"]) >= 2

        # Explicitly click "+ Add to Route" on one discoverable charger
        add_stop = client.post("/api/route/stops", json={"toggle_station_id": "ST-02"})
        assert add_stop.status_code == 200
        assert add_stop.json()["selected_stop_ids"] == ["ST-02"]
        assert add_stop.json()["state"]["trip_plan"]["pit_stops_count"] == 1

        # Search arbitrary custom route Nashik -> Nagpur
        custom = client.post(
            "/api/corridor",
            json={"origin": "Nashik", "destination": "Nagpur", "start_soc": 20, "battery_kwh": 55},
        )
        assert custom.status_code == 200
        assert custom.json()["state"]["corridor"]["origin"] == "Nashik"
        assert len(custom.json()["state"]["stations"]) == 5
        assert custom.json()["state"]["trip_plan"]["pit_stops_count"] == 0

        loc = client.get("/api/location/search?q=Pune")
        assert loc.status_code == 200
        assert any(r["name"] == "Pune" for r in loc.json()["results"])

        # Trigger hero EV-017 scenario + gateway outage + chaos
        hero = client.post("/api/scenario/ev017_hero")
        assert hero.status_code == 200
        ev017 = next(d for d in hero.json()["state"]["decisions"] if d["vehicle_id"] == "EV-017")
        assert ev017["decision"] == "REROUTE"
        assert ev017["baseline_would_fail"] is True

        gw = client.post("/api/scenario/gateway_outage")
        assert gw.status_code == 200
        assert any(c["gateway_status"] == "DOWN" for c in gw.json()["state"]["connectors"])

        chaos = client.post("/api/scenario/chaos_dups")
        assert chaos.status_code == 200
        metrics = chaos.json()["state"]["metrics"]
        assert metrics["duplicates_dropped"] >= 2
        assert metrics["invalid_events_dropped"] >= 1

        hook = client.post(
            "/api/condense/webhook",
            json={
                "events": [
                    {
                        "output_type": "CONNECTOR_READINESS",
                        "connector_id": "ST-01-C1",
                        "station_id": "ST-01",
                        "rated_kw": 60.0,
                        "effective_kw": 58.0,
                        "reported_status": "AVAILABLE",
                        "truth_state": "VERIFIED_AVAILABLE",
                        "readiness_score": 94.0,
                        "reason_codes": ["VERIFIED_HEALTHY_EVIDENCE"],
                    }
                ]
            },
        )
        assert hook.status_code == 200
        assert hook.json()["applied"] == 1

        # Verify heavy traffic, strictly deduplicated proximity alert, preferences & route history
        traf = client.post("/api/scenario/heavy_traffic")
        assert traf.status_code == 200
        assert traf.json()["state"]["trip_plan"]["traffic_level"] == "HEAVY"

        prox = client.post("/api/scenario/approach_alerts")
        assert prox.status_code == 200
        assert len(prox.json()["state"]["proximity_notifications"]) == 1

        pref = client.post("/api/trip/preferences", json={"toggle_station_id": "ST-03"})
        assert pref.status_code == 200
        assert "ST-03" in pref.json()["preferred_station_ids"]

        hist = client.get("/api/routes/history")
        assert hist.status_code == 200
        assert any(r["origin"] == "Nashik" for r in hist.json()["routes"])
```


---

## 17. Full Source Code Reference: Next.js 16 / React 19 Mission Control Frontend (`frontend/`)


#### File: `frontend/package.json` (29 lines)

```json
{
  "name": "frontend",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint"
  },
  "dependencies": {
    "@types/leaflet": "^1.9.23",
    "leaflet": "^1.9.4",
    "next": "16.4.6",
    "react": "19.3.0",
    "react-dom": "19.3.0"
  },
  "devDependencies": {
    "@tailwindcss/turbopack": "4.3.3",
    "@types/node": "^20",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "babel-plugin-react-compiler": "1.0.0",
    "eslint": "^9",
    "eslint-config-next": "16.4.6",
    "tailwindcss": "4.3.3",
    "typescript": "^5"
  }
}
```

#### File: `frontend/app/globals.css` (49 lines)

```css
@import "tailwindcss";
@import "leaflet/dist/leaflet.css";

:root {
  --background: #050811;
  --foreground: #f4f4f5;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --font-sans: var(--font-inter), system-ui, -apple-system, sans-serif;
  --font-display: var(--font-jakarta), var(--font-inter), system-ui, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

body {
  background: var(--background);
  color: var(--foreground);
  font-family: var(--font-inter), system-ui, -apple-system, sans-serif;
  -webkit-font-smoothing: antialiased;
}

h1, h2, h3, .font-display {
  font-family: var(--font-jakarta), var(--font-inter), system-ui, sans-serif;
}

.leaflet-container {
  background: #e8ecef !important;
  font-family: var(--font-inter), system-ui, sans-serif;
}

.leaflet-container img,
.leaflet-pane img,
.leaflet-tile-container img {
  max-width: none !important;
  max-height: none !important;
}

.leaflet-voyager-tiles {
  filter: brightness(0.96) contrast(1.04) saturate(0.95);
}

.leaflet-popup-content-wrapper,
.leaflet-popup-tip {
  background: #0b1120 !important;
  color: #f4f4f5 !important;
  border: 1px solid #27272a;
}
```

#### File: `frontend/app/layout.tsx` (36 lines)

```tsx
import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ChargeProof – Powered by Condense | EV Charger Liveware and Trip Planner",
  description:
    "EV Charger Liveware and Trip Planner with 4-signal charger verification, Indian EV battery catalog, and real-time Condense alerts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jakarta.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#050811] font-sans text-zinc-100">{children}</body>
    </html>
  );
}
```

#### File: `frontend/lib/types.ts` (365 lines)

```typescript
export type TruthState =
  | "VERIFIED_AVAILABLE"
  | "UNVERIFIED"
  | "AT_RISK"
  | "POWER_LIMITED"
  | "OCCUPIED"
  | "UNAVAILABLE";

export interface VerificationSignals {
  ocpp_ok?: boolean;
  bms_ok?: boolean;
  gateway_ok?: boolean;
  driver_ok?: boolean;
  verified_count?: number;
}

export interface StationInfo {
  station_id: string;
  name: string;
  operator: string;
  corridor: string;
  lat: number;
  lon: number;
  geofence_radius_m: number;
  connector_ids: string[];
  km_from_origin: number;
  app_name: string;
  tariff_inr_per_kwh: number;
  gst_included: boolean;
  min_wallet_preload_inr: number;
  supports_upi_roaming: boolean;
  gateway_status: string;
  driver_report_status: string;
  driver_report_note: string;
  amenities?: string[];
}

export interface ConnectorReadiness {
  connector_id: string;
  station_id: string;
  connector_type: string;
  rated_kw: number;
  effective_kw: number;
  reported_status: string;
  truth_state: TruthState;
  readiness_score: number;
  confidence: number;
  heartbeat_age_sec: number | null;
  last_meter_kw: number;
  active_vehicle_id: string | null;
  expected_release_min: number;
  fault_code: string | null;
  recent_attempts_count: number;
  failed_starts_recent: number;
  bms_sessions_count: number;
  bms_mismatch_count: number;
  gateway_status?: string;
  driver_report_status?: string;
  app_name?: string;
  tariff_inr_per_kwh?: number;
  min_wallet_preload_inr?: number;
  supports_upi_roaming?: boolean;
  verification_signals?: VerificationSignals;
  reason_codes: string[];
  diagnostic_summary: string;
  ops_actions: string[];
  updated_ts: number;
}

export interface CorridorInfo {
  corridor_id: string;
  origin: string;
  destination: string;
  origin_lat: number;
  origin_lon: number;
  dest_lat: number;
  dest_lon: number;
  distance_km: number;
}

export interface PitStop {
  stop_number: number;
  station_id: string;
  station_name: string;
  connector_id: string;
  lat: number;
  lon: number;
  km_from_origin: number;
  eta_from_start_min?: number;
  arrival_soc_pct: number;
  target_soc_pct: number;
  truth_state: TruthState;
  readiness_score: number;
  effective_kw: number;
  verification_signals: VerificationSignals;
  amenities?: string[];
  is_preferred?: boolean;
  google_maps_stop_url?: string;
  charge_delta_pct: number;
  kwh_needed: number;
  tariff_inr_per_kwh: number;
  base_fare_inr: number;
  gst_inr: number;
  total_payable_inr: number;
  charge_minutes: number;
  trapped_wallet_inr: number;
  app_name: string;
  supports_upi_roaming: boolean;
  min_wallet_preload_inr: number;
}

export interface DiscoverableCharger {
  station_id: string;
  station_name: string;
  operator: string;
  lat: number;
  lon: number;
  km_along_route: number;
  detour_km: number;
  detour_minutes: number;
  connector_id: string;
  connector_types: string[];
  rated_kw: number;
  effective_kw: number;
  truth_state: TruthState;
  verified_available: boolean;
  readiness_score: number;
  verification_signals: VerificationSignals;
  app_name: string;
  tariff_inr_per_kwh: number;
  supports_upi_roaming: boolean;
  min_wallet_preload_inr: number;
  est_charge_fare_inr: number;
  amenities: string[];
  is_preferred: boolean;
  added_to_route: boolean;
  google_maps_stop_url: string;
  source: string;
}

export interface SkippedTrap {
  station_id: string;
  station_name: string;
  km_from_origin: number;
  reported_status: string;
  truth_state: TruthState;
  app_name: string;
  min_wallet_preload_inr: number;
  reasons: string[];
}

export interface TripPlan {
  origin: string;
  destination: string;
  total_distance_km: number;
  drive_minutes: number;
  total_trip_minutes: number;
  avg_speed_kph: number;
  traffic_level: "CLEAR" | "MODERATE" | "HEAVY" | string;
  road_condition: string;
  delay_min: number;
  range_factor: number;
  effective_range_km: number;
  weather: string;
  start_soc: number;
  battery_kwh: number;
  selected_stop_ids?: string[];
  pit_stops_count: number;
  pit_stops: PitStop[];
  discoverable_chargers?: DiscoverableCharger[];
  verified_along_route_count?: number;
  skipped_traps: SkippedTrap[];
  preferred_stops_used?: string[];
  estimated_trip_charge_kwh?: number;
  estimated_charging_fare_inr?: number;
  total_fare_inr: number;
  total_charge_minutes: number;
  wallet_waste_avoided_inr: number;
  apps_required: string[];
  co2_saved_kg: number;
  google_maps_url: string;
  badge: {
    title: string;
    subtitle: string;
  };
  updated_ts: number;
}

export interface AlternativeCandidate {
  station_id: string;
  station_name: string;
  connector_id: string;
  truth_state: TruthState;
  reported_status: string;
  readiness_score: number;
  effective_kw: number;
  eta_min: number;
  detour_min: number;
  wait_min: number;
  estimated_charge_min: number;
  energy_deliverable_kwh: number;
  feasibility_ratio: number;
  reachable: boolean;
  utility_score: number;
  reason_codes: string[];
}

export interface VehicleDecision {
  vehicle_id: string;
  decision: "PROCEED" | "REROUTE" | "HOLD_UNVERIFIED" | "CRITICAL_LOW_SOC";
  baseline_station_id: string | null;
  baseline_connector_id: string | null;
  baseline_reported_status?: string;
  baseline_truth_state?: TruthState;
  baseline_would_fail: boolean;
  baseline_failure_reason: string | null;
  recommended_station_id: string | null;
  recommended_connector_id: string | null;
  recommended_truth_state?: TruthState;
  recommended_readiness_score?: number;
  energy_required_kwh: number;
  energy_deliverable_kwh: number;
  feasibility_ratio: number;
  detour_min: number;
  estimated_charge_min: number;
  estimated_fare_inr?: number;
  recommended_app?: string;
  reason_codes: string[];
  explanation: string;
  alternatives: AlternativeCandidate[];
  decision_ts: number;
}

export interface VehicleState {
  vehicle_id: string;
  lat: number;
  lon: number;
  speed_kph: number;
  soc: number;
  battery_capacity_kwh: number;
  target_soc: number;
  vehicle_max_kw: number;
  planned_station_id: string | null;
  planned_connector_id: string | null;
  eta_minutes: number;
  departure_budget_min: number;
  heading_deg: number;
  inside_geofence_station_id: string | null;
  last_proximity_stage?: string | null;
  distance_to_next_stop_km?: number | null;
  last_event_ts: number;
  last_decision: VehicleDecision | null;
}

export interface CorridorConditions {
  corridor: string;
  avg_speed_kph: number;
  traffic_level: "CLEAR" | "MODERATE" | "HEAVY" | string;
  road_condition: string;
  delay_min: number;
  range_factor: number;
  weather: string;
  updated_ts: number;
}

export interface OperationalAlert {
  alert_id: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "INFO";
  entity_type: string;
  entity_id: string;
  title: string;
  message: string;
  reason_codes: string[];
  diagnostic_summary: string;
  ops_actions: string[];
  created_ts: number;
}

export interface RouteHistoryItem {
  id: number;
  created_ts: number;
  corridor_id: string;
  origin: string;
  destination: string;
  distance_km: number;
  start_soc: number;
  battery_kwh: number;
  pit_stops_count: number;
  total_fare_inr: number;
  drive_minutes: number;
  google_maps_url: string;
}

export interface StreamFeedItem {
  event_id: string;
  event_type: string;
  entity: string;
  status: string;
  reason?: string | null;
  processing_ms: number;
  ts: number;
}

export interface BenchmarkReport {
  disclaimer: string;
  num_trips: number;
  baseline_stranded_arrivals: number;
  chargeproof_stranded_arrivals: number;
  baseline_stranded_rate_pct: number;
  chargeproof_stranded_rate_pct: number;
  stranded_reduction_pct: number;
  failed_start_detection_recall_pct: number;
  healthy_false_alarm_rate_pct: number;
  readiness_classification_accuracy_pct: number;
  recovery_detection_rate_pct: number;
  mean_decision_latency_ms: number;
  raw_events_processed: number;
  noise_reduction_pct: number;
}

export interface RuntimeState {
  sim_clock_ts: number;
  mode: "local" | "condense";
  sim_running: boolean;
  corridor: CorridorInfo;
  trip_plan: TripPlan;
  stations: StationInfo[];
  connectors: ConnectorReadiness[];
  vehicles: VehicleState[];
  decisions: VehicleDecision[];
  alerts: OperationalAlert[];
  corridor_conditions?: CorridorConditions;
  route_geometry?: [number, number][];
  route_source?: string;
  selected_stop_ids?: string[];
  gmaps_api_enabled?: boolean;
  route_history?: RouteHistoryItem[];
  preferred_station_ids?: string[];
  state_counts: Record<TruthState, number>;
  metrics: {
    raw_events_received: number;
    events_processed: number;
    duplicates_dropped: number;
    invalid_events_dropped: number;
    out_of_order_events: number;
    decisions_emitted: number;
    reroutes_triggered: number;
    baseline_failures_avoided: number;
    alerts_emitted: number;
    recoveries_detected: number;
    avg_processing_ms: number;
    noise_reduction_pct: number;
  };
  recent_stream: StreamFeedItem[];
  benchmark: BenchmarkReport | null;
}

export const TRUTH_BADGE_CLASS: Record<TruthState, string> = {
  VERIFIED_AVAILABLE: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  UNVERIFIED: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  AT_RISK: "bg-rose-500/20 text-rose-300 border-rose-500/50",
  POWER_LIMITED: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  OCCUPIED: "bg-sky-500/15 text-sky-300 border-sky-500/40",
  UNAVAILABLE: "bg-zinc-700/40 text-zinc-400 border-zinc-600/50",
};
```

#### File: `frontend/lib/leafletTiles.ts` (30 lines)

```typescript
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
```

#### File: `frontend/lib/indianCities.ts` (59 lines)

```typescript
/** Indian EV highway corridor cities and metro hubs for location autocomplete. */

export interface CitySuggestion {
  name: string;
  state: string;
}

export const INDIAN_EV_CITIES: CitySuggestion[] = [
  { name: "Pune", state: "Maharashtra" },
  { name: "Mumbai", state: "Maharashtra" },
  { name: "Jalgaon", state: "Maharashtra" },
  { name: "Nashik", state: "Maharashtra" },
  { name: "Nagpur", state: "Maharashtra" },
  { name: "Chhatrapati Sambhajinagar", state: "Maharashtra" },
  { name: "Ahilyanagar", state: "Maharashtra" },
  { name: "Thane", state: "Maharashtra" },
  { name: "Navi Mumbai", state: "Maharashtra" },
  { name: "Lonavala", state: "Maharashtra" },
  { name: "Shirur", state: "Maharashtra" },
  { name: "Kolhapur", state: "Maharashtra" },
  { name: "Satara", state: "Maharashtra" },
  { name: "Solapur", state: "Maharashtra" },
  { name: "Dhule", state: "Maharashtra" },
  { name: "Amravati", state: "Maharashtra" },
  { name: "Akola", state: "Maharashtra" },
  { name: "Delhi", state: "Delhi NCR" },
  { name: "Gurugram", state: "Haryana" },
  { name: "Noida", state: "Uttar Pradesh" },
  { name: "Jaipur", state: "Rajasthan" },
  { name: "Udaipur", state: "Rajasthan" },
  { name: "Jodhpur", state: "Rajasthan" },
  { name: "Agra", state: "Uttar Pradesh" },
  { name: "Lucknow", state: "Uttar Pradesh" },
  { name: "Kanpur", state: "Uttar Pradesh" },
  { name: "Varanasi", state: "Uttar Pradesh" },
  { name: "Chandigarh", state: "Chandigarh" },
  { name: "Bengaluru", state: "Karnataka" },
  { name: "Mysuru", state: "Karnataka" },
  { name: "Mangaluru", state: "Karnataka" },
  { name: "Hyderabad", state: "Telangana" },
  { name: "Chennai", state: "Tamil Nadu" },
  { name: "Coimbatore", state: "Tamil Nadu" },
  { name: "Madurai", state: "Tamil Nadu" },
  { name: "Kochi", state: "Kerala" },
  { name: "Thiruvananthapuram", state: "Kerala" },
  { name: "Vijayawada", state: "Andhra Pradesh" },
  { name: "Visakhapatnam", state: "Andhra Pradesh" },
  { name: "Ahmedabad", state: "Gujarat" },
  { name: "Surat", state: "Gujarat" },
  { name: "Vadodara", state: "Gujarat" },
  { name: "Rajkot", state: "Gujarat" },
  { name: "Indore", state: "Madhya Pradesh" },
  { name: "Bhopal", state: "Madhya Pradesh" },
  { name: "Goa", state: "Goa" },
  { name: "Kolkata", state: "West Bengal" },
  { name: "Bhubaneswar", state: "Odisha" },
  { name: "Patna", state: "Bihar" },
  { name: "Ranchi", state: "Jharkhand" },
];
```

#### File: `frontend/lib/evCatalog.ts` (428 lines)

```typescript
/**
 * Verified 4-Wheeler Electric Vehicles officially sold in India.
 * Battery capacities (kWh) and DC fast-charging peaks compiled from
 * official Indian OEM specification sheets & verified technical launches.
 */

export interface EvVariantSpec {
  id: string;
  label: string;
  batteryKwh: number;
  maxDcKw: number;
}

export interface EvModelSpec {
  id: string;
  brand: string;
  model: string;
  variants: EvVariantSpec[];
}

export const INDIA_EV_CATALOG: EvModelSpec[] = [
  // Tata.ev
  {
    id: "tata-tiago-ev",
    brand: "Tata.ev",
    model: "Tiago.ev",
    variants: [
      { id: "tiago-mr-19", label: "Medium Range (XE / XT) — 19.2 kWh", batteryKwh: 19.2, maxDcKw: 20 },
      { id: "tiago-lr-24", label: "Long Range (XT / XZ+ Tech Lux) — 24 kWh", batteryKwh: 24.0, maxDcKw: 25 },
    ],
  },
  {
    id: "tata-tigor-ev",
    brand: "Tata.ev",
    model: "Tigor.ev",
    variants: [
      { id: "tigor-26", label: "XE / XT / XZ+ Lux — 26 kWh", batteryKwh: 26.0, maxDcKw: 25 },
    ],
  },
  {
    id: "tata-punch-ev",
    brand: "Tata.ev",
    model: "Punch.ev",
    variants: [
      { id: "punch-25", label: "Medium Range (Smart / Adventure) — 25 kWh", batteryKwh: 25.0, maxDcKw: 30 },
      { id: "punch-30", label: "Standard Range Updated — 30 kWh", batteryKwh: 30.0, maxDcKw: 50 },
      { id: "punch-35", label: "Long Range (Adventure / Empowered+) — 35 kWh", batteryKwh: 35.0, maxDcKw: 50 },
      { id: "punch-40", label: "Long Range Updated — 40 kWh", batteryKwh: 40.0, maxDcKw: 50 },
    ],
  },
  {
    id: "tata-nexon-ev",
    brand: "Tata.ev",
    model: "Nexon.ev",
    variants: [
      { id: "nexon-30", label: "Medium Range (Creative+ / Fearless) — 30 kWh", batteryKwh: 30.0, maxDcKw: 30 },
      { id: "nexon-40", label: "Long Range (Fearless+ / Empowered+) — 40.2 kWh", batteryKwh: 40.2, maxDcKw: 50 },
      { id: "nexon-45", label: "45 kWh (Creative / Empowered+ / Red Dark)", batteryKwh: 45.0, maxDcKw: 60 },
    ],
  },
  {
    id: "tata-curvv-ev",
    brand: "Tata.ev",
    model: "Curvv.ev",
    variants: [
      { id: "curvv-45", label: "45 (Creative / Accomplished) — 45 kWh", batteryKwh: 45.0, maxDcKw: 60 },
      { id: "curvv-55", label: "55 (Accomplished+ / Empowered+ A) — 55 kWh", batteryKwh: 55.0, maxDcKw: 70 },
    ],
  },
  {
    id: "tata-harrier-ev",
    brand: "Tata.ev",
    model: "Harrier.ev",
    variants: [
      { id: "harrier-65", label: "Adventure / Fearless RWD — 65 kWh", batteryKwh: 65.0, maxDcKw: 100 },
      { id: "harrier-75", label: "Empowered RWD / QWD AWD — 75 kWh", batteryKwh: 75.0, maxDcKw: 120 },
    ],
  },

  // MG Motor India
  {
    id: "mg-comet",
    brand: "MG",
    model: "Comet EV",
    variants: [
      { id: "comet-17", label: "Executive / Excite / Exclusive (FC) — 17.3 kWh", batteryKwh: 17.3, maxDcKw: 7.4 },
    ],
  },
  {
    id: "mg-windsor",
    brand: "MG",
    model: "Windsor EV",
    variants: [
      { id: "windsor-38", label: "Excite / Exclusive / Essence — 38 kWh", batteryKwh: 38.0, maxDcKw: 45 },
      { id: "windsor-53", label: "Pro / Exclusive Pro / Essence Pro — 52.9 kWh", batteryKwh: 52.9, maxDcKw: 60 },
    ],
  },
  {
    id: "mg-zs-ev",
    brand: "MG",
    model: "ZS EV",
    variants: [
      { id: "zs-50", label: "Executive / Excite Pro / Exclusive Plus — 50.3 kWh", batteryKwh: 50.3, maxDcKw: 50 },
    ],
  },
  {
    id: "mg-cyberster",
    brand: "MG",
    model: "Cyberster",
    variants: [
      { id: "cyberster-77", label: "GT Dual Motor AWD — 77 kWh", batteryKwh: 77.0, maxDcKw: 144 },
    ],
  },
  {
    id: "mg-m9",
    brand: "MG",
    model: "M9 EV",
    variants: [
      { id: "m9-90", label: "Presidential Limousine — 90 kWh", batteryKwh: 90.0, maxDcKw: 130 },
    ],
  },

  // Mahindra Electric
  {
    id: "mahindra-xuv400",
    brand: "Mahindra",
    model: "XUV400 EV",
    variants: [
      { id: "xuv400-34", label: "EC Pro — 34.5 kWh", batteryKwh: 34.5, maxDcKw: 50 },
      { id: "xuv400-39", label: "EL Pro — 39.4 kWh", batteryKwh: 39.4, maxDcKw: 50 },
    ],
  },
  {
    id: "mahindra-be6",
    brand: "Mahindra",
    model: "BE 6",
    variants: [
      { id: "be6-59", label: "Pack One / Pack Two / Pack Three Select — 59 kWh", batteryKwh: 59.0, maxDcKw: 140 },
      { id: "be6-79", label: "Pack Three — 79 kWh", batteryKwh: 79.0, maxDcKw: 175 },
    ],
  },
  {
    id: "mahindra-xev9e",
    brand: "Mahindra",
    model: "XEV 9e",
    variants: [
      { id: "xev9e-59", label: "Pack One / Pack Two — 59 kWh", batteryKwh: 59.0, maxDcKw: 140 },
      { id: "xev9e-79", label: "Pack Three — 79 kWh", batteryKwh: 79.0, maxDcKw: 175 },
    ],
  },

  // Hyundai India
  {
    id: "hyundai-creta-ev",
    brand: "Hyundai",
    model: "Creta Electric",
    variants: [
      { id: "creta-42", label: "Executive / Smart / Premium — 42 kWh", batteryKwh: 42.0, maxDcKw: 50 },
      { id: "creta-51", label: "Smart (O) / Excellence Long Range — 51.4 kWh", batteryKwh: 51.4, maxDcKw: 50 },
    ],
  },
  {
    id: "hyundai-ioniq5",
    brand: "Hyundai",
    model: "Ioniq 5",
    variants: [
      { id: "ioniq5-72", label: "RWD (Standard Batch) — 72.6 kWh", batteryKwh: 72.6, maxDcKw: 220 },
      { id: "ioniq5-84", label: "RWD Long Range Updated — 84 kWh", batteryKwh: 84.0, maxDcKw: 240 },
    ],
  },

  // Kia India
  {
    id: "kia-carens-clavis-ev",
    brand: "Kia",
    model: "Carens Clavis EV",
    variants: [
      { id: "clavis-42", label: "Standard Range (HTK+ / HTX) — 42 kWh", batteryKwh: 42.0, maxDcKw: 100 },
      { id: "clavis-51", label: "Long Range (HTX ER / HTX+ ER) — 51.4 kWh", batteryKwh: 51.4, maxDcKw: 100 },
    ],
  },
  {
    id: "kia-ev6",
    brand: "Kia",
    model: "EV6",
    variants: [
      { id: "ev6-77", label: "GT-Line RWD / AWD — 77.4 kWh", batteryKwh: 77.4, maxDcKw: 240 },
      { id: "ev6-84", label: "Facelift GT-Line AWD — 84 kWh", batteryKwh: 84.0, maxDcKw: 258 },
    ],
  },
  {
    id: "kia-ev9",
    brand: "Kia",
    model: "EV9",
    variants: [
      { id: "ev9-100", label: "GT-Line AWD (6-Seater) — 99.8 kWh", batteryKwh: 99.8, maxDcKw: 240 },
    ],
  },

  // BYD India
  {
    id: "byd-atto3",
    brand: "BYD",
    model: "Atto 3",
    variants: [
      { id: "atto3-50", label: "Dynamic — 49.9 kWh", batteryKwh: 49.9, maxDcKw: 70 },
      { id: "atto3-60", label: "Premium / Superior — 60.5 kWh", batteryKwh: 60.5, maxDcKw: 88 },
    ],
  },
  {
    id: "byd-emax7",
    brand: "BYD",
    model: "eMAX 7",
    variants: [
      { id: "emax7-55", label: "Premium (6/7-Seater) — 55.4 kWh", batteryKwh: 55.4, maxDcKw: 89 },
      { id: "emax7-72", label: "Superior (6/7-Seater) — 71.8 kWh", batteryKwh: 71.8, maxDcKw: 115 },
    ],
  },
  {
    id: "byd-seal",
    brand: "BYD",
    model: "Seal",
    variants: [
      { id: "seal-61", label: "Dynamic RWD — 61.4 kWh", batteryKwh: 61.4, maxDcKw: 110 },
      { id: "seal-83", label: "Premium RWD / Performance AWD — 82.6 kWh", batteryKwh: 82.6, maxDcKw: 150 },
    ],
  },

  // Maruti Suzuki & Citroen & VinFast
  {
    id: "maruti-evitara",
    brand: "Maruti Suzuki",
    model: "e Vitara",
    variants: [
      { id: "evitara-49", label: "Delta — 49 kWh", batteryKwh: 49.0, maxDcKw: 70 },
      { id: "evitara-61", label: "Zeta / Alpha — 61 kWh", batteryKwh: 61.0, maxDcKw: 90 },
    ],
  },
  {
    id: "citroen-ec3",
    brand: "Citroen",
    model: "eC3",
    variants: [
      { id: "ec3-29", label: "Live / Feel / Shine — 29.2 kWh", batteryKwh: 29.2, maxDcKw: 30 },
    ],
  },
  {
    id: "vinfast-vf6",
    brand: "VinFast",
    model: "VF 6",
    variants: [
      { id: "vf6-60", label: "Earth / Wind — 59.6 kWh", batteryKwh: 59.6, maxDcKw: 90 },
    ],
  },
  {
    id: "vinfast-vf7",
    brand: "VinFast",
    model: "VF 7",
    variants: [
      { id: "vf7-60", label: "Earth — 59.6 kWh", batteryKwh: 59.6, maxDcKw: 100 },
      { id: "vf7-71", label: "Wind / Sky AWD — 70.8 kWh", batteryKwh: 70.8, maxDcKw: 130 },
    ],
  },

  // BMW India
  {
    id: "bmw-ix1",
    brand: "BMW",
    model: "iX1",
    variants: [
      { id: "ix1-lwb-66", label: "LWB eDrive20L M Sport — 66.4 kWh", batteryKwh: 66.4, maxDcKw: 130 },
      { id: "ix1-xdrive30", label: "xDrive30 M Sport AWD — 66.4 kWh", batteryKwh: 66.4, maxDcKw: 130 },
    ],
  },
  {
    id: "bmw-i4",
    brand: "BMW",
    model: "i4",
    variants: [
      { id: "i4-edrive40", label: "eDrive35 / eDrive40 (Gross 83.9 kWh)", batteryKwh: 83.9, maxDcKw: 205 },
    ],
  },
  {
    id: "bmw-i5",
    brand: "BMW",
    model: "i5",
    variants: [
      { id: "i5-35l", label: "eDrive35L LWB — 81.6 kWh", batteryKwh: 81.6, maxDcKw: 205 },
      { id: "i5-m60", label: "M60 xDrive AWD — 83.9 kWh", batteryKwh: 83.9, maxDcKw: 205 },
    ],
  },
  {
    id: "bmw-ix",
    brand: "BMW",
    model: "iX",
    variants: [
      { id: "ix-40", label: "xDrive40 — 76.6 kWh", batteryKwh: 76.6, maxDcKw: 150 },
      { id: "ix-50", label: "xDrive50 — 105.2 kWh", batteryKwh: 105.2, maxDcKw: 195 },
    ],
  },
  {
    id: "bmw-i7",
    brand: "BMW",
    model: "i7",
    variants: [
      { id: "i7-50", label: "eDrive50 / M70 xDrive (Usable) — 101.7 kWh", batteryKwh: 101.7, maxDcKw: 195 },
    ],
  },

  // Mercedes-Benz India
  {
    id: "mb-eqa",
    brand: "Mercedes-Benz",
    model: "EQA",
    variants: [
      { id: "eqa-250", label: "EQA 250+ — 70.5 kWh", batteryKwh: 70.5, maxDcKw: 100 },
    ],
  },
  {
    id: "mb-eqb",
    brand: "Mercedes-Benz",
    model: "EQB",
    variants: [
      { id: "eqb-250", label: "EQB 250+ / 350 4MATIC — 70.5 kWh", batteryKwh: 70.5, maxDcKw: 100 },
    ],
  },
  {
    id: "mb-eqe-suv",
    brand: "Mercedes-Benz",
    model: "EQE SUV",
    variants: [
      { id: "eqe-500", label: "EQE 500 4MATIC — 90.6 kWh", batteryKwh: 90.6, maxDcKw: 170 },
    ],
  },
  {
    id: "mb-eqs-sedan",
    brand: "Mercedes-Benz",
    model: "EQS Sedan",
    variants: [
      { id: "eqs-580", label: "EQS 580 4MATIC — 107.8 kWh", batteryKwh: 107.8, maxDcKw: 200 },
    ],
  },
  {
    id: "mb-eqs-suv",
    brand: "Mercedes-Benz",
    model: "EQS SUV",
    variants: [
      { id: "eqs-suv-122", label: "EQS 450 / 580 / Maybach 680 — 122 kWh", batteryKwh: 122.0, maxDcKw: 200 },
    ],
  },
  {
    id: "mb-g580",
    brand: "Mercedes-Benz",
    model: "G 580 EQ",
    variants: [
      { id: "g580-116", label: "G 580 with EQ Technology — 116 kWh", batteryKwh: 116.0, maxDcKw: 200 },
    ],
  },

  // Volvo, Audi, Porsche, MINI, Tesla
  {
    id: "volvo-ex30",
    brand: "Volvo",
    model: "EX30",
    variants: [
      { id: "ex30-69", label: "Ultra Single Motor ER — 69 kWh", batteryKwh: 69.0, maxDcKw: 153 },
    ],
  },
  {
    id: "volvo-ex40",
    brand: "Volvo",
    model: "EX40 (XC40 Recharge)",
    variants: [
      { id: "ex40-69", label: "Plus Single Motor — 69 kWh", batteryKwh: 69.0, maxDcKw: 135 },
      { id: "ex40-78", label: "Twin Motor AWD — 78 kWh", batteryKwh: 78.0, maxDcKw: 150 },
    ],
  },
  {
    id: "volvo-ec40",
    brand: "Volvo",
    model: "EC40 (C40 Recharge)",
    variants: [
      { id: "ec40-78", label: "Twin Motor AWD — 78 kWh", batteryKwh: 78.0, maxDcKw: 150 },
    ],
  },
  {
    id: "audi-q8-etron",
    brand: "Audi",
    model: "Q8 e-tron",
    variants: [
      { id: "q8-50", label: "Q8 50 e-tron — 95 kWh", batteryKwh: 95.0, maxDcKw: 150 },
      { id: "q8-55", label: "Q8 55 e-tron / Sportback — 114 kWh", batteryKwh: 114.0, maxDcKw: 170 },
    ],
  },
  {
    id: "porsche-macan-ev",
    brand: "Porsche",
    model: "Macan Electric",
    variants: [
      { id: "macan-100", label: "Standard / 4 / Turbo — 100 kWh", batteryKwh: 100.0, maxDcKw: 270 },
    ],
  },
  {
    id: "porsche-taycan",
    brand: "Porsche",
    model: "Taycan",
    variants: [
      { id: "taycan-79", label: "Performance Battery — 79.2 kWh", batteryKwh: 79.2, maxDcKw: 225 },
      { id: "taycan-93", label: "Performance Battery Plus — 93.4 kWh", batteryKwh: 93.4, maxDcKw: 270 },
    ],
  },
  {
    id: "mini-countryman-ev",
    brand: "MINI",
    model: "Countryman Electric",
    variants: [
      { id: "mini-66", label: "E / SE All4 — 66.4 kWh", batteryKwh: 66.4, maxDcKw: 130 },
    ],
  },
  {
    id: "tesla-model-y",
    brand: "Tesla",
    model: "Model Y",
    variants: [
      { id: "modely-60", label: "RWD — 60 kWh", batteryKwh: 60.0, maxDcKw: 175 },
    ],
  },
];
```

#### File: `frontend/app/page.tsx` (637 lines)

```tsx
"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertsAndPipelinePanel } from "@/components/AlertsAndPipelinePanel";
import { ChoreographyDock } from "@/components/ChoreographyDock";
import { ConnectorLedger } from "@/components/ConnectorLedger";
import { EvaluationPanel } from "@/components/EvaluationPanel";
import { StationInspectorCard } from "@/components/StationInspectorCard";
import { RouteSearchPayload, TripPlannerBar } from "@/components/TripPlannerBar";
import { RuntimeState } from "@/lib/types";

const RoadMap = dynamic(() => import("@/components/RoadMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[460px] items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950 text-xs text-zinc-400">
      Loading Charge Zone map…
    </div>
  ),
});

const DemoModeWorkspace = dynamic(
  () => import("@/components/DemoModeWorkspace").then((m) => m.DemoModeWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950 text-xs text-zinc-400">
        Loading Interactive Demo Mode…
      </div>
    ),
  }
);

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://127.0.0.1:8008";
const WS_BASE = API_BASE.replace(/^http/, "ws");

type MainView = "trip" | "chargers" | "condense" | "demo";

function formatDuration(totalMin?: number): string {
  const m = Math.max(0, Math.round(totalMin ?? 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

export default function HomePage() {
  const [state, setState] = useState<RuntimeState | null>(null);
  const [hasPlannedRoute, setHasPlannedRoute] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [runningEval, setRunningEval] = useState(false);
  const [activeView, setActiveView] = useState<MainView>("trip");
  const [toast, setToast] = useState<string | null>(null);
  const [autoMapsPopup, setAutoMapsPopup] = useState(true);
  const [showGmapsModal, setShowGmapsModal] = useState(false);
  const [originAccuracyM, setOriginAccuracyM] = useState<number | null>(null);
  const [pickingOnMap, setPickingOnMap] = useState<"origin" | "dest" | null>(null);
  const [pickedOrigin, setPickedOrigin] = useState<{ label: string; lat: number; lon: number } | null>(null);
  const [pickedDest, setPickedDest] = useState<{ label: string; lat: number; lon: number } | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedStopStatesRef = useRef<Map<string, string>>(new Map());
  const lastVehicleMaxKwRef = useRef<number | undefined>(undefined);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4500);
  }, []);

  const checkSelectedStopTransitions = useCallback(
    (nextState: RuntimeState, notify: boolean) => {
      const selected = new Set(nextState.selected_stop_ids ?? []);
      const chargers = nextState.trip_plan?.discoverable_chargers ?? [];
      for (const sid of selected) {
        const ch = chargers.find((c) => c.station_id === sid);
        if (!ch) continue;
        const prev = selectedStopStatesRef.current.get(sid);
        if (
          notify &&
          prev &&
          prev !== ch.truth_state &&
          (ch.truth_state === "AT_RISK" || ch.truth_state === "UNAVAILABLE")
        ) {
          showToast(
            `⚠ Added stop ${ch.station_name} changed status to ${ch.truth_state.replaceAll("_", " ")}`
          );
        }
        selectedStopStatesRef.current.set(sid, ch.truth_state);
      }
    },
    [showToast]
  );

  useEffect(() => {
    let closed = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const loadInitial = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/state`, { cache: "no-store" });
        if (!res.ok) throw new Error(`API ${res.status}`);
        const data: RuntimeState = await res.json();
        if (!closed) {
          setState(data);
          checkSelectedStopTransitions(data, false);
          setErrorMsg(null);
        }
      } catch {
        if (!closed) setErrorMsg("Backend unavailable — start FastAPI on port 8008.");
      }
    };

    void loadInitial();

    const connect = () => {
      if (closed) return;
      try {
        const ws = new WebSocket(`${WS_BASE}/ws/live`);
        wsRef.current = ws;
        ws.onopen = () => setErrorMsg(null);
        ws.onmessage = (evt) => {
          try {
            const parsed = JSON.parse(evt.data);
            if (parsed.type === "state" && parsed.data) {
              setState(parsed.data);
              checkSelectedStopTransitions(parsed.data, true);
            }
          } catch {
            // ignore malformed frame
          }
        };
        ws.onclose = () => {
          if (!closed) retryTimer = setTimeout(connect, 2500);
        };
      } catch {
        // reconnect handles retries
      }
    };

    connect();
    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      wsRef.current?.close();
    };
  }, [checkSelectedStopTransitions]);

  const handleSearchRoute = async (payload: RouteSearchPayload) => {
    setLoadingRoute(true);
    setPickingOnMap(null);
    setOriginAccuracyM(payload.originAccuracyM ?? null);
    lastVehicleMaxKwRef.current = payload.vehicleMaxKw;
    try {
      const res = await fetch(`${API_BASE}/api/corridor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: payload.origin,
          destination: payload.destination,
          origin_lat: payload.originLat,
          origin_lon: payload.originLon,
          dest_lat: payload.destLat,
          dest_lon: payload.destLon,
          start_soc: payload.startSoc,
          battery_kwh: payload.batteryKwh,
          vehicle_max_kw: payload.vehicleMaxKw,
          selected_stop_ids: [],
        }),
      });
      if (res.ok) {
        const resp = await res.json();
        if (resp.state) {
          setState(resp.state);
          setHasPlannedRoute(true);
          selectedStopStatesRef.current.clear();
          setSelectedStationId(
            resp.state.trip_plan?.discoverable_chargers?.[0]?.station_id ??
              resp.state.stations?.[0]?.station_id ??
              "ST-01"
          );
          showToast(
            `Route calculated: ${resp.state.corridor.origin} → ${resp.state.corridor.destination} (${resp.state.corridor.distance_km} km)`
          );
          if (autoMapsPopup) setShowGmapsModal(true);
        }
      }
    } finally {
      setLoadingRoute(false);
    }
  };

  const handleSelectPreset = async (
    corridorId: string,
    startSoc: number,
    batteryKwh: number,
    vehicleMaxKw?: number
  ) => {
    setLoadingRoute(true);
    setPickingOnMap(null);
    setOriginAccuracyM(null);
    lastVehicleMaxKwRef.current = vehicleMaxKw;
    try {
      const res = await fetch(`${API_BASE}/api/corridor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          corridor_id: corridorId,
          start_soc: startSoc,
          battery_kwh: batteryKwh,
          vehicle_max_kw: vehicleMaxKw,
          selected_stop_ids: [],
        }),
      });
      if (res.ok) {
        const resp = await res.json();
        if (resp.state) {
          setState(resp.state);
          setHasPlannedRoute(true);
          selectedStopStatesRef.current.clear();
          setSelectedStationId(
            resp.state.trip_plan?.discoverable_chargers?.[0]?.station_id ??
              resp.state.stations?.[0]?.station_id ??
              "ST-01"
          );
          showToast(
            `Route set: ${resp.state.corridor.origin} → ${resp.state.corridor.destination}`
          );
          if (autoMapsPopup) setShowGmapsModal(true);
        }
      }
    } finally {
      setLoadingRoute(false);
    }
  };

  const handleToggleRouteStop = async (stationId: string) => {
    const res = await fetch(`${API_BASE}/api/route/stops`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toggle_station_id: stationId }),
    });
    if (res.ok) {
      const payload = await res.json();
      if (payload.state) {
        setState(payload.state);
        const added = (payload.selected_stop_ids ?? []).includes(stationId);
        showToast(
          added
            ? `✓ Added ${stationId} as an explicit stop on your route`
            : `Removed ${stationId} from route stops`
        );
      }
    }
  };

  const handleTogglePreferred = async (stationId: string) => {
    const res = await fetch(`${API_BASE}/api/trip/preferences`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toggle_station_id: stationId }),
    });
    if (res.ok) {
      const payload = await res.json();
      if (payload.state) {
        setState(payload.state);
        const isPref = (payload.preferred_station_ids ?? []).includes(stationId);
        showToast(
          isPref ? `★ Saved ${stationId} as preferred charger` : `Removed ${stationId} from saved chargers`
        );
      }
    }
  };

  const handleSaveGmapsKey = async (apiKey: string) => {
    const res = await fetch(`${API_BASE}/api/config/gmaps-key`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey }),
    });
    if (res.ok) {
      const payload = await res.json();
      if (payload.state) setState(payload.state);
      showToast(
        payload.gmaps_api_enabled
          ? "✓ Google Routes & Places Search Along Route active"
          : "Google API key cleared"
      );
    }
  };

  const handleMapPick = async (target: "origin" | "dest", lat: number, lon: number) => {
    setPickingOnMap(null);
    let label = `Pinned (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
    try {
      const res = await fetch(`${API_BASE}/api/location/reverse?lat=${lat}&lon=${lon}`);
      if (res.ok) {
        const data = await res.json();
        if (data.label) label = data.label;
      }
    } catch {
      // keep coords label
    }
    if (target === "origin") {
      setOriginAccuracyM(null);
      setPickedOrigin({ label, lat, lon });
      showToast(`✓ Start (A) pinned: ${label}`);
    } else {
      setPickedDest({ label, lat, lon });
      showToast(`✓ Destination (B) pinned: ${label}`);
    }

    if (hasPlannedRoute && state) {
      await handleSearchRoute({
        origin: target === "origin" ? label : state.corridor.origin,
        destination: target === "dest" ? label : state.corridor.destination,
        originLat: target === "origin" ? lat : state.corridor.origin_lat,
        originLon: target === "origin" ? lon : state.corridor.origin_lon,
        destLat: target === "dest" ? lat : state.corridor.dest_lat,
        destLon: target === "dest" ? lon : state.corridor.dest_lon,
        originAccuracyM: null,
        startSoc: state.trip_plan.start_soc,
        batteryKwh: state.trip_plan.battery_kwh,
        vehicleMaxKw: lastVehicleMaxKwRef.current,
      });
    }
  };

  const handleRunBenchmark = async () => {
    setRunningEval(true);
    try {
      const res = await fetch(`${API_BASE}/api/evaluate?trips=200`, { method: "POST" });
      if (res.ok) {
        const report = await res.json();
        setState((prev) => (prev ? { ...prev, benchmark: report } : prev));
      }
    } finally {
      setRunningEval(false);
    }
  };

  const activeStation =
    state?.stations.find((s) => s.station_id === selectedStationId) ?? null;
  const discoverableChargers = state?.trip_plan?.discoverable_chargers ?? [];
  const activeDiscoverable =
    discoverableChargers.find((c) => c.station_id === selectedStationId) ?? null;

  return (
    <div className="min-h-screen bg-[#050811] px-4 py-4 sm:px-6">
      <div className="mx-auto max-w-[1360px] space-y-4">
        {/* MAIN HEADER */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-5 py-3.5 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-xl text-emerald-300">
              ⚡
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                ChargeProof – Powered by Condense
              </h1>
              <p className="text-xs font-medium text-zinc-400">
                EV Charger Liveware and Trip Planner
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <nav className="flex flex-wrap rounded-xl border border-zinc-800 bg-zinc-900 p-1 text-xs font-semibold">
              {(
                [
                  ["trip", "1. Trip & Charge Zone"],
                  ["chargers", "2. Charger Health"],
                  ["condense", "3. Benchmark & Condense"],
                  ["demo", "4. Demo Mode"],
                ] as [MainView, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setActiveView(id)}
                  className={`rounded-lg px-3.5 py-1.5 transition ${
                    activeView === id
                      ? id === "demo"
                        ? "bg-sky-500/25 text-sky-200"
                        : "bg-emerald-500/20 text-emerald-200"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>
        </header>

        {toast && (
          <div className="fixed bottom-5 right-5 z-[1000] rounded-xl border border-emerald-400/60 bg-zinc-950/95 px-4 py-2.5 text-xs font-semibold text-emerald-200 shadow-2xl">
            {toast}
          </div>
        )}

        {/* GOOGLE MAPS HANDOFF POPUP */}
        {showGmapsModal && state && hasPlannedRoute && (
          <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-950 p-5 shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-sky-200">
                    Route Ready
                  </span>
                  <h2 className="mt-2 text-base font-bold text-white">
                    {state.corridor.origin} → {state.corridor.destination} ({state.corridor.distance_km} km)
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Est. Charging Fare:{" "}
                    <strong className="tabular-nums text-emerald-300">
                      ₹{state.trip_plan.total_fare_inr}
                    </strong>{" "}
                    • {state.trip_plan.verified_along_route_count ?? 0} verified chargers along route •{" "}
                    {formatDuration(state.trip_plan.total_trip_minutes)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGmapsModal(false)}
                  className="rounded-lg px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 text-xs text-zinc-300">
                <p className="font-semibold text-zinc-100">
                  {state.trip_plan.pit_stops.length > 0
                    ? `Selected Charging Stops (${state.trip_plan.pit_stops.length}):`
                    : "Direct Road Route (No Mandatory Charger Detours):"}
                </p>
                {state.trip_plan.pit_stops.length === 0 ? (
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    Your route goes straight from origin to destination. You can explore{" "}
                    <strong>{discoverableChargers.length} chargers</strong> inside Charge Zone and add one anytime.
                  </p>
                ) : (
                  <ul className="mt-1.5 space-y-1 text-xs">
                    {state.trip_plan.pit_stops.map((s) => (
                      <li key={s.station_id} className="flex items-center justify-between">
                        <span>
                          #{s.stop_number} {s.station_name}
                        </span>
                        <span className="font-semibold tabular-nums text-emerald-300">
                          ₹{s.total_payable_inr}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-4 flex flex-col gap-2">
                <a
                  href={state.trip_plan.google_maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setShowGmapsModal(false)}
                  className="inline-flex w-full items-center justify-center rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-sky-400"
                >
                  Continue on Google Maps ↗
                </a>
                <button
                  type="button"
                  onClick={() => setShowGmapsModal(false)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
                >
                  Explore Chargers in Charge Zone
                </button>
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* CONDENSE DRIVER EXPERIENCE — Empty Initial State Until Route Planned */}
        {state && activeView === "trip" && (
          <div className="space-y-4">
            <TripPlannerBar
              corridor={state.corridor}
              loading={loadingRoute}
              routeHistory={state.route_history ?? []}
              autoMapsPopup={autoMapsPopup}
              onToggleAutoMapsPopup={() => setAutoMapsPopup((prev) => !prev)}
              externalOrigin={pickedOrigin}
              externalDest={pickedDest}
              onRequestMapPick={(target) => {
                setPickingOnMap(target);
                showToast(`Click on the map to pin exact ${target === "origin" ? "Start (A)" : "Destination (B)"}`);
              }}
              onSearchRoute={handleSearchRoute}
              onSelectPreset={handleSelectPreset}
            />

            {/* PROMINENT SUMMARY METRICS */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
              <div className="col-span-2 rounded-2xl border border-emerald-500/45 bg-gradient-to-br from-emerald-950/35 to-zinc-950 px-5 py-3.5 shadow-lg">
                <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-200/90">
                  Estimated Charging Fare
                </p>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-display text-3xl font-bold tracking-tight tabular-nums text-emerald-300 sm:text-4xl">
                    {hasPlannedRoute ? `₹${state.trip_plan.total_fare_inr}` : "—"}
                  </p>
                  <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium tabular-nums text-emerald-200">
                    {hasPlannedRoute
                      ? `${state.trip_plan.estimated_trip_charge_kwh ?? 0} kWh est.`
                      : "Plan route to calculate"}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-4 py-3.5">
                <p className="text-xs font-medium text-zinc-400">Verified Pit Stops</p>
                <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-white">
                  {hasPlannedRoute ? state.trip_plan.pit_stops_count : "—"}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {hasPlannedRoute
                    ? `${state.trip_plan.verified_along_route_count ?? 0} ready along route`
                    : "None added yet"}
                </p>
              </div>

              <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-4 py-3.5">
                <p className="text-xs font-medium text-zinc-400">Trip Wallet Avoided</p>
                <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-sky-300">
                  {hasPlannedRoute ? `₹${state.trip_plan.wallet_waste_avoided_inr}` : "—"}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">Wallet lock-in saved</p>
              </div>

              <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-4 py-3.5">
                <p className="text-xs font-medium text-zinc-400">Est. CO₂ Avoided</p>
                <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-emerald-200">
                  {hasPlannedRoute ? `${state.trip_plan.co2_saved_kg} kg` : "—"}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">vs petrol journey</p>
              </div>

              <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-4 py-3.5">
                <p className="text-xs font-medium text-zinc-400">Trip ETA &amp; Speed</p>
                <p className="mt-1.5 font-display text-xl font-bold tabular-nums text-white">
                  {hasPlannedRoute ? formatDuration(state.trip_plan.total_trip_minutes) : "—"}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {hasPlannedRoute ? `Avg ${state.trip_plan.avg_speed_kph} km/h` : "Awaiting route"}
                </p>
              </div>
            </div>

            {/* CHARGE ZONE MAP + VERIFIED STATION INSPECTOR */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <RoadMap
                  hasPlannedRoute={hasPlannedRoute}
                  corridor={state.corridor}
                  tripPlan={state.trip_plan}
                  routeGeometry={state.route_geometry ?? []}
                  routeSource={state.route_source}
                  discoverableChargers={discoverableChargers}
                  selectedStopIds={state.selected_stop_ids ?? []}
                  gmapsApiEnabled={state.gmaps_api_enabled}
                  selectedStationId={selectedStationId}
                  originAccuracyM={originAccuracyM}
                  pickingOnMap={pickingOnMap}
                  onCancelPick={() => setPickingOnMap(null)}
                  onMapPick={handleMapPick}
                  onSelectStation={setSelectedStationId}
                  onSaveGmapsKey={handleSaveGmapsKey}
                />
              </div>
              <div className="lg:col-span-5">
                <StationInspectorCard
                  hasPlannedRoute={hasPlannedRoute}
                  station={activeStation}
                  connectors={state.connectors}
                  batteryKwh={state.trip_plan.battery_kwh}
                  discoverableCharger={activeDiscoverable}
                  preferredStationIds={state.preferred_station_ids ?? []}
                  selectedStopIds={state.selected_stop_ids ?? []}
                  onTogglePreferred={handleTogglePreferred}
                  onToggleRouteStop={handleToggleRouteStop}
                />
              </div>
            </div>

            {/* ALONG-ROUTE CHARGER LIST + JOURNEY SUMMARY */}
            <ChoreographyDock
              hasPlannedRoute={hasPlannedRoute}
              tripPlan={state.trip_plan}
              discoverableChargers={discoverableChargers}
              selectedStopIds={state.selected_stop_ids ?? []}
              onSelectStation={setSelectedStationId}
              onToggleRouteStop={handleToggleRouteStop}
            />
          </div>
        )}

        {state && activeView === "chargers" && (
          <ConnectorLedger connectors={state.connectors} stations={state.stations} />
        )}

        {state && activeView === "condense" && (
          <div className="space-y-4">
            <EvaluationPanel
              benchmark={state.benchmark}
              running={runningEval}
              onRunBenchmark={handleRunBenchmark}
            />
            <AlertsAndPipelinePanel alerts={state.alerts} metrics={state.metrics} />
          </div>
        )}

        {/* ISOLATED INTERACTIVE NAVIGATION DEMO MODE */}
        {state && activeView === "demo" && (
          <DemoModeWorkspace
            initialCorridor={state.corridor}
            initialGeometry={state.route_geometry ?? []}
            initialChargers={discoverableChargers}
          />
        )}
      </div>
    </div>
  );
}
```

#### File: `frontend/components/TripPlannerBar.tsx` (656 lines)

```tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { EvModelSpec, INDIA_EV_CATALOG } from "@/lib/evCatalog";
import { INDIAN_EV_CITIES } from "@/lib/indianCities";
import { CorridorInfo, RouteHistoryItem } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://127.0.0.1:8008";

export interface RouteSearchPayload {
  origin: string;
  destination: string;
  originLat?: number;
  originLon?: number;
  destLat?: number;
  destLon?: number;
  originAccuracyM?: number | null;
  startSoc: number;
  batteryKwh: number;
  vehicleMaxKw?: number;
  evLabel?: string;
}

interface LocationOption {
  name: string;
  subtitle: string;
  lat?: number;
  lon?: number;
}

interface Props {
  corridor: CorridorInfo;
  loading: boolean;
  routeHistory?: RouteHistoryItem[];
  autoMapsPopup?: boolean;
  onToggleAutoMapsPopup?: () => void;
  showPresets?: boolean;
  submitLabel?: string;
  externalOrigin?: { label: string; lat: number; lon: number } | null;
  externalDest?: { label: string; lat: number; lon: number } | null;
  onRequestMapPick?: (target: "origin" | "dest") => void;
  onSearchRoute: (payload: RouteSearchPayload) => void;
  onSelectPreset?: (
    corridorId: string,
    startSoc: number,
    batteryKwh: number,
    vehicleMaxKw?: number
  ) => void;
}

const PRESETS = [
  { id: "pune-jalgaon", label: "Pune → Jalgaon (389 km)" },
  { id: "mumbai-pune", label: "Mumbai → Pune (145 km)" },
  { id: "delhi-jaipur", label: "Delhi → Jaipur (285 km)" },
];

export function TripPlannerBar({
  corridor,
  loading,
  routeHistory = [],
  autoMapsPopup = false,
  onToggleAutoMapsPopup,
  showPresets = true,
  submitLabel = "Plan Route",
  externalOrigin = null,
  externalDest = null,
  onRequestMapPick,
  onSearchRoute,
  onSelectPreset,
}: Props) {
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [originCoords, setOriginCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [destCoords, setDestCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [originAccuracyM, setOriginAccuracyM] = useState<number | null>(null);
  const [startSocStr, setStartSocStr] = useState("");
  const [batteryKwhStr, setBatteryKwhStr] = useState("");
  const [selectedModelId, setSelectedModelId] = useState("");
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [vehicleMaxKw, setVehicleMaxKw] = useState<number | undefined>(undefined);
  const [openDropdown, setOpenDropdown] = useState<"origin" | "dest" | null>(null);
  const [remoteOriginOpts, setRemoteOriginOpts] = useState<LocationOption[]>([]);
  const [remoteDestOpts, setRemoteDestOpts] = useState<LocationOption[]>([]);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [formHint, setFormHint] = useState<string | null>(null);

  const [prevExtOrigin, setPrevExtOrigin] = useState(externalOrigin);
  if (externalOrigin !== prevExtOrigin) {
    setPrevExtOrigin(externalOrigin);
    if (externalOrigin) {
      setOrigin(externalOrigin.label);
      setOriginCoords({ lat: externalOrigin.lat, lon: externalOrigin.lon });
      setOriginAccuracyM(null);
      setFormHint(null);
    }
  }

  const [prevExtDest, setPrevExtDest] = useState(externalDest);
  if (externalDest !== prevExtDest) {
    setPrevExtDest(externalDest);
    if (externalDest) {
      setDestination(externalDest.label);
      setDestCoords({ lat: externalDest.lat, lon: externalDest.lon });
      setFormHint(null);
    }
  }

  const groupedBrands = useMemo(() => {
    const map = new Map<string, EvModelSpec[]>();
    for (const item of INDIA_EV_CATALOG) {
      const list = map.get(item.brand) ?? [];
      list.push(item);
      map.set(item.brand, list);
    }
    return Array.from(map.entries());
  }, []);

  const selectedModel = useMemo(
    () => INDIA_EV_CATALOG.find((m) => m.id === selectedModelId) ?? null,
    [selectedModelId]
  );

  // Debounced backend Nominatim lookup when user searches beyond quick cities list
  useEffect(() => {
    const q = origin.trim();
    if (openDropdown !== "origin" || q.length < 3) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/location/search?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const data = await res.json();
        setRemoteOriginOpts(
          (data.results ?? []).map((r: { name: string; display_name: string; lat: number; lon: number }) => ({
            name: r.name,
            subtitle: r.display_name,
            lat: r.lat,
            lon: r.lon,
          }))
        );
      } catch {
        // Ignore network errors
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [origin, openDropdown]);

  useEffect(() => {
    const q = destination.trim();
    if (openDropdown !== "dest" || q.length < 3) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/location/search?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const data = await res.json();
        setRemoteDestOpts(
          (data.results ?? []).map((r: { name: string; display_name: string; lat: number; lon: number }) => ({
            name: r.name,
            subtitle: r.display_name,
            lat: r.lat,
            lon: r.lon,
          }))
        );
      } catch {
        // Ignore network errors
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [destination, openDropdown]);

  const originMatches: LocationOption[] = useMemo(() => {
    const q = origin.trim().toLowerCase();
    const local = (q
      ? INDIAN_EV_CITIES.filter((c) => c.name.toLowerCase().includes(q) || c.state.toLowerCase().includes(q))
      : INDIAN_EV_CITIES.slice(0, 10)
    ).map((c) => ({ name: c.name, subtitle: c.state }));
    if (q.length >= 3 && remoteOriginOpts.length > 0) {
      const merged = [...remoteOriginOpts];
      for (const l of local) {
        if (!merged.some((m) => m.name.toLowerCase() === l.name.toLowerCase())) {
          merged.push(l);
        }
      }
      return merged.slice(0, 8);
    }
    return local.slice(0, 8);
  }, [origin, remoteOriginOpts]);

  const destMatches: LocationOption[] = useMemo(() => {
    const q = destination.trim().toLowerCase();
    const local = (q
      ? INDIAN_EV_CITIES.filter((c) => c.name.toLowerCase().includes(q) || c.state.toLowerCase().includes(q))
      : INDIAN_EV_CITIES.slice(0, 10)
    ).map((c) => ({ name: c.name, subtitle: c.state }));
    if (q.length >= 3 && remoteDestOpts.length > 0) {
      const merged = [...remoteDestOpts];
      for (const l of local) {
        if (!merged.some((m) => m.name.toLowerCase() === l.name.toLowerCase())) {
          merged.push(l);
        }
      }
      return merged.slice(0, 8);
    }
    return local.slice(0, 8);
  }, [destination, remoteDestOpts]);

  const handleUseGpsLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setFormHint("GPS location is unavailable in this browser — search or pick a city instead.");
      return;
    }
    setGpsBusy(true);
    setFormHint(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const accM = pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null;
        let label = `Your location (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
        try {
          const res = await fetch(`${API_BASE}/api/location/reverse?lat=${lat}&lon=${lon}`);
          if (res.ok) {
            const data = await res.json();
            if (data.label) label = `${data.label} (GPS)`;
          }
        } catch {
          // Fallback to coordinates label
        }
        setOrigin(label);
        setOriginCoords({ lat, lon });
        setOriginAccuracyM(accM);
        setOpenDropdown(null);
        setGpsBusy(false);
        if (accM && accM > 350) {
          setFormHint(
            `Browser Wi-Fi/IP location is approximate (±${(accM / 1000).toFixed(1)} km). Type your exact locality or use "Pin Start (A) on map" for street-level accuracy.`
          );
        }
      },
      () => {
        setGpsBusy(false);
        setFormHint("Location permission denied — please search or choose a city from the dropdown.");
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 0 }
    );
  };

  const handleModelChange = (modelId: string) => {
    setSelectedModelId(modelId);
    setFormHint(null);
    const model = INDIA_EV_CATALOG.find((m) => m.id === modelId);
    if (!model || model.variants.length === 0) {
      setSelectedVariantId("");
      setVehicleMaxKw(undefined);
      return;
    }
    const first = model.variants[0];
    setSelectedVariantId(first.id);
    setBatteryKwhStr(String(first.batteryKwh));
    setVehicleMaxKw(first.maxDcKw);
  };

  const handleVariantChange = (variantId: string) => {
    setSelectedVariantId(variantId);
    setFormHint(null);
    const variant = selectedModel?.variants.find((v) => v.id === variantId);
    if (variant) {
      setBatteryKwhStr(String(variant.batteryKwh));
      setVehicleMaxKw(variant.maxDcKw);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const o = origin.trim();
    const d = destination.trim();
    const soc = Number(startSocStr);
    const kwh = Number(batteryKwhStr);

    if (!o || !d) {
      setFormHint("Please select both a starting location and destination.");
      return;
    }
    if (!startSocStr || Number.isNaN(soc) || soc < 5 || soc > 100) {
      setFormHint("Please enter your current battery percentage (5–100%).");
      return;
    }
    if (!batteryKwhStr || Number.isNaN(kwh) || kwh < 12 || kwh > 160) {
      setFormHint("Please select your EV variant or enter your EV pack capacity (kWh).");
      return;
    }
    setFormHint(null);
    const variantObj = selectedModel?.variants.find((v) => v.id === selectedVariantId);
    onSearchRoute({
      origin: o,
      destination: d,
      originLat: originCoords?.lat,
      originLon: originCoords?.lon,
      destLat: destCoords?.lat,
      destLon: destCoords?.lon,
      originAccuracyM,
      startSoc: soc,
      batteryKwh: kwh,
      vehicleMaxKw,
      evLabel: selectedModel
        ? `${selectedModel.brand} ${selectedModel.model} (${variantObj?.batteryKwh ?? kwh} kWh)`
        : `${kwh} kWh EV`,
    });
  };

  return (
    <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
      <form onSubmit={handleSubmit} autoComplete="off" className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
        {/* From Location Dropdown (GPS "Your location" + Searchable Cities) */}
        <div className="relative md:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
            From
          </label>
          <div className="relative">
            <input
              value={origin}
              onFocus={() => setOpenDropdown("origin")}
              onClick={() => setOpenDropdown("origin")}
              onBlur={() => setTimeout(() => setOpenDropdown((cur) => (cur === "origin" ? null : cur)), 180)}
              onChange={(e) => {
                setOrigin(e.target.value);
                setOriginCoords(null);
                setOpenDropdown("origin");
                setFormHint(null);
              }}
              placeholder="Your location"
              autoComplete="off"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 pr-7 text-sm text-white placeholder:text-zinc-500/70 outline-none focus:border-emerald-400"
            />
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setOpenDropdown((cur) => (cur === "origin" ? null : "origin"));
              }}
              aria-label="Toggle From location dropdown"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-zinc-200"
            >
              ▾
            </button>
          </div>

          {openDropdown === "origin" && (
            <div className="absolute left-0 right-0 top-full z-[950] mt-1 max-h-72 min-w-[260px] overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-950 p-1.5 shadow-2xl">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleUseGpsLocation();
                }}
                className="mb-1 flex w-full items-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-2 text-left text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20"
              >
                <span>📍</span>
                <span>{gpsBusy ? "Fetching GPS coordinates…" : "Your location (Use current GPS)"}</span>
              </button>
              {onRequestMapPick && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setOpenDropdown(null);
                    onRequestMapPick("origin");
                  }}
                  className="mb-1 flex w-full items-center gap-2 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1.5 text-left text-xs font-medium text-sky-200 hover:bg-sky-500/20"
                >
                  <span>🎯</span>
                  <span>Pin Start (A) on map</span>
                </button>
              )}
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                Or select / search location
              </p>
              {originMatches.map((city) => (
                <button
                  key={`${city.name}-${city.subtitle}-${city.lat ?? "loc"}`}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setOrigin(city.lat ? city.subtitle.split(",").slice(0, 2).join(", ") : city.name);
                    setOriginCoords(city.lat && city.lon ? { lat: city.lat, lon: city.lon } : null);
                    setOriginAccuracyM(null);
                    setOpenDropdown(null);
                    setFormHint(null);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800/80 hover:text-white"
                >
                  <span className="font-medium truncate">{city.name}</span>
                  <span className="max-w-[130px] truncate text-[10px] text-zinc-500">{city.subtitle}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* To Destination Searchable Dropdown */}
        <div className="relative md:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
            Destination
          </label>
          <div className="relative">
            <input
              value={destination}
              onFocus={() => setOpenDropdown("dest")}
              onClick={() => setOpenDropdown("dest")}
              onBlur={() => setTimeout(() => setOpenDropdown((cur) => (cur === "dest" ? null : cur)), 180)}
              onChange={(e) => {
                setDestination(e.target.value);
                setDestCoords(null);
                setOpenDropdown("dest");
                setFormHint(null);
              }}
              placeholder="Your destination"
              autoComplete="off"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 pr-7 text-sm text-white placeholder:text-zinc-500/70 outline-none focus:border-emerald-400"
            />
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setOpenDropdown((cur) => (cur === "dest" ? null : "dest"));
              }}
              aria-label="Toggle Destination dropdown"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-zinc-200"
            >
              ▾
            </button>
          </div>

          {openDropdown === "dest" && (destMatches.length > 0 || onRequestMapPick) && (
            <div className="absolute left-0 right-0 top-full z-[950] mt-1 max-h-64 min-w-[260px] overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-950 p-1.5 shadow-2xl">
              {onRequestMapPick && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setOpenDropdown(null);
                    onRequestMapPick("dest");
                  }}
                  className="mb-1 flex w-full items-center gap-2 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1.5 text-left text-xs font-medium text-sky-200 hover:bg-sky-500/20"
                >
                  <span>🎯</span>
                  <span>Pin Destination (B) on map</span>
                </button>
              )}
              <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                Select or search destination
              </p>
              {destMatches.map((city) => (
                <button
                  key={`${city.name}-${city.subtitle}-${city.lat ?? "loc"}`}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setDestination(city.lat ? city.subtitle.split(",").slice(0, 2).join(", ") : city.name);
                    setDestCoords(city.lat && city.lon ? { lat: city.lat, lon: city.lon } : null);
                    setOpenDropdown(null);
                    setFormHint(null);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-200 hover:bg-zinc-800/80 hover:text-white"
                >
                  <span className="font-medium truncate">{city.name}</span>
                  <span className="max-w-[130px] truncate text-[10px] text-zinc-500">{city.subtitle}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Indian 4W EV Model Selector */}
        <div className="md:col-span-2">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            EV Model (India)
          </label>
          <select
            value={selectedModelId}
            autoComplete="off"
            onChange={(e) => handleModelChange(e.target.value)}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-white outline-none focus:border-emerald-400"
          >
            <option value="">Select your EV</option>
            {groupedBrands.map(([brand, models]) => (
              <optgroup key={brand} label={brand}>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.brand} {m.model}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {/* Variant Selector */}
        <div className="md:col-span-2">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Variant
          </label>
          <select
            value={selectedVariantId}
            autoComplete="off"
            disabled={!selectedModel}
            onChange={(e) => handleVariantChange(e.target.value)}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-white outline-none focus:border-emerald-400 disabled:opacity-50"
          >
            <option value="">{selectedModel ? "Choose variant" : "Select EV first"}</option>
            {selectedModel?.variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        {/* EV Pack (kWh) */}
        <div className="md:col-span-1">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            EV Pack
          </label>
          <input
            type="number"
            step="0.1"
            min={12}
            max={160}
            value={batteryKwhStr}
            autoComplete="off"
            onChange={(e) => {
              setBatteryKwhStr(e.target.value);
              setFormHint(null);
            }}
            placeholder="Your EV pack"
            className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-xs font-medium tabular-nums text-white placeholder:text-[11px] placeholder:font-normal placeholder:text-zinc-500/75 outline-none focus:border-emerald-400"
          />
        </div>

        {/* Battery Percentage */}
        <div className="md:col-span-2">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Battery (%)
          </label>
          <input
            type="number"
            min={5}
            max={100}
            value={startSocStr}
            autoComplete="off"
            onChange={(e) => {
              setStartSocStr(e.target.value);
              setFormHint(null);
            }}
            placeholder="Your battery percentage"
            className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium tabular-nums text-white placeholder:font-normal placeholder:text-zinc-500/75 outline-none focus:border-emerald-400"
          />
        </div>

        {/* Submit */}
        <div className="md:col-span-1">
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {loading ? "…" : submitLabel}
          </button>
        </div>
      </form>

      {formHint && (
        <p className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200">
          {formHint}
        </p>
      )}

      {showPresets && onSelectPreset && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-zinc-500">Quick routes:</span>
            {PRESETS.map((p) => {
              const active = corridor.corridor_id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    const [o, d] = p.label.split(" (")[0].split(" → ");
                    setOrigin(o);
                    setDestination(d);
                    setOriginCoords(null);
                    setDestCoords(null);
                    setFormHint(null);
                    const soc = Number(startSocStr) >= 5 ? Number(startSocStr) : 25;
                    const kwh = Number(batteryKwhStr) >= 12 ? Number(batteryKwhStr) : 50;
                    onSelectPreset(p.id, soc, kwh, vehicleMaxKw);
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-200"
                      : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {onToggleAutoMapsPopup && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-sky-500/50">
              <input
                type="checkbox"
                checked={autoMapsPopup}
                onChange={onToggleAutoMapsPopup}
                className="accent-sky-400"
              />
              <span>Auto Google Maps handoff popup</span>
            </label>
          )}
        </div>
      )}

      {showPresets && routeHistory.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-zinc-800/70 pt-2">
          <span className="text-[11px] text-zinc-500">Recent trips:</span>
          {routeHistory.slice(0, 4).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setOrigin(item.origin);
                setDestination(item.destination);
                setStartSocStr(String(Math.round(item.start_soc)));
                setBatteryKwhStr(String(item.battery_kwh));
                setOriginCoords(null);
                setDestCoords(null);
                setFormHint(null);
                onSearchRoute({
                  origin: item.origin,
                  destination: item.destination,
                  startSoc: item.start_soc,
                  batteryKwh: item.battery_kwh,
                  vehicleMaxKw,
                });
              }}
              className="rounded-md border border-zinc-800 bg-zinc-900/70 px-2 py-0.5 text-[11px] text-zinc-300 transition hover:border-emerald-500/50 hover:text-white"
            >
              ↺ {item.origin} → {item.destination} (₹{Math.round(item.total_fare_inr)})
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
```

#### File: `frontend/components/RoadMap.tsx` (446 lines)

```tsx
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

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    const t = setTimeout(() => map.invalidateSize(), 150);

    return () => {
      clearTimeout(t);
      ro.disconnect();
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

    // Clean, staggered low-contrast Stop - (Spot Name) markers with exact center anchors
    const selectedSet = new Set(selectedStopIds);
    filteredChargers.forEach((ch, idx) => {
      const color = STATE_HEX[ch.truth_state];
      const isAdded = selectedSet.has(ch.station_id);
      const isSelected = selectedStationId === ch.station_id;
      const dotSize = isSelected || isAdded ? 16 : 12;
      const spotName = ch.station_name.split(" ").slice(0, 2).join(" ");
      const alignRight = idx % 2 === 0;

      const labelBg = isAdded
        ? "rgba(2, 132, 199, 0.85)"
        : isSelected
        ? "rgba(15, 23, 42, 0.86)"
        : "rgba(15, 23, 42, 0.62)";
      const labelText = isAdded || isSelected ? "#f8fafc" : "rgba(226, 232, 240, 0.82)";
      const labelBorder = isAdded
        ? "rgba(56, 189, 248, 0.7)"
        : isSelected
        ? "rgba(16, 185, 129, 0.7)"
        : "rgba(148, 163, 184, 0.28)";

      const icon = L.divIcon({
        className: "",
        iconSize: [dotSize, dotSize],
        iconAnchor: [dotSize / 2, dotSize / 2],
        html: `<div style="position:relative;width:${dotSize}px;height:${dotSize}px;cursor:pointer;">
          <div style="width:${dotSize}px;height:${dotSize}px;border-radius:9999px;background:${isAdded ? "#0284c7" : "#ffffff"};border:3px solid ${isAdded ? "#38bdf8" : color};box-shadow:0 1px 5px rgba(15,23,42,0.5);"></div>
          <div style="position:absolute;top:50%;${alignRight ? `left:${dotSize + 5}px;` : `right:${dotSize + 5}px;`}transform:translateY(-50%);background:${labelBg};color:${labelText};padding:2px 6px;border-radius:5px;font-size:10px;font-weight:500;white-space:nowrap;border:1px solid ${labelBorder};backdrop-filter:blur(2px);">
            Stop - ${spotName}
          </div>
        </div>`,
      });

      const marker = L.marker([ch.lat, ch.lon], {
        icon,
        zIndexOffset: isSelected ? 500 : isAdded ? 350 : 120,
      }).addTo(group);
      marker.on("click", () => onSelectStation(ch.station_id));
    });

    const boundsKey = `${corridor.corridor_id}:${corridor.origin_lat.toFixed(4)}:${corridor.origin_lon.toFixed(4)}:${corridor.dest_lat.toFixed(4)}:${corridor.dest_lon.toFixed(4)}:${selectedStopIds.join(",")}`;
    if (lastBoundsKeyRef.current !== boundsKey && pathCoords.length >= 2) {
      map.invalidateSize();
      const bounds = L.latLngBounds(pathCoords);
      map.fitBounds(bounds, { padding: [56, 56], maxZoom: 13 });
      lastBoundsKeyRef.current = boundsKey;
    }
  }, [
    hasPlannedRoute,
    corridor,
    routeGeometry,
    filteredChargers,
    selectedStopIds,
    selectedStationId,
    originAccuracyM,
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
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs">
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

          <span className="ml-auto text-xs font-medium tabular-nums text-emerald-300">
            {filteredChargers.length}/{discoverableChargers.length} shown
          </span>
        </div>
      )}

      {/* Map Viewport */}
      <div className={`relative min-h-[400px] flex-1 overflow-hidden rounded-xl border ${pickingOnMap ? "border-sky-400" : "border-zinc-800"}`}>
        <div ref={containerRef} className={`h-[400px] w-full ${pickingOnMap ? "!cursor-crosshair" : ""}`} />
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
```

#### File: `frontend/components/StationInspectorCard.tsx` (277 lines)

```tsx
"use client";

import React, { useState } from "react";
import {
  ConnectorReadiness,
  DiscoverableCharger,
  StationInfo,
  TRUTH_BADGE_CLASS,
} from "@/lib/types";

interface Props {
  hasPlannedRoute: boolean;
  station: StationInfo | null;
  connectors: ConnectorReadiness[];
  batteryKwh: number;
  discoverableCharger?: DiscoverableCharger | null;
  preferredStationIds: string[];
  selectedStopIds: string[];
  onTogglePreferred: (stationId: string) => void;
  onToggleRouteStop: (stationId: string) => void;
}

export function StationInspectorCard({
  hasPlannedRoute,
  station,
  connectors,
  batteryKwh,
  discoverableCharger,
  preferredStationIds,
  selectedStopIds,
  onTogglePreferred,
  onToggleRouteStop,
}: Props) {
  const [chargePct, setChargePct] = useState<number>(60);

  if (!hasPlannedRoute || !station) {
    return (
      <div className="flex h-full min-h-[460px] flex-col items-center justify-center rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-6 text-center shadow-xl">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-lg text-emerald-300">
          ⚡
        </div>
        <h3 className="text-base font-semibold text-white">Verified Charger Details</h3>
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-zinc-400">
          Plan a route on the top bar, then click any stop inside Charge Zone to inspect its 4-signal verification, required app, and live ₹ fare calculator.
        </p>
      </div>
    );
  }

  const stConns = connectors.filter((c) => c.station_id === station.station_id);
  const primary =
    stConns.find((c) => c.truth_state === "VERIFIED_AVAILABLE") ??
    stConns.find((c) => c.truth_state === "AT_RISK") ??
    stConns[0];

  const signals = primary?.verification_signals ?? {
    ocpp_ok: true,
    bms_ok: true,
    gateway_ok: station.gateway_status === "ONLINE",
    driver_ok: station.driver_report_status === "WORKING",
    verified_count: 4,
  };

  const kwhNeeded = batteryKwh * (chargePct / 100);
  const baseFare = kwhNeeded * station.tariff_inr_per_kwh;
  const gst = station.gst_included ? 0 : baseFare * 0.18;
  const totalPayable = baseFare + gst;
  const usableKw = Math.max(5, primary?.effective_kw || 50);
  const estMinutes = (kwhNeeded / usableKw) * 60;
  const trappedWallet = station.supports_upi_roaming
    ? 0
    : Math.max(0, station.min_wallet_preload_inr - totalPayable);

  const isAddedStop = selectedStopIds.includes(station.station_id);

  return (
    <div className="flex h-full flex-col justify-between gap-3 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-zinc-400">
              {station.operator} • Km {discoverableCharger?.km_along_route ?? station.km_from_origin.toFixed(0)}
              {discoverableCharger && (
                <span className="ml-1.5 font-medium text-sky-300">
                  • Detour +{discoverableCharger.detour_km} km ({discoverableCharger.detour_minutes}m)
                </span>
              )}
            </p>
            <h3 className="mt-0.5 text-base font-semibold text-white">{station.name}</h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onTogglePreferred(station.station_id)}
              title="Bookmark as preferred charger"
              className={`rounded-lg border px-2 py-0.5 text-xs font-medium transition ${
                preferredStationIds.includes(station.station_id)
                  ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                  : "border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {preferredStationIds.includes(station.station_id) ? "★ Saved" : "☆ Save"}
            </button>
            {primary && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  TRUTH_BADGE_CLASS[primary.truth_state]
                }`}
              >
                {primary.truth_state}
              </span>
            )}
          </div>
        </div>

        {/* Explicit Route Stop Control + Navigate Link */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleRouteStop(station.station_id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              isAddedStop
                ? "border-emerald-400 bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                : "border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
            }`}
          >
            {isAddedStop ? "✓ Added to Route (Remove)" : "+ Add to Route"}
          </button>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${station.lat},${station.lon}&travelmode=driving&dir_action=navigate`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
          >
            Navigate to Charger ↗
          </a>
        </div>

        {station.amenities && station.amenities.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {station.amenities.map((am) => (
              <span
                key={am}
                className="rounded-md border border-zinc-800 bg-zinc-900/80 px-2 py-0.5 text-[11px] text-zinc-300"
              >
                {am}
              </span>
            ))}
          </div>
        )}

        {/* Retained 4-Signal Live Verification Grid */}
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          {[
            [
              "1. OCPP Hardware",
              signals.ocpp_ok,
              primary?.heartbeat_age_sec !== null && primary?.heartbeat_age_sec !== undefined
                ? `${primary.heartbeat_age_sec.toFixed(0)}s HB`
                : "Stale",
            ],
            [
              "2. Vehicle BMS",
              signals.bms_ok,
              `${primary?.effective_kw.toFixed(0) ?? 0}/${primary?.rated_kw.toFixed(0) ?? 60} kW`,
            ],
            ["3. App Server", signals.gateway_ok, station.gateway_status],
            ["4. Driver Check-In", signals.driver_ok, station.driver_report_status],
          ].map(([label, ok, detail]) => (
            <div
              key={String(label)}
              className={`rounded-lg border px-2.5 py-2 ${
                ok
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                  : "border-rose-500/45 bg-rose-500/15 text-rose-200"
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{label}</span>
                <span>{ok ? "✓" : "✕"}</span>
              </div>
              <p className="mt-0.5 text-[11px] font-medium tabular-nums opacity-85">{detail}</p>
            </div>
          ))}
        </div>

        {/* Retained App Required & Payment Warning */}
        <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">App / Payment Needed</span>
            <span className="font-semibold text-zinc-100">{station.app_name}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-zinc-400">Tariff Rate</span>
            <span className="font-semibold tabular-nums text-zinc-100">
              ₹{station.tariff_inr_per_kwh.toFixed(1)} / kWh{" "}
              <span className="font-normal text-zinc-400">(+18% GST)</span>
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-zinc-400">Wallet Rule</span>
            {station.supports_upi_roaming ? (
              <span className="font-semibold text-emerald-300">
                ✓ Direct UPI / Unified Pass (₹0 trapped)
              </span>
            ) : (
              <span className="font-semibold text-amber-300">
                ⚠ Min ₹{station.min_wallet_preload_inr} wallet preload
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Interactive 10% - 100% Charge Calculator Slider */}
      <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/25 to-zinc-950 p-3.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-emerald-200">
            Charge Amount Calculator ({batteryKwh} kWh EV)
          </span>
          <span className="text-sm font-bold tabular-nums text-white">+{chargePct}%</span>
        </div>

        <input
          type="range"
          min={10}
          max={100}
          step={5}
          value={chargePct}
          onChange={(e) => setChargePct(Number(e.target.value))}
          className="mt-2.5 w-full accent-emerald-400"
        />

        <div className="mt-2 flex gap-1.5">
          {[10, 25, 60, 80, 100].map((pct) => (
            <button
              key={pct}
              onClick={() => setChargePct(pct)}
              className={`flex-1 rounded-md border py-1 text-xs tabular-nums transition ${
                chargePct === pct
                  ? "border-emerald-400 bg-emerald-500/20 font-semibold text-emerald-200"
                  : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {pct}%
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-zinc-800/80 pt-2.5 text-center">
          <div>
            <p className="text-[11px] text-zinc-400">Energy</p>
            <p className="text-base font-semibold tabular-nums text-zinc-100">{kwhNeeded.toFixed(1)} kWh</p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-400">Payable (incl. GST)</p>
            <p className="text-lg font-bold tabular-nums text-emerald-300">
              ₹{Math.round(totalPayable)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-400">Est. Time</p>
            <p className="text-base font-semibold tabular-nums text-zinc-100">
              {primary?.truth_state === "AT_RISK" ? "FAILS" : `${Math.round(estMinutes)} min`}
            </p>
          </div>
        </div>

        {trappedWallet > 0 && (
          <p className="mt-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-center text-xs text-amber-200">
            Proprietary wallet trap: ₹{Math.round(trappedWallet)} stays stuck after this charge!
          </p>
        )}
      </div>
    </div>
  );
}
```

#### File: `frontend/components/ChoreographyDock.tsx` (245 lines)

```tsx
"use client";

import React from "react";
import { DiscoverableCharger, TRUTH_BADGE_CLASS, TripPlan } from "@/lib/types";

interface Props {
  hasPlannedRoute: boolean;
  tripPlan: TripPlan;
  discoverableChargers: DiscoverableCharger[];
  selectedStopIds: string[];
  onSelectStation: (sid: string) => void;
  onToggleRouteStop: (sid: string) => void;
}

function fmtDuration(minutes?: number): string {
  const m = Math.max(0, Math.round(minutes ?? 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

export function ChoreographyDock({
  hasPlannedRoute,
  tripPlan,
  discoverableChargers,
  selectedStopIds,
  onSelectStation,
  onToggleRouteStop,
}: Props) {
  if (!hasPlannedRoute) {
    return null;
  }

  const selectedSet = new Set(selectedStopIds);
  const addedStops = tripPlan.pit_stops;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* LEFT 7 COLS: Selected Stops (if any) + Discovered Chargers Along Original Route */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Chargers Along Route ({tripPlan.origin} → {tripPlan.destination})
              </h3>
              <p className="text-xs text-zinc-400">
                Original route stays unchanged unless you explicitly click &ldquo;+ Add to Route&rdquo;.
              </p>
            </div>
            {tripPlan.google_maps_url && (
              <a
                href={tripPlan.google_maps_url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-sky-400/50 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
              >
                {addedStops.length > 0
                  ? `Open Route (${addedStops.length} Stop${addedStops.length > 1 ? "s" : ""}) in Google Maps ↗`
                  : "Open Direct Route in Google Maps ↗"}
              </a>
            )}
          </div>

          {addedStops.length > 0 && (
            <div className="mb-3 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                Added Route Stops ({addedStops.length})
              </p>
              <div className="space-y-1.5">
                {addedStops.map((stop) => (
                  <div
                    key={stop.station_id}
                    onClick={() => onSelectStation(stop.station_id)}
                    className="flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-zinc-950/80 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-white">
                        Stop #{stop.stop_number}: {stop.station_name}
                      </span>
                      <span className="ml-2 text-zinc-400">
                        Km {stop.km_from_origin} • {stop.effective_kw} kW • {stop.app_name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold tabular-nums text-emerald-300">₹{stop.total_payable_inr}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleRouteStop(stop.station_id);
                        }}
                        className="rounded border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
            {discoverableChargers.map((ch) => {
              const isAdded = selectedSet.has(ch.station_id);
              return (
                <div
                  key={ch.station_id}
                  onClick={() => onSelectStation(ch.station_id)}
                  className="flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5 text-xs transition hover:border-emerald-500/50"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-zinc-100">{ch.station_name}</p>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                          TRUTH_BADGE_CLASS[ch.truth_state]
                        }`}
                      >
                        {ch.verified_available ? "Verified Available" : ch.truth_state.replaceAll("_", " ")}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      {ch.operator} • Km {ch.km_along_route} along route •{" "}
                      <strong className="font-semibold text-sky-300">
                        +{ch.detour_km} km ({ch.detour_minutes}m detour)
                      </strong>{" "}
                      • {ch.connector_types.join(", ")} ({ch.effective_kw} kW)
                    </p>
                    {ch.amenities && ch.amenities.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {ch.amenities.map((a) => (
                          <span
                            key={a}
                            className="rounded border border-zinc-700/70 bg-zinc-950/70 px-2 py-0.5 text-[11px] text-zinc-300"
                          >
                            {a}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-1.5 text-right">
                    <p className="text-sm font-semibold tabular-nums text-emerald-300">
                      ₹{ch.tariff_inr_per_kwh}/kWh
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleRouteStop(ch.station_id);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          isAdded
                            ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                            : "border border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                        }`}
                      >
                        {isAdded ? "✓ Added" : "+ Add to Route"}
                      </button>
                      <a
                        href={ch.google_maps_stop_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/20"
                      >
                        Navigate ↗
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT 5 COLS: Journey Readiness & Avoided Unreliable Stations */}
      <div className="lg:col-span-5 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Journey Feasibility Summary</h3>
            <p className="text-xs text-zinc-400">
              Real road distance &amp; verified charger insights
            </p>
          </div>
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            🏅 {tripPlan.badge.title}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
            <p className="text-xs text-zinc-400">Direct Road Drive Time</p>
            <p className="mt-1 text-base font-semibold tabular-nums text-white">
              {fmtDuration(tripPlan.drive_minutes)}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
            <p className="text-xs text-zinc-400">Verified Along Route</p>
            <p className="mt-1 text-base font-semibold tabular-nums text-emerald-300">
              {tripPlan.verified_along_route_count ?? 0} Stations Ready
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
            <p className="text-xs text-zinc-400">Est. Energy Needed</p>
            <p className="mt-1 text-base font-semibold tabular-nums text-sky-300">
              {tripPlan.estimated_trip_charge_kwh ?? 0} kWh
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
            <p className="text-xs text-zinc-400">Road &amp; Traffic</p>
            <p className="mt-1 font-semibold text-zinc-100">
              {tripPlan.traffic_level} ({tripPlan.weather})
            </p>
          </div>
        </div>

        {tripPlan.skipped_traps.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-300">
              Flagged Chargers to Watch Out For ({tripPlan.skipped_traps.length})
            </p>
            {tripPlan.skipped_traps.map((trap) => (
              <div
                key={trap.station_id}
                onClick={() => onSelectStation(trap.station_id)}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-rose-500/40 bg-rose-950/25 px-3 py-2 text-xs text-rose-200"
              >
                <span>
                  ⚠ <strong>{trap.station_name}</strong> (App shows {trap.reported_status})
                </span>
                <span className="tabular-nums text-[11px]">Km {trap.km_from_origin}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

#### File: `frontend/components/ConnectorLedger.tsx` (239 lines)

```tsx
"use client";

import React, { useState } from "react";
import { ConnectorReadiness, StationInfo, TRUTH_BADGE_CLASS, TruthState } from "@/lib/types";

interface Props {
  connectors: ConnectorReadiness[];
  stations?: StationInfo[];
}

const FRIENDLY_LABELS: Record<TruthState, string> = {
  VERIFIED_AVAILABLE: "Ready to Charge",
  OCCUPIED: "In Use Now",
  POWER_LIMITED: "Charging Slowly",
  UNVERIFIED: "Status Unclear",
  AT_RISK: "Issue Reported",
  UNAVAILABLE: "Out of Service",
};

const FILTERS: { id: "ALL" | TruthState; label: string }[] = [
  { id: "ALL", label: "All Chargers" },
  { id: "VERIFIED_AVAILABLE", label: "Ready to Charge" },
  { id: "POWER_LIMITED", label: "Charging Slowly" },
  { id: "AT_RISK", label: "Issue Reported" },
  { id: "OCCUPIED", label: "In Use" },
  { id: "UNVERIFIED", label: "Unclear" },
  { id: "UNAVAILABLE", label: "Out of Service" },
];

export function ConnectorLedger({ connectors, stations = [] }: Props) {
  const [filter, setFilter] = useState<"ALL" | TruthState>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visible =
    filter === "ALL" ? connectors : connectors.filter((c) => c.truth_state === filter);

  const inspected =
    connectors.find((c) => c.connector_id === selectedId) ??
    visible.find((c) => c.truth_state === "AT_RISK") ??
    visible[0] ??
    null;

  const stationName = (sid: string) =>
    stations.find((s) => s.station_id === sid)?.name ?? sid;

  const friendlySummary = (c: ConnectorReadiness): string => {
    if (c.truth_state === "VERIFIED_AVAILABLE") {
      return `Working smoothly at up to ${c.effective_kw.toFixed(0)} kW. Online checks, recent EV sessions, and payment system are all green.`;
    }
    if (c.truth_state === "POWER_LIMITED") {
      return `Delivering reduced power (${c.effective_kw.toFixed(0)} kW instead of ${c.rated_kw.toFixed(0)} kW), so charging will take longer than normal.`;
    }
    if (c.truth_state === "OCCUPIED") {
      return `Another EV is currently charging here (${c.effective_kw.toFixed(0)} kW). Estimated free in ~${c.expected_release_min.toFixed(0)} mins.`;
    }
    if (c.truth_state === "AT_RISK") {
      return "Standard apps may still show this bay as free, but recent vehicles reported failed starts, zero power, or a downed payment app.";
    }
    if (c.truth_state === "UNVERIFIED") {
      return "Live status from this charger has gone quiet. Check an alternative bay before driving out of your way.";
    }
    return "This connector is currently offline or turned off for maintenance.";
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-8 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              Charger Health Along Your Route ({visible.length} of {connectors.length} plugs)
            </h3>
            <p className="text-xs text-zinc-400">
              Plain-English status verified against real charging sessions &amp; payment app uptime
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  filter === f.id
                    ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200"
                    : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[400px] overflow-auto rounded-xl border border-zinc-800/80">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-zinc-900 text-[11px] uppercase text-zinc-400">
              <tr>
                <th className="px-3 py-2.5">Station &amp; Plug</th>
                <th className="px-3 py-2.5">Public App Shows</th>
                <th className="px-3 py-2.5">Verified Status</th>
                <th className="px-3 py-2.5">Real Speed</th>
                <th className="px-3 py-2.5">Health Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {visible.map((c) => {
                const mismatch =
                  c.reported_status === "AVAILABLE" && c.truth_state !== "VERIFIED_AVAILABLE";
                return (
                  <tr
                    key={c.connector_id}
                    onClick={() => setSelectedId(c.connector_id)}
                    className={`cursor-pointer transition hover:bg-zinc-900/70 ${
                      inspected?.connector_id === c.connector_id ? "bg-zinc-900/90" : ""
                    }`}
                  >
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-zinc-100">{stationName(c.station_id)}</p>
                      <p className="text-[11px] text-zinc-400">
                        {c.connector_id} • {c.connector_type} plug
                      </p>
                    </td>
                    <td className="px-3 py-2.5 text-zinc-300">
                      <span className="capitalize">{c.reported_status.toLowerCase()}</span>
                      {mismatch && (
                        <span className="ml-1.5 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                          Mismatch
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          TRUTH_BADGE_CLASS[c.truth_state]
                        }`}
                      >
                        {FRIENDLY_LABELS[c.truth_state]}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-zinc-200">
                      {c.effective_kw.toFixed(0)} kW{" "}
                      <span className="text-[10px] text-zinc-500">/ {c.rated_kw.toFixed(0)}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-16 overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className={`h-full ${
                              c.readiness_score >= 70
                                ? "bg-emerald-400"
                                : c.readiness_score >= 45
                                ? "bg-amber-400"
                                : "bg-rose-500"
                            }`}
                            style={{ width: `${c.readiness_score}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs font-bold text-zinc-200">
                          {c.readiness_score.toFixed(0)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Simple Plain-English Checkup Card */}
      <div className="lg:col-span-4 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Simple Charger Checkup</h3>
          {inspected && (
            <span
              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                TRUTH_BADGE_CLASS[inspected.truth_state]
              }`}
            >
              {FRIENDLY_LABELS[inspected.truth_state]}
            </span>
          )}
        </div>

        {inspected ? (
          <div className="space-y-3 text-xs">
            <div className="border-b border-zinc-800 pb-2">
              <p className="text-sm font-bold text-zinc-100">{stationName(inspected.station_id)}</p>
              <p className="text-[11px] text-zinc-400">
                Plug {inspected.connector_id} ({inspected.connector_type}) • App:{" "}
                {inspected.app_name ?? "Standard UPI / App"}
              </p>
            </div>

            <p className="leading-relaxed text-zinc-200">{friendlySummary(inspected)}</p>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {[
                ["Charger Online", inspected.verification_signals?.ocpp_ok ?? true],
                ["Full Charging Speed", inspected.verification_signals?.bms_ok ?? true],
                ["Payment App Working", inspected.verification_signals?.gateway_ok ?? true],
                ["Clear Parking Bay", inspected.verification_signals?.driver_ok ?? true],
              ].map(([label, ok]) => (
                <div
                  key={String(label)}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-2 ${
                    ok
                      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                      : "border-rose-500/45 bg-rose-500/15 text-rose-200"
                  }`}
                >
                  <span>{label}</span>
                  <span className="font-bold">{ok ? "✓ Yes" : "✕ No"}</span>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
              <p className="mb-1.5 text-[11px] font-semibold uppercase text-zinc-400">
                What You Should Do
              </p>
              <ul className="space-y-1 text-zinc-300">
                {inspected.ops_actions.map((act) => (
                  <li key={act} className="flex items-start gap-1.5">
                    <span className="text-emerald-400">▸</span>
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <p className="text-xs text-zinc-500">Click any charger row to see its simple health check.</p>
        )}
      </div>
    </div>
  );
}
```

#### File: `frontend/components/AlertsAndPipelinePanel.tsx` (124 lines)

```tsx
"use client";

import React from "react";
import { OperationalAlert, RuntimeState } from "@/lib/types";

interface Props {
  alerts: OperationalAlert[];
  metrics: RuntimeState["metrics"];
}

const SEV_CLASS: Record<OperationalAlert["severity"], string> = {
  CRITICAL: "border-rose-500/50 bg-rose-500/10 text-rose-200",
  HIGH: "border-amber-500/50 bg-amber-500/10 text-amber-200",
  MEDIUM: "border-orange-500/40 bg-orange-500/10 text-orange-200",
  INFO: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
};

export function AlertsAndPipelinePanel({ alerts, metrics }: Props) {
  const stages = [
    {
      step: "1. Collect Data",
      title: "Condense Input Stream (Kafka + HTTP)",
      detail: `${metrics.raw_events_received} charger, battery, app payment & road traffic updates processed`,
    },
    {
      step: "2. Clean & Verify",
      title: "Data Filtering & Deduplication",
      detail: `${metrics.duplicates_dropped} duplicates removed & ${metrics.out_of_order_events} delayed messages sorted`,
    },
    {
      step: "3. Spatial Zones",
      title: "Condense Route & Station Geofences",
      detail: "Monitors route proximity & charger health changes without duplicate alerts",
    },
    {
      step: "4. Python Engine",
      title: "ChargeProof Condense Python CTF",
      detail: `Scores charger reliability & EV range in ${metrics.avg_processing_ms.toFixed(2)} ms per event`,
    },
    {
      step: "5. Instant Updates",
      title: "Output Stream → Planner & Alerts",
      detail: `${metrics.reroutes_triggered} safe reroutes • ${metrics.noise_reduction_pct}% alert noise reduced`,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="lg:col-span-6 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Recent Station Alerts ({alerts.length})
          </h3>
          <span className="text-xs text-zinc-400">
            {metrics.recoveries_detected} chargers verified back online
          </span>
        </div>

        <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
          {alerts.length === 0 ? (
            <p className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 text-xs text-zinc-400">
              All monitored corridor chargers are operating normally right now.
            </p>
          ) : (
            alerts.map((al) => (
              <div
                key={al.alert_id}
                className={`rounded-xl border p-3 text-xs ${SEV_CLASS[al.severity]}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{al.title}</span>
                  <span className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[10px]">
                    {al.severity}
                  </span>
                </div>
                <p className="mt-1 opacity-90">{al.message}</p>
                {al.ops_actions.length > 0 && (
                  <p className="mt-1.5 font-mono text-[10px] opacity-80">
                    Advice: {al.ops_actions[0]}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Retained Condense Python Technology Section */}
      <div className="lg:col-span-6 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">
              Condense Python Technology Pipeline
            </h3>
            <p className="text-xs text-zinc-400">
              Real-time Python Custom Transform Framework (CTF) powering ChargeProof
            </p>
          </div>
          <span className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-emerald-300">
            CONDENSE PYTHON CTF
          </span>
        </div>

        <div className="space-y-2">
          {stages.map((st, idx) => (
            <div
              key={st.step}
              className="rounded-xl border border-zinc-800 bg-zinc-900/70 px-3.5 py-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold text-emerald-300">{st.step}</span>
                <span className="font-semibold text-zinc-100">{st.title}</span>
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">{st.detail}</p>
              {idx < stages.length - 1 && (
                <div className="mt-1 text-center font-mono text-[10px] text-zinc-600">↓</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
```

#### File: `frontend/components/EvaluationPanel.tsx` (103 lines)

```tsx
"use client";

import React from "react";
import { BenchmarkReport } from "@/lib/types";

interface Props {
  benchmark: BenchmarkReport | null;
  running: boolean;
  onRunBenchmark: () => void;
}

export function EvaluationPanel({ benchmark, running, onRunBenchmark }: Props) {
  return (
    <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-5 shadow-xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white">
            Reliability Benchmark: Standard Apps vs. ChargeProof (200 Simulated Trips)
          </h3>
          <p className="mt-0.5 text-xs text-zinc-400">
            Simulated road test comparing trips that trust charger apps alone against ChargeProof’s 4-signal verification.
          </p>
        </div>
        <button
          onClick={onRunBenchmark}
          disabled={running}
          className="rounded-xl border border-emerald-500/60 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
        >
          {running ? "Testing 200 Trips…" : "Re-Run 200-Trip Test"}
        </button>
      </div>

      {benchmark && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Plain-English Stranded Comparison */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
            <p className="text-xs font-semibold text-zinc-200">
              How Often Drivers Reach a Broken Charger ({benchmark.num_trips} Simulated Trips)
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-rose-300">Regular Apps (Show Unverified Chargers)</span>
                  <span className="font-mono font-bold text-rose-300">
                    {benchmark.baseline_stranded_rate_pct}% ({benchmark.baseline_stranded_arrivals} failed stops)
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full bg-rose-500"
                    style={{ width: `${Math.min(100, benchmark.baseline_stranded_rate_pct)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-emerald-300">ChargeProof (4-Signal Verified Stops)</span>
                  <span className="font-mono font-bold text-emerald-300">
                    {benchmark.chargeproof_stranded_rate_pct}% ({benchmark.chargeproof_stranded_arrivals} failed stops)
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${Math.max(2, benchmark.chargeproof_stranded_rate_pct)}%` }}
                  />
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs text-zinc-300">
              Result:{" "}
              <span className="font-mono text-sm font-bold text-emerald-300">
                {benchmark.stranded_reduction_pct}% fewer drivers stranded
              </span>{" "}
              at dead or offline chargers.
            </p>
          </div>

          {/* Everyday Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              ["Broken Stops Caught", `${benchmark.failed_start_detection_recall_pct}%`, "text-emerald-300"],
              ["Status Accuracy", `${benchmark.readiness_classification_accuracy_pct}%`, "text-sky-300"],
              ["False Warnings", `${benchmark.healthy_false_alarm_rate_pct}%`, "text-zinc-100"],
              ["Recoveries Spotted", `${benchmark.recovery_detection_rate_pct}%`, "text-emerald-300"],
              ["Update Speed", `${benchmark.mean_decision_latency_ms} ms`, "text-sky-300"],
              ["Noise Filtered", `${benchmark.noise_reduction_pct}%`, "text-purple-300"],
            ].map(([label, val, cls]) => (
              <div
                key={label}
                className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3"
              >
                <p className="text-[11px] text-zinc-400">{label}</p>
                <p className={`mt-1 font-mono text-xl font-extrabold ${cls}`}>{val}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
```

#### File: `frontend/components/HeroComparison.tsx` (145 lines)

```tsx
"use client";

import React from "react";
import { VehicleDecision, VehicleState } from "@/lib/types";

interface Props {
  vehicles: VehicleState[];
  decisions: VehicleDecision[];
  selectedVehicleId: string;
  onSelectVehicle: (vid: string) => void;
}

export function HeroComparison({
  vehicles,
  decisions,
  selectedVehicleId,
  onSelectVehicle,
}: Props) {
  const veh = vehicles.find((v) => v.vehicle_id === selectedVehicleId) ?? vehicles[0];
  const decision =
    decisions.find((d) => d.vehicle_id === veh?.vehicle_id) ?? veh?.last_decision;

  if (!veh || !decision) return null;

  const isReroute = decision.decision === "REROUTE";

  return (
    <section className="space-y-3">
      {/* Simple Vehicle Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-zinc-200">
          What Happens To Driver{" "}
          <span className="font-mono text-emerald-300">{veh.vehicle_id}</span>{" "}
          <span className="text-zinc-400 font-normal">
            (at {veh.soc.toFixed(0)}% battery, needs {decision.energy_required_kwh.toFixed(0)} kWh)
          </span>
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {vehicles.slice(0, 6).map((v) => {
            const active = v.vehicle_id === veh.vehicle_id;
            const d = decisions.find((x) => x.vehicle_id === v.vehicle_id) ?? v.last_decision;
            const rerouted = d?.decision === "REROUTE";
            return (
              <button
                key={v.vehicle_id}
                onClick={() => onSelectVehicle(v.vehicle_id)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "border-emerald-400/80 bg-emerald-500/20 text-emerald-100"
                    : rerouted
                    ? "border-amber-500/50 bg-amber-500/15 text-amber-200"
                    : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {v.vehicle_id} ({v.soc.toFixed(0)}%)
              </button>
            );
          })}
        </div>
      </div>

      {/* Side-by-Side Clear Outcome Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* LEFT: Legacy App */}
        <div
          className={`rounded-2xl border p-5 ${
            decision.baseline_would_fail
              ? "border-rose-500/45 bg-gradient-to-br from-rose-950/30 to-zinc-950"
              : "border-zinc-800 bg-zinc-950"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              1. Normal Charging App
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                decision.baseline_would_fail
                  ? "bg-rose-500/20 text-rose-300"
                  : "bg-zinc-800 text-zinc-300"
              }`}
            >
              {decision.baseline_would_fail ? "DRIVER GETS STRANDED" : "OK"}
            </span>
          </div>

          <div className="mt-3 flex items-baseline justify-between gap-2">
            <p className="text-lg font-bold text-zinc-100">
              Sends driver to <span className="font-mono">{decision.baseline_connector_id}</span>
            </p>
            <span className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-xs text-emerald-300">
              App says: {decision.baseline_reported_status ?? "AVAILABLE"}
            </span>
          </div>

          <p className="mt-2.5 text-sm text-zinc-300">
            {decision.baseline_would_fail
              ? "Why it fails: The app trusts what the charger claims. Real EVs plugging in recently got 0 kW or stale silent telemetry."
              : "This station has fresh telemetry and healthy recent sessions, so the normal route works fine."}
          </p>
        </div>

        {/* RIGHT: ChargeProof */}
        <div
          className={`rounded-2xl border p-5 ${
            isReroute
              ? "border-emerald-500/60 bg-gradient-to-br from-emerald-950/35 to-zinc-950"
              : "border-sky-500/40 bg-gradient-to-br from-sky-950/20 to-zinc-950"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
              2. ChargeProof (Vehicle-Verified)
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                isReroute
                  ? "bg-emerald-500/25 text-emerald-200"
                  : "bg-sky-500/20 text-sky-200"
              }`}
            >
              {isReroute ? "AUTO-REROUTED SAFELY" : "VERIFIED SAFE"}
            </span>
          </div>

          <div className="mt-3 flex items-baseline justify-between gap-2">
            <p className="text-lg font-bold text-white">
              Routes driver to{" "}
              <span className="font-mono text-emerald-300">{decision.recommended_connector_id}</span>
            </p>
            <span className="font-mono text-xs text-emerald-200">
              Trust {decision.recommended_readiness_score?.toFixed(0) ?? "—"}/100
            </span>
          </div>

          <p className="mt-2.5 text-sm text-zinc-200">
            {isReroute
              ? `Diverted before arrival (+${decision.detour_min.toFixed(1)} min drive). Verified ${decision.energy_deliverable_kwh.toFixed(0)} kWh deliverable in window (~${Math.min(99, decision.estimated_charge_min).toFixed(0)} min charge).`
              : `Confirmed working by real EV charging curves (~${Math.min(99, decision.estimated_charge_min).toFixed(0)} min to reach ${veh.target_soc.toFixed(0)}%).`}
          </p>
        </div>
      </div>
    </section>
  );
}
```

#### File: `frontend/components/DemoModeWorkspace.tsx` (608 lines)

```tsx
"use client";

import L from "leaflet";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { attachChargeProofTiles } from "@/lib/leafletTiles";
import { RouteSearchPayload, TripPlannerBar } from "@/components/TripPlannerBar";
import { CorridorInfo, DiscoverableCharger, TruthState } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://127.0.0.1:8008";

interface Props {
  initialCorridor: CorridorInfo;
  initialGeometry: [number, number][];
  initialChargers: DiscoverableCharger[];
}

type SimStatus = "IDLE" | "DRIVING" | "PAUSED" | "DIVERTING" | "CHARGING" | "ARRIVED";

function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371.0;
  const p1 = (a[0] * Math.PI) / 180;
  const p2 = (b[0] * Math.PI) / 180;
  const dp = ((b[0] - a[0]) * Math.PI) / 180;
  const dl = ((b[1] - a[1]) * Math.PI) / 180;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, h)));
}

function buildPolylineMetrics(pts: [number, number][]) {
  const cum: number[] = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += haversineKm(pts[i - 1], pts[i]);
    cum.push(total);
  }
  return { cum, totalKm: Math.max(1, total) };
}

function interpolateAlongPolyline(
  pts: [number, number][],
  cum: number[],
  targetKm: number
): [number, number] {
  if (pts.length === 0) return [19.0, 73.8];
  if (pts.length === 1 || targetKm <= 0) return pts[0];
  const maxKm = cum[cum.length - 1];
  if (targetKm >= maxKm) return pts[pts.length - 1];

  for (let i = 1; i < cum.length; i++) {
    if (cum[i] >= targetKm) {
      const segLen = Math.max(1e-6, cum[i] - cum[i - 1]);
      const t = (targetKm - cum[i - 1]) / segLen;
      return [
        pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
        pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t,
      ];
    }
  }
  return pts[pts.length - 1];
}

const STATE_HEX: Record<TruthState, string> = {
  VERIFIED_AVAILABLE: "#10b981",
  OCCUPIED: "#38bdf8",
  POWER_LIMITED: "#f97316",
  UNVERIFIED: "#f59e0b",
  AT_RISK: "#f43f5e",
  UNAVAILABLE: "#71717a",
};

export function DemoModeWorkspace({
  initialCorridor,
  initialGeometry,
  initialChargers,
}: Props) {
  const [corridor, setCorridor] = useState<CorridorInfo>(initialCorridor);
  const [geometry, setGeometry] = useState<[number, number][]>(initialGeometry);
  const [chargers, setChargers] = useState<DiscoverableCharger[]>(initialChargers);
  const [loadingRoute, setLoadingRoute] = useState(false);

  // Selected Demo EV specs
  const [evName, setEvName] = useState("Demo 50 kWh EV");
  const [batteryKwh, setBatteryKwh] = useState(50);
  const [vehicleMaxKw, setVehicleMaxKw] = useState(60);
  const [startSoc, setStartSoc] = useState(25);

  // Simulation runtime state
  const [simStatus, setSimStatus] = useState<SimStatus>("IDLE");
  const [simMultiplier, setSimMultiplier] = useState<number>(5); // 1x, 2x, 5x, 10x, 25x
  const [cruiseKph, setCruiseKph] = useState<number>(70);
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [soc, setSoc] = useState<number>(25);
  const [chargingTarget, setChargingTarget] = useState<DiscoverableCharger | null>(null);
  const [chargeGoalSoc, setChargeGoalSoc] = useState<number>(80);
  const [kwhChargedSession, setKwhChargedSession] = useState<number>(0);
  const [sessionFareInr, setSessionFareInr] = useState<number>(0);
  const [proximityPrompt, setProximityPrompt] = useState<{
    charger: DiscoverableCharger;
    distKm: number;
  } | null>(null);

  // Strict per-session dedup for demo notifications (fires ONCE per station)
  const alertedStationsRef = useRef<Set<string>>(new Set());

  const polyInfo = useMemo(() => {
    const pts: [number, number][] =
      geometry.length >= 2
        ? geometry
        : [
            [corridor.origin_lat, corridor.origin_lon],
            [corridor.dest_lat, corridor.dest_lon],
          ];
    return { pts, ...buildPolylineMetrics(pts) };
  }, [geometry, corridor]);

  const totalRouteKm = Math.max(corridor.distance_km || polyInfo.totalKm, 1);
  const progressRatio = Math.min(1, Math.max(0, distanceKm / totalRouteKm));
  const vehiclePos = useMemo(() => {
    if ((simStatus === "CHARGING" || simStatus === "DIVERTING") && chargingTarget) {
      return [chargingTarget.lat, chargingTarget.lon] as [number, number];
    }
    return interpolateAlongPolyline(polyInfo.pts, polyInfo.cum, progressRatio * polyInfo.totalKm);
  }, [simStatus, chargingTarget, polyInfo, progressRatio]);

  // Real efficiency factor ~6.2 km per kWh
  const kmPerKwh = 6.2;
  const remainingKm = Math.max(0, Number((totalRouteKm - distanceKm).toFixed(1)));
  const etaMinutes = simStatus === "ARRIVED" ? 0 : Math.round((remainingKm / Math.max(20, cruiseKph)) * 60);
  const estRangeKm = Math.round((soc / 100) * batteryKwh * kmPerKwh);

  // Leaflet map management
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.LayerGroup | null>(null);
  const vehicleMarkerRef = useRef<L.Marker | null>(null);
  const lastBoundsKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, { zoomControl: true, attributionControl: false, preferCanvas: true }).setView(
      [corridor.origin_lat, corridor.origin_lon],
      7
    );
    attachChargeProofTiles(map);

    baseLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    const t = setTimeout(() => map.invalidateSize(), 150);

    return () => {
      clearTimeout(t);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      vehicleMarkerRef.current = null;
      lastBoundsKeyRef.current = null;
    };
  }, [corridor.origin_lat, corridor.origin_lon]);

  const handleStartChargingAt = useCallback(
    (ch: DiscoverableCharger) => {
      setProximityPrompt(null);
      alertedStationsRef.current.add(ch.station_id);
      setChargingTarget(ch);
      setDistanceKm(Math.min(totalRouteKm, Math.max(0, ch.km_along_route)));
      setKwhChargedSession(0);
      setSessionFareInr(0);
      setSimStatus("CHARGING");
    },
    [totalRouteKm]
  );

  // Draw route & discoverable chargers cleanly (without forcing chargers into route!)
  useEffect(() => {
    const map = mapRef.current;
    const group = baseLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    L.polyline(polyInfo.pts, { color: "#0f172a", weight: 9, opacity: 0.9 }).addTo(group);
    L.polyline(polyInfo.pts, { color: "#38bdf8", weight: 4.5, opacity: 0.95 }).addTo(group);

    const endIcon = (lbl: string, bg: string) =>
      L.divIcon({
        className: "",
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:${bg};color:#fff;font-weight:800;font-size:11px;display:flex;align-items:center;justify-content:center;border:2px solid #090e1a;box-shadow:0 2px 6px rgba(15,23,42,0.5);">${lbl}</div>`,
      });
    L.marker([corridor.origin_lat, corridor.origin_lon], { icon: endIcon("A", "#0284c7") }).addTo(group);
    L.marker([corridor.dest_lat, corridor.dest_lon], { icon: endIcon("B", "#059669") }).addTo(group);

    chargers.forEach((ch, idx) => {
      const col = STATE_HEX[ch.truth_state];
      const isTarget = chargingTarget?.station_id === ch.station_id;
      const dotSize = isTarget ? 18 : 13;
      const spotName = ch.station_name.split(" ").slice(0, 2).join(" ");
      const alignRight = idx % 2 === 0;
      const icon = L.divIcon({
        className: "",
        iconSize: [dotSize, dotSize],
        iconAnchor: [dotSize / 2, dotSize / 2],
        html: `<div style="position:relative;width:${dotSize}px;height:${dotSize}px;cursor:pointer;">
          <div style="width:${dotSize}px;height:${dotSize}px;border-radius:9999px;background:#ffffff;border:3px solid ${col};box-shadow:0 1px 5px rgba(15,23,42,0.5);"></div>
          <div style="position:absolute;top:50%;${alignRight ? `left:${dotSize + 5}px;` : `right:${dotSize + 5}px;`}transform:translateY(-50%);background:rgba(15,23,42,0.62);color:rgba(226,232,240,0.82);padding:2px 6px;border-radius:5px;font-size:10px;font-weight:500;white-space:nowrap;border:1px solid rgba(148,163,184,0.28);">
            Stop - ${spotName}
          </div>
        </div>`,
      });
      const marker = L.marker([ch.lat, ch.lon], { icon }).addTo(group);
      marker.on("click", () => handleStartChargingAt(ch));
    });

    const bKey = `${corridor.corridor_id}:${corridor.origin_lat.toFixed(3)}:${corridor.dest_lat.toFixed(3)}`;
    if (lastBoundsKeyRef.current !== bKey && polyInfo.pts.length >= 2) {
      map.invalidateSize();
      map.fitBounds(L.latLngBounds(polyInfo.pts), { padding: [50, 50], maxZoom: 12 });
      lastBoundsKeyRef.current = bKey;
    }
  }, [corridor, polyInfo, chargers, chargingTarget, handleStartChargingAt]);

  // Smoothly update simulated vehicle marker on map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const icon = L.divIcon({
      className: "",
      iconSize: [0, 0],
      html: `<div style="transform:translate(-50%,-50%);background:${
        simStatus === "CHARGING" ? "#0369a1" : "#065f46"
      };color:#fff;border:2px solid #fff;padding:3px 9px;border-radius:9999px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 0 14px rgba(56,189,248,0.8);">
        🚗 ${simStatus === "CHARGING" ? `⚡ ${soc.toFixed(1)}%` : `${soc.toFixed(0)}% • ${simStatus === "DRIVING" ? `${cruiseKph} km/h` : simStatus}`}
      </div>`,
    });

    if (!vehicleMarkerRef.current) {
      vehicleMarkerRef.current = L.marker(vehiclePos, { icon, zIndexOffset: 900 }).addTo(map);
    } else {
      vehicleMarkerRef.current.setLatLng(vehiclePos);
      vehicleMarkerRef.current.setIcon(icon);
    }
  }, [vehiclePos, simStatus, soc, cruiseKph]);

  // Simulation physics loop (battery drain along road + active charging climb)
  useEffect(() => {
    if (simStatus !== "DRIVING" && simStatus !== "CHARGING") return;

    const interval = setInterval(() => {
      const dtSec = 0.25;
      if (simStatus === "DRIVING") {
        // Real simulated km increment scaled by speed multiplier (with readable demo pacing)
        const kmStep = (cruiseKph / 3600) * dtSec * simMultiplier * 60; // 1x = 1 sim min/sec for smooth demo visibility
        setDistanceKm((prevKm) => {
          const nextKm = Math.min(totalRouteKm, prevKm + kmStep);
          const actualDelta = nextKm - prevKm;
          const kwhUsed = actualDelta / kmPerKwh;
          const pctDrop = (kwhUsed / Math.max(10, batteryKwh)) * 100;

          setSoc((prevSoc) => {
            const nextSoc = Math.max(2.0, prevSoc - pctDrop);
            // Event-driven deduplicated proximity check ONLY inside <= 5 km of an upcoming verified charger
            const nearby = chargers.find(
              (c) =>
                !alertedStationsRef.current.has(c.station_id) &&
                c.verified_available &&
                Math.abs(c.km_along_route - nextKm) <= 5.0 &&
                c.km_along_route >= nextKm - 0.5 &&
                nextSoc < 75
            );
            if (nearby) {
              alertedStationsRef.current.add(nearby.station_id);
              setProximityPrompt({
                charger: nearby,
                distKm: Math.max(0.4, Number(Math.abs(nearby.km_along_route - nextKm).toFixed(1))),
              });
            }
            return nextSoc;
          });

          if (nextKm >= totalRouteKm) {
            setSimStatus("ARRIVED");
          }
          return nextKm;
        });
      } else if (simStatus === "CHARGING" && chargingTarget) {
        const powerKw = Math.min(vehicleMaxKw, Math.max(10, chargingTarget.effective_kw));
        const kwhAdded = (powerKw / 3600) * dtSec * simMultiplier * 60;
        const pctAdded = (kwhAdded / Math.max(10, batteryKwh)) * 100;
        setKwhChargedSession((prev) => prev + kwhAdded);
        setSessionFareInr((prev) => prev + kwhAdded * chargingTarget.tariff_inr_per_kwh * 1.18);
        setSoc((prevSoc) => {
          const nextSoc = Math.min(chargeGoalSoc, prevSoc + pctAdded);
          if (nextSoc >= chargeGoalSoc) {
            setChargingTarget(null);
            setSimStatus("DRIVING");
          }
          return nextSoc;
        });
      }
    }, 250);

    return () => clearInterval(interval);
  }, [
    simStatus,
    cruiseKph,
    simMultiplier,
    totalRouteKm,
    batteryKwh,
    vehicleMaxKw,
    chargingTarget,
    chargeGoalSoc,
    chargers,
  ]);

  const handlePlanDemoRoute = async (payload: RouteSearchPayload) => {
    setLoadingRoute(true);
    try {
      const res = await fetch(`${API_BASE}/api/corridor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: payload.origin,
          destination: payload.destination,
          origin_lat: payload.originLat,
          origin_lon: payload.originLon,
          dest_lat: payload.destLat,
          dest_lon: payload.destLon,
          start_soc: payload.startSoc,
          battery_kwh: payload.batteryKwh,
          vehicle_max_kw: payload.vehicleMaxKw,
          selected_stop_ids: [],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const st = data.state;
        setCorridor(st.corridor);
        setGeometry(st.route_geometry ?? []);
        setChargers(st.trip_plan?.discoverable_chargers ?? []);
        setBatteryKwh(payload.batteryKwh);
        setVehicleMaxKw(payload.vehicleMaxKw ?? 60);
        setStartSoc(payload.startSoc);
        setSoc(payload.startSoc);
        setEvName(payload.evLabel ?? `${payload.batteryKwh} kWh EV`);
        setDistanceKm(0);
        setChargingTarget(null);
        setProximityPrompt(null);
        alertedStationsRef.current.clear();
        setKwhChargedSession(0);
        setSessionFareInr(0);
        setSimStatus("DRIVING");
      }
    } finally {
      setLoadingRoute(false);
    }
  };

  const handleRestart = () => {
    setDistanceKm(0);
    setSoc(startSoc);
    setChargingTarget(null);
    setProximityPrompt(null);
    alertedStationsRef.current.clear();
    setKwhChargedSession(0);
    setSessionFareInr(0);
    setSimStatus("DRIVING");
  };

  return (
    <div className="space-y-4">
      {/* Demo Setup Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/40 bg-sky-950/20 px-5 py-3">
        <div>
          <span className="rounded-md bg-sky-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-sky-300">
            Interactive Navigation Demo Mode
          </span>
          <h2 className="mt-1 text-base font-bold text-white">
            Simulated Road Journey: {corridor.origin} → {corridor.destination} ({evName})
          </h2>
          <p className="text-xs text-zinc-400">
            Watch the simulated EV travel along the calculated road route with real battery consumption, optional manual charging sessions, and zero forced stops.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setSimStatus((s) =>
                s === "DRIVING" ? "PAUSED" : s === "PAUSED" || s === "IDLE" || s === "ARRIVED" ? "DRIVING" : s
              )
            }
            className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-sky-400"
          >
            {simStatus === "DRIVING" ? "⏸ Pause" : simStatus === "PAUSED" ? "▶ Resume" : "▶ Start Demo"}
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
          >
            ↺ Restart
          </button>
          <select
            value={simMultiplier}
            onChange={(e) => setSimMultiplier(Number(e.target.value))}
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-sky-200 outline-none"
          >
            <option value={1}>1x Sim Speed</option>
            <option value={2}>2x Sim Speed</option>
            <option value={5}>5x Sim Speed</option>
            <option value={10}>10x Sim Speed</option>
            <option value={25}>25x Fast Demo</option>
          </select>
          <select
            value={cruiseKph}
            onChange={(e) => setCruiseKph(Number(e.target.value))}
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-zinc-200 outline-none"
          >
            <option value={50}>50 km/h Cruise</option>
            <option value={70}>70 km/h Cruise</option>
            <option value={85}>85 km/h Highway</option>
            <option value={100}>100 km/h Express</option>
          </select>
        </div>
      </div>

      {/* Custom Route + EV Inputs Dedicated to Demo Mode */}
      <TripPlannerBar
        corridor={corridor}
        loading={loadingRoute}
        showPresets={false}
        submitLabel="Start Demo"
        onSearchRoute={handlePlanDemoRoute}
      />

      {/* Live Dynamic Vehicle Simulation Telemetry Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 px-4 py-3">
          <p className="text-[11px] text-zinc-400">Simulated Battery</p>
          <p className={`mt-1 font-mono text-2xl font-extrabold ${soc < 20 ? "text-rose-400" : "text-emerald-300"}`}>
            {soc.toFixed(1)}%
          </p>
          <p className="text-[10px] text-zinc-400">~{estRangeKm} km range left</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 px-4 py-3">
          <p className="text-[11px] text-zinc-400">Distance Travelled</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-white">
            {distanceKm.toFixed(1)} <span className="text-xs font-normal text-zinc-400">km</span>
          </p>
          <p className="text-[10px] text-zinc-400">{Math.round(progressRatio * 100)}% complete</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 px-4 py-3">
          <p className="text-[11px] text-zinc-400">Distance Remaining</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-sky-300">
            {remainingKm} <span className="text-xs font-normal text-zinc-400">km</span>
          </p>
          <p className="text-[10px] text-zinc-400">of {totalRouteKm.toFixed(1)} km route</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 px-4 py-3">
          <p className="text-[11px] text-zinc-400">Live Speed</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-white">
            {simStatus === "DRIVING" ? cruiseKph : 0} <span className="text-xs font-normal text-zinc-400">km/h</span>
          </p>
          <p className="text-[10px] text-zinc-400">{simStatus}</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 px-4 py-3">
          <p className="text-[11px] text-zinc-400">Remaining ETA</p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-white">{etaMinutes} min</p>
          <p className="text-[10px] text-zinc-400">to {corridor.destination}</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 px-4 py-3">
          <p className="text-[11px] text-zinc-400">Vehicle Position</p>
          <p className="mt-1 font-mono text-xs font-bold text-zinc-200">
            {vehiclePos[0].toFixed(4)}, {vehiclePos[1].toFixed(4)}
          </p>
          <p className="text-[10px] text-zinc-400">{evName}</p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-950/90 px-4 py-2.5">
        <div className="mb-1 flex justify-between text-[11px] text-zinc-400">
          <span>Route Progress ({corridor.origin})</span>
          <span className="font-mono font-bold text-sky-300">{Math.round(progressRatio * 100)}%</span>
          <span>{corridor.destination}</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-200"
            style={{ width: `${Math.round(progressRatio * 100)}%` }}
          />
        </div>
      </div>

      {/* Single-Fire Event-Driven Demo Proximity Alert */}
      {proximityPrompt && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/50 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-100">
          <div>
            <strong>Nearby Verified Charger ({proximityPrompt.distKm} km ahead):</strong>{" "}
            {proximityPrompt.charger.station_name} ({proximityPrompt.charger.effective_kw} kW • ₹
            {proximityPrompt.charger.tariff_inr_per_kwh}/kWh)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleStartChargingAt(proximityPrompt.charger)}
              className="rounded-lg bg-emerald-500 px-3 py-1 font-bold text-zinc-950 hover:bg-emerald-400"
            >
              ⚡ Stop &amp; Simulate Charge Here
            </button>
            <button
              type="button"
              onClick={() => setProximityPrompt(null)}
              className="rounded-lg border border-zinc-700 px-2.5 py-1 text-zinc-300 hover:bg-zinc-800"
            >
              Continue Direct
            </button>
          </div>
        </div>
      )}

      {/* Active Charging Session Panel */}
      {simStatus === "CHARGING" && chargingTarget && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-400/60 bg-sky-950/35 p-4 text-xs">
          <div>
            <p className="text-sm font-bold text-sky-200">
              ⚡ Charging Session Active at {chargingTarget.station_name}
            </p>
            <p className="mt-0.5 text-zinc-300">
              Delivering <strong className="text-white">{Math.min(vehicleMaxKw, chargingTarget.effective_kw)} kW</strong>{" "}
              • Added <strong className="text-emerald-300">+{kwhChargedSession.toFixed(1)} kWh</strong> • Cost{" "}
              <strong className="text-emerald-300">₹{Math.round(sessionFareInr)}</strong> • Auto-resuming at {chargeGoalSoc}%
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-zinc-300">
              Target %:
              <input
                type="number"
                min={30}
                max={100}
                value={chargeGoalSoc}
                onChange={(e) => setChargeGoalSoc(Number(e.target.value))}
                className="w-14 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 font-mono text-white"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setChargingTarget(null);
                setSimStatus("DRIVING");
              }}
              className="rounded-xl bg-emerald-500 px-3.5 py-2 font-bold text-zinc-950 hover:bg-emerald-400"
            >
              Resume Journey Now →
            </button>
          </div>
        </div>
      )}

      {/* Map + Manual Charger Selection List */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-3 shadow-xl">
          <div ref={mapContainerRef} className="h-[420px] w-full overflow-hidden rounded-xl border border-zinc-800" />
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 shadow-xl">
          <h3 className="text-sm font-bold text-white">Route Chargers (Click to Simulate Stop)</h3>
          <p className="mb-3 text-xs text-zinc-400">
            Chargers along route are optional — pick any station to simulate diverting and charging.
          </p>
          <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
            {chargers.map((ch) => (
              <div
                key={ch.station_id}
                className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-100">{ch.station_name}</span>
                  <span className="font-mono text-emerald-300">{ch.effective_kw} kW</span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Km {ch.km_along_route} • Detour +{ch.detour_km} km •{" "}
                  {ch.verified_available ? "✓ Verified" : ch.truth_state}
                </p>
                <button
                  type="button"
                  onClick={() => handleStartChargingAt(ch)}
                  className="mt-2 w-full rounded-lg border border-sky-400/50 bg-sky-500/15 py-1.5 font-semibold text-sky-200 hover:bg-sky-500/25"
                >
                  ⚡ Divert &amp; Simulate Charge Here
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
```

#### File: `start_dev.ps1` (9 lines)

```powershell
# One-command launcher for ChargeProof Backend (8008) + Frontend (3000)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting ChargeProof FastAPI Live Bridge on http://127.0.0.1:8008 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root'; .\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --port 8008"

Write-Host "Starting ChargeProof Mission Control UI on http://127.0.0.1:3000 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\frontend'; npm run dev"
```
