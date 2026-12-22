import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Play,
  Upload,
  Sun,
  Moon,
  Download,
  Crosshair,
  Zap,
} from 'lucide-react';
import { MatchScenario } from '../types/scouting';
import { simulateRoundOutcome } from '../engine/counterSimulator';
import { ValorantMapSvg } from './ValorantMapSvg';

interface HeroLandingProps {
  scenarios: MatchScenario[];
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenImport: () => void;
  onLaunchWarRoom: (scenarioId?: string) => void;
  onRunOneClickDemo: (scenarioId?: string) => void;
}

export const HeroLanding: React.FC<HeroLandingProps> = ({
  scenarios,
  theme,
  onToggleTheme,
  onOpenImport,
  onLaunchWarRoom,
  onRunOneClickDemo,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [previewSimMode, setPreviewSimMode] = useState<'default' | 'counter'>('counter');
  const [litZoneId, setLitZoneId] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const activeScenario = scenarios[selectedIdx] || scenarios[0];
  const activeRound = activeScenario.rounds[0];

  const previewSim = useMemo(
    () =>
      simulateRoundOutcome({
        round: activeRound,
        simMode: previewSimMode,
        c9PosOverrides: {},
        c9BuyOverride: null,
      }),
    [activeRound, previewSimMode]
  );

  const activeLitZone =
    activeScenario.heatmapZones.find((hz) => hz.id === litZoneId) ||
    activeScenario.heatmapZones[0];

  const handleDownloadPythonParser = () => {
    const script = `"""C9 GhostScout AI — PyCharm Telemetry & Utility Collision Parser"""
import json, math, sys
from collections import Counter
from pathlib import Path

def detect_utility_overlaps(events: list, window_sec: float = 4.5, proximity_px: float = 110.0) -> list:
    overlaps = []
    for i, ev in enumerate(events):
        if ev.get("team", "opp") != "opp":
            continue
        for j, other in enumerate(events):
            if i >= j or other.get("team", "opp") != "opp":
                continue
            dist = math.hypot(other.get("x", 500) - ev.get("x", 500), other.get("y", 400) - ev.get("y", 400))
            dt = abs(float(other.get("ts", 0)) - float(ev.get("ts", 0)))
            if dist <= proximity_px and dt <= window_sec:
                overlaps.append({
                    "callout": ev.get("callout") or ev.get("zone", "Choke"),
                    "x": round((ev.get("x", 500) + other.get("x", 500)) / 2),
                    "y": round((ev.get("y", 400) + other.get("y", 400)) / 2),
                    "category": "utility",
                    "intensity": 0.9,
                    "frequencyText": f"Collision ({round(dist)}px, {dt:.1f}s window)",
                })
    return overlaps

def build_ghostscout_payload(raw_match: dict) -> dict:
    events = raw_match.get("events", [])
    zone_counts = Counter(e.get("callout") or e.get("zone", "Mid") for e in events if e.get("team", "opp") == "opp")
    top_zone, top_hits = zone_counts.most_common(1)[0] if zone_counts else ("A Main", 1)
    overlaps = detect_utility_overlaps(events)
    return {
        "map": raw_match.get("map", "ascent"),
        "opponentTeam": raw_match.get("opponentTeam", "Scrim Opponent"),
        "tacticalNote": f"Primary pressure on {top_zone} ({top_hits} events). {len(overlaps)} utility stack(s).",
        "events": overlaps or events[:6],
        "players": raw_match.get("players", []),
    }

if __name__ == "__main__":
    data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    print(json.dumps(build_ghostscout_payload(data), indent=2))
`;
    const blob = new Blob([script], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ghostscout_parser.py';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="relative overflow-hidden">
      {/* Subtle Tactical Atmospheric Horizon (Dark Mode Optic Glow) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-gradient-to-b from-[#0088EE]/10 via-transparent to-transparent dark:from-[#0099FF]/14"
      />

      <div className="relative mx-auto max-w-[1440px] px-6 pb-20">
        {/* 1. Bold Hero Screen + Interactive Illuminated Map */}
        <section id="overview" className="pt-10 pb-14 lg:pt-14">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
            {/* Left Command Column */}
            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#0088EE] dark:text-[#38BDF8]">
                      Cloud9 x JetBrains Tactical AI
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>VALORANT &amp; Game Changers Scouting</span>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D131D] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors hover:border-[#0099FF] whitespace-nowrap shrink-0"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="h-3.5 w-3.5 text-amber-300" />
                        <span>Light Mode</span>
                      </>
                    ) : (
                      <>
                        <Moon className="h-3.5 w-3.5" />
                        <span>Dark Mode</span>
                      </>
                    )}
                  </button>
                </div>

                <h1
                  className="mt-6 font-display text-4xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-[56px] lg:leading-[1.04]"
                  style={{ textWrap: 'balance' }}
                >
                  Outsmart every execute in 30 seconds.
                </h1>

                <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  Your Jarvis-grade VALORANT command center. Light up threat zones on live tactical
                  maps, fire punchy 4-card counter-strategies, expose opponent player weaknesses, and
                  launch 3 pro match demos immediately—zero login required.
                </p>

                {/* Primary + 1-Click Demo + GRID Import */}
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onLaunchWarRoom(activeScenario.id)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#0088EE] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-[#0088EE]/20 transition-all hover:bg-[#0070C9] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099FF]"
                  >
                    <span>Launch Tactical War Room</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onRunOneClickDemo(activeScenario.id)}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1522] px-4 py-3 text-sm font-semibold text-slate-900 dark:text-white transition-colors hover:border-[#0099FF] hover:text-[#0088EE] dark:hover:text-[#38BDF8] whitespace-nowrap shrink-0"
                  >
                    <Play className="h-3.5 w-3.5 text-[#0099FF]" />
                    <span>Simulate Live Match</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenImport}
                    className="inline-flex items-center gap-2 rounded-lg px-3.5 py-3 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-[#0099FF] whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-4 w-4 text-[#0099FF]" />
                    <span>Create / Import GRID</span>
                  </button>
                </div>
              </div>

              {/* Crisp Metric Proof Row */}
              <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-slate-200 dark:border-slate-800/90 pt-6">
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    VCT Series Decks
                  </dt>
                  <dd className="mt-1 font-mono text-2xl font-bold text-slate-950 dark:text-white tabular-nums">
                    {scenarios.length} Loaded
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Counter Win Lift
                  </dt>
                  <dd className="mt-1 font-mono text-2xl font-bold text-[#0088EE] dark:text-[#38BDF8] tabular-nums">
                    +{Math.max(0, previewSim.deltaPct)}% Edge
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Timeout Response
                  </dt>
                  <dd className="mt-1 font-mono text-2xl font-bold text-slate-950 dark:text-white tabular-nums">
                    4-Card Brief
                  </dd>
                </div>
              </dl>
            </div>

            {/* Right Interactive Illuminated Map Stage */}
            <div className="lg:col-span-6">
              <div className="flex h-full flex-col justify-between overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1018]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1522] px-5 py-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#0088EE] dark:text-[#38BDF8]">
                      {activeScenario.mapName}
                    </span>
                    <span aria-hidden="true" className="text-slate-500">/</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      Click any zone to light up threat sector
                    </span>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg bg-slate-200/80 dark:bg-[#070A0F] p-1">
                    <button
                      type="button"
                      onClick={() => setPreviewSimMode('default')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        previewSimMode === 'default'
                          ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      Default ({previewSim.baselineWinPct}%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewSimMode('counter')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        previewSimMode === 'counter'
                          ? 'bg-[#0088EE] text-white font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      C9 Counter ({previewSim.simulatedWinPct}%)
                    </button>
                  </div>
                </div>

                {/* Clickable Zone Light-Up Chips */}
                <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#090D14] px-4 py-2">
                  {activeScenario.heatmapZones.map((hz) => {
                    const isLit = activeLitZone?.id === hz.id;
                    return (
                      <button
                        key={hz.id}
                        type="button"
                        onClick={() => setLitZoneId(hz.id)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 ${
                          isLit
                            ? 'bg-[#0088EE] text-white shadow-sm shadow-[#0088EE]/40'
                            : 'bg-white dark:bg-[#111927] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-[#0099FF]'
                        }`}
                      >
                        <Zap className="h-3 w-3" />
                        <span>{hz.callout}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Glowing Tactical Map SVG */}
                <div className="relative flex flex-1 items-center justify-center bg-slate-100/70 dark:bg-[#070A0F] p-4">
                  <svg viewBox="0 0 1000 920" className="max-h-[340px] w-full">
                    <defs>
                      <filter id="hero-zone-glow" x="-40%" y="-40%" width="180%" height="180%">
                        <feGaussianBlur stdDeviation="12" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                    </defs>

                    <ValorantMapSvg mapId={activeScenario.mapId} />

                    {activeScenario.heatmapZones.map((hz) => {
                      const isLit = activeLitZone?.id === hz.id;
                      const strokeHex =
                        hz.category === 'duel'
                          ? '#F59E0B'
                          : hz.category === 'lurk'
                            ? '#FB7185'
                            : '#38BDF8';
                      return (
                        <g
                          key={hz.id}
                          className="cursor-pointer"
                          onClick={() => setLitZoneId(hz.id)}
                          filter={isLit ? 'url(#hero-zone-glow)' : undefined}
                        >
                          <circle
                            cx={hz.x}
                            cy={hz.y}
                            r={isLit ? hz.radius + 14 : hz.radius}
                            fill={
                              isLit
                                ? 'rgba(0, 153, 255, 0.32)'
                                : hz.category === 'duel'
                                  ? 'rgba(245,158,11,0.16)'
                                  : 'rgba(2,132,199,0.14)'
                            }
                            stroke={isLit ? '#38BDF8' : strokeHex}
                            strokeWidth={isLit ? '2.5' : '1.4'}
                          />
                          {isLit && (
                            <circle
                              cx={hz.x}
                              cy={hz.y}
                              r={hz.radius + 26}
                              fill="none"
                              stroke="#38BDF8"
                              strokeWidth="1.5"
                              strokeDasharray="6 4"
                            />
                          )}
                        </g>
                      );
                    })}

                    {previewSim.sniperModel && (
                      <line
                        x1={previewSim.sniperModel.origin.x}
                        y1={previewSim.sniperModel.origin.y}
                        x2={previewSim.sniperModel.target.x}
                        y2={previewSim.sniperModel.target.y}
                        stroke={previewSim.sniperModel.sightlineDenied ? '#38BDF8' : '#FB923C'}
                        strokeWidth="2.6"
                        strokeDasharray="7 4"
                        filter="url(#hero-zone-glow)"
                      />
                    )}

                    {previewSimMode === 'counter' &&
                      previewSim.crossfireLinks.slice(0, 3).map((xf) => (
                        <line
                          key={xf.id}
                          x1={xf.from.x}
                          y1={xf.from.y}
                          x2={xf.to.x}
                          y2={xf.to.y}
                          stroke="#38BDF8"
                          strokeWidth="1.8"
                          strokeDasharray="4 3"
                        />
                      ))}

                    {previewSim.effectivePlayers.map((p) => {
                      const pos =
                        previewSimMode === 'counter' ? p.phases.exec.pos : p.phases.midround.pos;
                      return (
                        <circle
                          key={p.id}
                          cx={pos.x}
                          cy={pos.y}
                          r="11"
                          fill={p.team === 'c9' ? '#0099FF' : '#EA580C'}
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        />
                      );
                    })}
                  </svg>
                </div>

                {/* Illuminated Zone Intelligence Footer */}
                <div className="grid grid-cols-12 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1522]">
                  <div className="col-span-5 relative h-24 overflow-hidden border-r border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                    {!heroImgFailed ? (
                      <img
                        src="/src/assets/images/hero_tactical_arena_1796101752414.jpg"
                        alt="Cloud9 VALORANT tactical stage"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Crosshair className="h-5 w-5 text-[#0099FF]" />
                      </div>
                    )}
                  </div>
                  <div className="col-span-7 flex flex-col justify-center px-5 py-3">
                    <div className="text-[11px] font-semibold text-[#0088EE] dark:text-[#38BDF8]">
                      Illuminated Sector: {activeLitZone?.callout}
                    </div>
                    <div className="mt-0.5 truncate text-xs font-medium text-slate-700 dark:text-slate-300">
                      {activeLitZone?.frequencyText}
                    </div>
                    <div className="mt-1 font-mono text-xs font-bold text-slate-950 dark:text-white tabular-nums">
                      Win Prob: {previewSim.baselineWinPct}% → {previewSim.simulatedWinPct}%
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Live Match Decks (Zero Login, Multi-Round Interactive) */}
        <section id="demos" className="border-t border-slate-200 dark:border-slate-800/80 py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                Pre-Loaded VCT Match Decks &amp; Custom Telemetry
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Launch any live Cloud9 scouting series with multi-round 2D trajectories, glowing choke zones, voice-ready Jarvis callouts, or create your own match prep.
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1522] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-[#0099FF]"
            >
              <Upload className="h-3.5 w-3.5 text-[#0099FF]" />
              <span>Create Match / Import GRID</span>
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {scenarios.map((sc, idx) => {
              const active = idx === selectedIdx;
              const starPlayer = sc.playbooks[0];
              const badgeNum = idx + 1 < 10 ? `0${idx + 1}` : `${idx + 1}`;
              return (
                <article
                  key={sc.id}
                  onMouseEnter={() => {
                    setSelectedIdx(idx);
                    setLitZoneId(null);
                  }}
                  className={`flex flex-col justify-between rounded-xl border p-5 transition-all ${
                    active
                      ? 'border-[#0088EE] bg-white dark:bg-[#0E1726]'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1018] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-[#0088EE] dark:text-[#38BDF8]">
                        Match {badgeNum} · {sc.mapName} ({sc.rounds.length} {sc.rounds.length === 1 ? 'Round' : 'Rounds'})
                      </span>
                      <span className="font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        {sc.scoreSummary}
                      </span>
                    </div>

                    <h3 className="mt-2 font-display text-lg font-bold text-slate-950 dark:text-white">
                      {sc.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {sc.tournament}
                    </p>

                    <div className="mt-4 space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs">
                      <div className="font-semibold text-amber-600 dark:text-amber-300">
                        Weakness Target: {starPlayer?.ign} ({starPlayer?.agent} · {starPlayer?.firstBloodRate} FB)
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        {starPlayer?.counterPlayRule}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRunOneClickDemo(sc.id)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0088EE] px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0070C9] whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Simulate Match</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onLaunchWarRoom(sc.id)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0099FF] whitespace-nowrap"
                    >
                      Open War Room
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 3. Jarvis Modules & JetBrains Workflow */}
        <section id="capabilities" className="border-t border-slate-200 dark:border-slate-800/80 py-14">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                Jarvis 4-Card Output &amp; Weakness Engine
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Every tactical query synthesizes structured counter-calls mapped directly onto lighted
                corridors, plus an expandable Omni Problem Solver trained with editable rules.
              </p>

              <dl className="mt-6 divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                <div className="py-3.5">
                  <dt className="text-sm font-semibold text-slate-950 dark:text-white">
                    01. Illuminated Tactical Map &amp; Collision Rings
                  </dt>
                  <dd className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Click any zone, counter, or opponent weakness card to light up the exact choke corridor, utility overlap ring, and Operator sightline beam.
                  </dd>
                </div>
                <div className="py-3.5">
                  <dt className="text-sm font-semibold text-slate-950 dark:text-white">
                    02. Punchy 4-Card Counter-Strategies
                  </dt>
                  <dd className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Delivers Threat Pattern, Counter Setup, Economy &amp; Risk Call, and spoken-ready 30-Sec Team Callout with instant TTS voice readout.
                  </dd>
                </div>
                <div className="py-3.5">
                  <dt className="text-sm font-semibold text-slate-950 dark:text-white">
                    03. Opponent Weakness Cards &amp; Drag Sandbox
                  </dt>
                  <dd className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Exposes opponent habits, first-blood risk, and punishable angles; drag Cloud9 tokens live to recalculate crossfire win rates.
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-6">
              <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1018] p-6">
                <div>
                  <div className="text-xs font-semibold text-[#0088EE] dark:text-[#38BDF8]">
                    JetBrains PyCharm + WebStorm Pipeline
                  </div>
                  <h3 className="mt-1.5 font-display text-xl font-bold text-slate-950 dark:text-white">
                    GRID Series State &amp; Python Telemetry Parser
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Export Coach Dossiers, PyCharm run configurations, or parse live GRID Esports Series State JSON straight into the War Room.
                  </p>
                </div>

                <div className="my-5 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070A0F]">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-2 font-mono text-[11px] text-slate-500">
                    <span>{activeScenario.jetbrainsMeta.pycharmParser}</span>
                    <span className="font-semibold text-[#0088EE] dark:text-[#38BDF8]">
                      Python 3.12
                    </span>
                  </div>
                  <pre className="overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-slate-800 dark:text-slate-200">
                    <code>{activeScenario.jetbrainsMeta.pythonSnippet}</code>
                  </pre>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadPythonParser}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1522] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-[#0099FF]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download ghostscout_parser.py</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onLaunchWarRoom(activeScenario.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0088EE] dark:text-[#38BDF8] hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>Open Full War Room</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <footer className="border-t border-slate-200 dark:border-slate-800/80 pt-8 text-xs text-slate-500">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <span>C9 GhostScout AI · VALORANT Tactical Command Center</span>
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={onOpenImport}
                className="font-medium text-slate-600 dark:text-slate-300 hover:text-[#0099FF]"
              >
                Import GRID JSON
              </button>
              <button
                type="button"
                onClick={() => onRunOneClickDemo(scenarios[0].id)}
                className="font-medium text-slate-600 dark:text-slate-300 hover:text-[#0099FF]"
              >
                Simulate Match
              </button>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
};
