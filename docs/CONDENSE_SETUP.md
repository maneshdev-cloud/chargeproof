# ChargeProof × Condense Workspace Deployment Guide (Official Rules v1.1 Aligned)

Use this checklist as soon as your **Configure 2026 Condense Workspace** opens.

> **Critical Rulebook v1.1 Guardrails**
> - **Connector Cap (Section 7 & 16):** Deploy **at most 10 connectors** in your workspace (exceeding 10 risks disqualification). ChargeProof uses only **3 connectors** (leaving 7 spare).
> - **Team Prefix ACL (Section 7):** Every topic and consumer group **must** start with your assigned team prefix (e.g. `<team-prefix>.telemetry-raw`). Never create unprefixed topics.
> - **3-Hour Draft Auto-Delete (Section 7):** Applications left in draft with no activity for >3 hours are deleted automatically — commit code to Git and publish/deploy as you go.
> - **48-Hour Build Window (Section 17):** Frontend code written earlier is allowed if disclosed, while backend & pipeline work for final judging must be built/deployed during **Sat 28 Nov 12:00 AM IST – Sun 29 Nov 11:59 PM IST**, with AI tool usage disclosed in the submission.

---

## Step 1: Create Team-Prefixed Kafka Topics in Condense UI
Go to **Kafka Management → Kafka Topics** and create (replace `<team-prefix>` with your assigned Discord/email team prefix):
1. `<team-prefix>.telemetry-raw` (3 partitions, keyed by `connector_id` or `vehicle_id`)
2. `<team-prefix>.telemetry-clean` (output of Data Utility / Shift-Left stage)
3. `<team-prefix>.decisions-live` (output of ChargeProof Custom Python Transform)
4. `<team-prefix>.alerts-ops` (optional split output for high-severity alerts)

---

## Step 2: Configure Input Connector (`1` Connector Used)
1. Add an **HTTP (Input, Stream)** connector in your workspace (`Webhook Mode`, JSON payload, Bearer/API Key auth).
2. Target Kafka Topic: `<team-prefix>.telemetry-raw`.
3. Copy the generated webhook URL and token (keep secrets in `.env` locally; **never commit secrets to Git**).

Stream simulated events straight into Condense:
```powershell
.\.venv\Scripts\python.exe -m simulator.sim --mode condense --url "<CONDENSE_HTTP_INPUT_URL>" --token "<BEARER_TOKEN>"
```
Trigger the hero EV-017 demo straight through Condense:
```powershell
.\.venv\Scripts\python.exe -m simulator.sim --mode condense --url "<CONDENSE_HTTP_INPUT_URL>" --token "<BEARER_TOKEN>" --scenario ev017_hero
```

*(Optionally run Condense's built-in **Data Simulator** as connector #2 on a separate test topic during your environment check, then clean up unused test connectors so your workspace stays well under 10 connectors.)*

---

## Step 3: Wire Prebuilt Condense Transforms (Maximizing the 30% Condense Score)
1. **Data Utility (`<team-prefix>.telemetry-raw` → `<team-prefix>.telemetry-clean`)**
   - Drop malformed records missing `event_id` or `event_type`.
   - Attach/standardize `ingest_ts` metadata.
2. **Geofence Transform (Hub Arrival Boundary)**
   - Configure the 8 Bengaluru charging hub coordinates from `simulator/topology.py` (240–300m radius) so Condense natively emits hub-entry/exit events alongside our feasibility stream.

---

## Step 4: Deploy `chargeproof_engine` as a Condense Custom Python Transform
1. Open **Custom Transformation Framework / Browser IDE** (or link your GitHub repository).
2. Add the `chargeproof_engine/` package (`__init__.py`, `schemas.py`, `engine.py`, `condense_transform.py`).
3. Check the entry point against your workspace's Python template:
   - `chargeproof_engine.condense_transform` exposes `init()`, `transform(record)`, and `cleanup()`.
   - If the starter kit uses a Kafka consumer/producer loop instead, instantiate `ChargeProofEngine()` and call `engine.process_event(payload)` inside your message loop.
4. Set Environment Variables in Condense IDE (do **not** commit real values):
   - `LOG_LEVEL=INFO`
   - Optional: `CHARGEPROOF_WEBHOOK_URL=https://<your-public-tunnel>/api/condense/webhook`
   - Optional: `CHARGEPROOF_WEBHOOK_TOKEN=<your-shared-secret>`
5. **Build** → **Publish** → Wire Input `<team-prefix>.telemetry-clean` → Output `<team-prefix>.decisions-live`.

---

## Step 5: Wire Condense Output (`2` Connectors Total)
1. Expose your local FastAPI bridge (`uvicorn backend.main:app --port 8008`) via a tunnel (e.g. `cloudflared tunnel --url http://localhost:8008` or `ngrok http 8008`) or host it on a public URL.
2. Add an **HTTP (Output, Stream)** connector in Condense:
   - Source Topic: `<team-prefix>.decisions-live`
   - Method: `POST`
   - Endpoint: `https://<your-public-host>/api/condense/webhook`
3. Toggle **`Condense Webhook`** in the ChargeProof Mission Control header to prove live Condense end-to-end streaming.

---

## Step 6: 4.5-Minute Winning Demo Video Script (Section 10 & 12 Checklist)
Per Section 10, your video (max 5 min) **must** show: mobility scenario + input events + Condense pipeline running + transformed output + UI + explicit note of what is simulated:

1. **0:00–0:30 (Problem & Target User):** *"EV drivers and fleet dispatchers still trust charger apps that report `AVAILABLE`—causing stranded arrivals when units have stale telemetry, zero-kW handshakes, or thermal power derating. Status comes from the charger; truth comes from the vehicle."*
2. **0:30–1:30 (Condense Pipeline Live — 30% Judging Criterion):** Show your Condense workspace (`HTTP Input` → `Data Utility` → `Geofence` → `ChargeProof Python Custom Transform` → `HTTP Output`) and `<team-prefix>.*` Kafka topics flowing live. Mention you stay at ≤3 connectors under the 10-connector cap.
3. **1:30–2:50 (Live EV-017 Scenario & Mid-Trip Reroute):**
   - Trigger **`1. EV-017 Ghost Charger Hero`**: Legacy App sends `EV-017` (19% SoC) to `ST-01-C1` (`AVAILABLE`), while ChargeProof detects the 6-min stale heartbeat + 0-kW BMS abort (`AT_RISK`) and reroutes to `ST-02-C1`.
   - Trigger **`2. Mid-Trip Fault @ Station B`**: watch `EV-017` reroute mid-journey to `ST-03` in real time.
4. **2:50–3:40 (Power Derating + Shift-Left Chaos):**
   - Trigger **`3. Power Derate (60→11 kW)`** and **`6. Shift-Left Chaos (Dups & OOO)`**, proving deduplication and out-of-order protection.
5. **3:40–4:30 (Simulated Benchmark & Honest Limitations):**
   - Show the **Simulated 200-Trip Evaluation** panel, explicitly stating all vehicle/OCPP telemetry is **simulated in a sandbox** (no live chargers/vehicles touched), plus limitations & next steps.
