# C9 GhostScout AI

**Jarvis-style VALORANT & VCT Game Changers tactical scouting command center + multimodal AI assistant**, built for the **Cloud9 x JetBrains Sky's The Limit Hackathon**.

- **Live Demo:** https://c9-ghostscout-ai.vercel.app
- **Category:** Category 1 (VALORANT / Game Changers)
- **License:** MIT License (`LICENSE`)

## Why Coaches & IGLs Use GhostScout

Teams have **30 seconds during a tactical timeout** to diagnose opponent utility stacks, deny Operator sightlines, adjust crossfires, and call a round. GhostScout compresses scouting telemetry, interactive simulation, and voice-ready callouts into one zero-login War Room.

## Key Features

- **Interactive 2D Map & Before/After Counter Simulator** (`src/components/TacticalMapBoard.tsx`, `src/engine/counterSimulator.ts`)
  - Illuminated threat zones, utility collision stack rings (`STACK %`), and Operator sightline denial beams.
  - Multi-round timeline scrubber (`Setup → Mid-Round → Site Exec → Post-Plant`) with playback speed control and tactical arrow drawing.
  - Live drag-and-drop C9 token repositioning (`Move C9`) and buy-tier what-if testing (`Full Buy`, `Force Buy`, `Eco`) with real-time baseline vs. counter win-probability delta.
- **GhostScout Omni AI & 4-Card Tactical Briefings** (`src/components/TacticalChatPanel.tsx`, `server.ts`)
  - Structured **4-card counter briefings** (`Threat Pattern`, `Counter Setup`, `Economy & Risk Call`, `30-Sec Team Callout` with TTS Speak, Copy, and 1-click **Apply Counter & Start 30s Clock**).
  - Multimodal **Omni AI** supporting SSE streaming (`gemini-3.1-flash-lite` Fast & `gemini-4-hydrogen` Deep Think), image & code/JSON/CSV uploads, optional Web Search grounding, automatic URL Reader (`urlContext`), and specialist lenses (`All-Purpose`, `Code & Debug`, `Study & Math`, `Docs & Writing`, `Esports C9`).
  - Automatic model failover plus a zero-key **Instant Engine** (`src/engine/tacticalAi.ts`) with tactical counters, BO3 veto tables, quadratic/compound-interest/BODMAS math solvers, and customizable **Train AI** few-shot rules (`src/components/TrainAiModal.tsx`).
- **Opponent Weakness Cards, BO3 Map Veto & Dossier Export** (`src/components/PlaybookPanel.tsx`)
  - Per-player aggression indices, first-blood risk, opening angles, and punish rules synced to the map.
  - Dynamic **Series Map Veto Predictor**, round economy differential bars, and HTML Coach Dossier / JSON exports.
- **JetBrains PyCharm + GRID Telemetry Pipeline** (`scouting/ghostscout_parser.py`, `src/components/ImportMatchModal.tsx`)
  - Visual **Quick Match Builder** or raw **GRID Series State / Scrim JSON** import (`/api/parse-match`).
  - Downloadable PyCharm `.run.xml` configuration and live backend Python 3 collision parser execution (`/api/run-python-parser`, with Node serverless fallback on Vercel).

## Architecture Flow

```text
GRID Series State / Scrim JSON ──► scouting/ghostscout_parser.py (PyCharm / /api/run-python-parser)
                                              │
                                              ▼
                                 Express Backend (server.ts / api/index.ts)
                                   ├─ /api/parse-match   ──► War Room Scenarios
                                   ├─ /api/scout         ──► 4-Card Tactical Briefing JSON
                                   └─ /api/ai/solve-stream ─► SSE Multimodal Omni AI + Failover
                                              │
                                              ▼
                           React + Vite Tactical War Room (src/components/*)
```

## Local Development

```bash
npm install
cp .env.example .env   # Add GEMINI_API_KEY for live Gemini synthesis (optional; Instant Engine works zero-key)
npm run dev
```

Open `http://localhost:3000`.

### Run the PyCharm / Python 3 Parser Directly

```bash
python3 scouting/ghostscout_parser.py match_events.json
```

### Build & Type Check

```bash
npm run lint
npm run build
```

## Deployment (Vercel)

Configured via `vercel.json` and `api/index.ts`. Set `GEMINI_API_KEY` in Vercel Project Settings → Environment Variables (`Production`).

## License

MIT License — see [LICENSE](./LICENSE).
