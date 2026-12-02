# C9 GhostScout AI

Dark-mode VALORANT & VCT Game Changers tactical scouting command center built for the **Cloud9 x JetBrains Sky's The Limit Hackathon**.

## Core Capabilities

- **Interactive 2D Counter Simulator (`TacticalMapBoard.tsx`, `counterSimulator.ts`)**: Clickable glowing threat zones, multi-round trajectory scrubbing (`Setup -> Mid-Round -> Site Exec -> Post-Plant`), live C9 token dragging (`Move C9`) with real-time crossfire & win-probability recalculation, coach drawing arrows, Operator sightline beam denial, and utility collision stack rings.
- **Jarvis Tactical Briefings & Omni Problem Solver (`TacticalChatPanel.tsx`, `server.ts`)**: Outputs structured 4-card counter-strategies (`Threat Pattern`, `Counter Setup`, `Economy & Risk Call`, `30-Sec Team Callout` with browser TTS readout & SpeechRecognition voice mic), plus a grounded Omni Solver and an editable **Train AI Studio** (`TrainAiModal.tsx`).
- **Opponent Weakness Cards & Dynamic Map Veto (`PlaybookPanel.tsx`)**: Exposes opponent opening angles, aggression indices, and punish rules synced directly to the tactical map, per-series Map Veto Predictor, and HTML Coach Dossier export.
- **JetBrains PyCharm + GRID Telemetry Pipeline (`scouting/ghostscout_parser.py`, `ImportMatchModal.tsx`)**: Create custom match prep visually via Quick Match Builder, ingest GRID Series State / Scrim JSON into `/api/parse-match` (persisted via `/api/workspace`), export `.run.xml` PyCharm configs, and execute the live Python 3 collision parser via `/api/run-python-parser`.

## Local Development

```bash
npm install
npm run dev
```

Runs the Express + Vite server on `http://localhost:3000`. Set `GEMINI_API_KEY` in environment secrets to enable live Gemini tactical synthesis alongside the zero-key Instant Engine.
