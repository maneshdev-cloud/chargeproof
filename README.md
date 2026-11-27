# ChargeProof — Vehicle-Verified EV Charging Feasibility Engine

> **"Chargers lie. Your fleet's vehicles know the truth. Stream it."**  
> **Configure 2026 (Condense × Bosch Mobility Platforms & Solutions)** • Track: *EV Battery & Charging Intelligence / Connected Mobility*

---

## 1. Problem, Target Users & Core Insight

- **Target Users:** (1) EV fleet dispatchers & drivers navigating low-SoC recharge stops, (2) Charge Point Operators (CPOs) diagnosing silent hardware/power degradation.
- **Visible Problem:** Charging apps and CPO dashboards mark connectors `AVAILABLE` based on charger OCPP self-reports. En-route EVs regularly arrive at "available" stalls only to encounter silent/stale units, failed charging handshakes (0 kW delivery), or severe thermal power derating.
- **Hidden Root Cause & Solution:** Charger self-reports systematically overestimate readiness, while **vehicle-side BMS session evidence** (requested vs. received kW, zero-power aborts, derated curves) disappears after each session. **ChargeProof** streams both OCPP and vehicle BMS telemetry through **Condense** in real time to reconstruct a **6-State Connector Truth Model**, compute **arrival-time energy feasibility** ($E_{\text{required}}$ vs. $E_{\text{deliverable}}$), and dynamically reroute en-route EVs *before* they strand.

---

## 2. System Architecture Diagram

```mermaid
flowchart LR
    SIM["Synthetic OCPP + BMS + EV Telemetry\n(simulator/sim.py • Sandbox Only)"]
    IN["Condense HTTP Input\n(Connector #1)"]
    RAW[("Kafka Topic\n<team-prefix>.telemetry-raw")]
    UTIL["Condense Data Utility\n(Schema + Shift-Left Filter)"]
    GEO["Condense Geofence\n(Hub Entry / Exit)"]
    CLEAN[("Kafka Topic\n<team-prefix>.telemetry-clean")]
    CTF["Condense Custom Python Transform\n(chargeproof_engine: Dedup, OOO Guard,\n6-State Truth, Feasibility & Rerouting)"]
    OUTT[("Kafka Topic\n<team-prefix>.decisions-live")]
    HOOK["Condense HTTP Output\n(Connector #2)"]
    API["FastAPI Bridge + SQLite Audit\n(backend/main.py)"]
    UI["Next.js Mission Control UI\n(Live Map, Split Hero, Trust Ledger, Benchmark)"]

    SIM -->|HTTPS POST JSON| IN --> RAW --> UTIL --> CLEAN --> CTF --> OUTT --> HOOK -->|POST Webhook| API -->|WebSocket /ws/live| UI
    RAW --> GEO --> CLEAN
```

### 6-State Connector Truth Model
| Truth State | Trigger Evidence | Routing Policy |
|---|---|---|
| `VERIFIED_AVAILABLE` | Fresh heartbeat ($\le 180\text{s}$), score $\ge 60$, recent BMS confirms healthy kW | Priority dispatch |
| `UNVERIFIED` | Reports `AVAILABLE`, but heartbeat is stale or lacks fresh BMS corroboration | Hold / avoid for low-SoC EVs |
| `AT_RISK` | Reports `AVAILABLE`, yet recent 0-kW BMS abort or $\ge 2$ failed starts | Immediate diversion + CPO alert |
| `POWER_LIMITED` | BMS observes $<55\%$ of rated kW | Allow top-ups only; divert tight deadlines |
| `OCCUPIED` | Active verified meter session | Score against `expected_release_min` |
| `UNAVAILABLE` | Confirmed `FAULTED` / `UNAVAILABLE` | Excluded from routing |

---

## 3. Repository Layout & Tech Stack

- **Condense Streaming Core (`chargeproof_engine/`):** Pure Python 3.12 stdlib (`schemas.py`, `engine.py`, `condense_transform.py`, `evaluation.py`)
- **Synthetic Data Generator (`simulator/`):** Bengaluru 8-station (24-connector) + 8-EV corridor simulator (`topology.py`, `sim.py`)
- **Live Bridge & Persistence (`backend/`):** FastAPI, Uvicorn, WebSockets, SQLite (`main.py`)
- **Mission Control Dashboard (`frontend/`):** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS
- **Tests (`tests/`):** Pytest unit, scenario choreography, Condense contract, and API tests (`test_engine.py`, `test_api.py`)

---

## 4. Configuration Variables (Secret-Free Reference)

Do **not** commit credentials, API keys, or tokens to Git. Set these in your environment or Condense IDE runtime settings:

| Variable | Where Used | Purpose | Example Placeholder |
|---|---|---|---|
| `LOG_LEVEL` | Condense Transform | Python logger verbosity | `INFO` |
| `CHARGEPROOF_WEBHOOK_URL` | Condense Transform (optional) | Public `/api/condense/webhook` URL if pushing directly | `https://<tunnel-host>/api/condense/webhook` |
| `CHARGEPROOF_WEBHOOK_TOKEN` | Condense Transform (optional) | Bearer token for webhook auth | `<SET_IN_RUNTIME_ENV>` |
| `NEXT_PUBLIC_API_BASE` | Frontend (`frontend/.env.local`) | FastAPI backend base URL | `http://127.0.0.1:8008` |

---

## 5. Setup & Reproducing the Demo

### A. Run Locally (Instant Sandbox Verification)
1. **Backend & Tests (Python 3.12+):**
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\pip.exe install -r backend\requirements.txt
   .\.venv\Scripts\python.exe -m pytest -v
   .\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --port 8008
   ```
2. **Frontend (Node 20+):**
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
3. Open `http://localhost:3000` and click scenarios `1` through `6` in the **Live Demo Choreography** dock, or switch to the **Simulated 200-Trip Evaluation** tab and click **Re-Run 200-Trip Benchmark**.

### B. Run with Live Condense Workspace
Follow [docs/CONDENSE_SETUP.md](docs/CONDENSE_SETUP.md) to configure your team-prefixed Kafka topics (`<team-prefix>.*`), deploy `chargeproof_engine/` as a Custom Python Transform (using $\le 3$ connectors total), and stream live events via:
```powershell
.\.venv\Scripts\python.exe -m simulator.sim --mode condense --url "<CONDENSE_HTTP_INPUT_URL>" --token "<BEARER_TOKEN>" --scenario ev017_hero
```

---

## 6. Challenges, Honest Limitations & Next Steps

- **Simulated Data Scope:** All telemetry, OCPP heartbeats/sessions, BMS power curves, and 200-trip evaluation metrics are **simulated** using synthetic fault injection in a sandbox environment (per Configure 2026 rules) and do not represent live field validation on physical chargers.
- **Simplified Charging Physics:** Energy feasibility currently models constant usable kW rather than nonlinear SoC charging-curve tapering above 80% SoC, battery thermal preconditioning, or multi-stall cabinet power sharing.
- **Road Distance Approximation:** Travel ETAs use haversine distance with a `1.32×` urban road factor rather than a live turn-by-turn routing engine.
- **Next Steps:** Integrate live OCPP 2.0.1 `TransactionEvent` feeds from partner CPOs, add nonlinear SoC charging-curve models per vehicle make, and publish Condense feedback events back to CPO ticket systems.

---

## 7. Declarations & Open-Source License (Configure 2026 Section 10 & 17)

- **License:** Released under the [MIT License](LICENSE).
- **Simulated Data:** Generated exclusively by `simulator/sim.py` and `chargeproof_engine/evaluation.py`; no real personal location data or live vehicle/charger infrastructure is used.
- **Third-Party Libraries:** FastAPI, Uvicorn, Pydantic, HTTPX, Pytest (Python); Next.js, React, Tailwind CSS (Frontend) under their respective permissive open-source licenses.
- **AI Assistance Disclosure:** Built with assistance from AI coding agents (Antigravity / Gemini) for architecture planning, Python/TypeScript code scaffolding, test generation, and documentation review, with all logic inspected, modified, and verified by the participant.
