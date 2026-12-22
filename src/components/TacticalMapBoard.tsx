import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Flame,
  Route,
  Target,
  PenTool,
  Trash2,
  Eye,
  Move,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  Crosshair,
  Zap,
} from 'lucide-react';
import {
  MatchScenario,
  OperatorPlaybookCard,
  RoundSimData,
  SimulationPhase,
  Vec2,
} from '../types/scouting';
import { SimulationOutcome } from '../engine/counterSimulator';
import { ValorantMapSvg } from './ValorantMapSvg';

interface TacticalMapBoardProps {
  scenario: MatchScenario;
  round: RoundSimData;
  roundIndex: number;
  onSelectRound: (idx: number) => void;
  timelineProgress: number;
  onChangeProgress: (val: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  playbackSpeed: 1 | 2;
  onToggleSpeed: () => void;
  focusedPlayer: OperatorPlaybookCard | null;
  onClearFocusPlayer: () => void;
  counterHighlightActive: boolean;
  simMode: 'default' | 'counter';
  onChangeSimMode: (mode: 'default' | 'counter') => void;
  simOutcome: SimulationOutcome;
  hasOverrides: boolean;
  onMoveC9Player: (playerId: string, pos: Vec2) => void;
  onResetC9Positions: () => void;
}

interface DrawnArrow {
  id: string;
  start: Vec2;
  end: Vec2;
}

const PHASE_STOPS: { id: SimulationPhase; label: string; progress: number }[] = [
  { id: 'setup', label: 'Setup', progress: 0 },
  { id: 'midround', label: 'Mid-Round', progress: 35 },
  { id: 'exec', label: 'Site Exec', progress: 70 },
  { id: 'postplant', label: 'Post-Plant', progress: 100 },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number): number {
  const diff = ((b - a + 540) % 360) - 180;
  return a + diff * t;
}

function formatMatchClock(progress: number): string {
  const totalSeconds = Math.round(100 - progress * 0.88);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const TacticalMapBoard: React.FC<TacticalMapBoardProps> = ({
  scenario,
  round,
  roundIndex,
  onSelectRound,
  timelineProgress,
  onChangeProgress,
  isPlaying,
  onTogglePlay,
  playbackSpeed,
  onToggleSpeed,
  focusedPlayer,
  onClearFocusPlayer,
  counterHighlightActive,
  simMode,
  onChangeSimMode,
  simOutcome,
  hasOverrides,
  onMoveC9Player,
  onResetC9Positions,
}) => {
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showPaths, setShowPaths] = useState(true);
  const [showFov, setShowFov] = useState(true);
  const [showCounters, setShowCounters] = useState(true);
  const [showCollisions, setShowCollisions] = useState(true);
  const [showSniperLine, setShowSniperLine] = useState(true);
  const [drawMode, setDrawMode] = useState(false);
  const [repositionMode, setRepositionMode] = useState(false);
  const [draggingPlayerId, setDraggingPlayerId] = useState<string | null>(null);
  const [drawnArrows, setDrawnArrows] = useState<DrawnArrow[]>([]);
  const [draftArrow, setDraftArrow] = useState<DrawnArrow | null>(null);
  const [litZoneId, setLitZoneId] = useState<string | null>(null);
  const [selectedNote, setSelectedNote] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    setDrawnArrows([]);
    setDraftArrow(null);
    setLitZoneId(null);
    setSelectedNote(null);
    setDraggingPlayerId(null);
  }, [scenario.id, round.roundNumber]);

  const activePhase: SimulationPhase =
    timelineProgress < 20
      ? 'setup'
      : timelineProgress < 55
        ? 'midround'
        : timelineProgress < 88
          ? 'exec'
          : 'postplant';

  const interpolatedPlayers = useMemo(() => {
    return simOutcome.effectivePlayers.map((player) => {
      let fromPhase: SimulationPhase = 'setup';
      let toPhase: SimulationPhase = 'midround';
      let localT = 0;

      if (timelineProgress <= 35) {
        fromPhase = 'setup';
        toPhase = 'midround';
        localT = timelineProgress / 35;
      } else if (timelineProgress <= 70) {
        fromPhase = 'midround';
        toPhase = 'exec';
        localT = (timelineProgress - 35) / 35;
      } else {
        fromPhase = 'exec';
        toPhase = 'postplant';
        localT = (timelineProgress - 70) / 30;
      }

      const a = player.phases[fromPhase];
      const b = player.phases[toPhase];
      return {
        player,
        x: lerp(a.pos.x, b.pos.x, localT),
        y: lerp(a.pos.y, b.pos.y, localT),
        lookingAngle: lerpAngle(a.lookingAngle, b.lookingAngle, localT),
        alive: localT > 0.65 ? b.alive : a.alive,
        actionNote: localT > 0.5 ? b.actionNote : a.actionNote,
      };
    });
  }, [simOutcome.effectivePlayers, timelineProgress]);

  const visibleUtilities = simOutcome.effectiveUtilities.filter((u) =>
    u.activePhases.includes(activePhase)
  );

  const visibleHeatmapZones = focusedPlayer
    ? scenario.heatmapZones.filter(
        (hz) =>
          !hz.playerIgn ||
          hz.playerIgn.toLowerCase() === focusedPlayer.ign.toLowerCase()
      )
    : scenario.heatmapZones;

  const getSvgCoords = (e: React.PointerEvent<SVGSVGElement>): Vec2 | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: Math.max(80, Math.min(920, Math.round(((e.clientX - rect.left) / rect.width) * 1000))),
      y: Math.max(80, Math.min(840, Math.round(((e.clientY - rect.top) / rect.height) * 920))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = getSvgCoords(e);
    if (!pt) return;

    if (repositionMode || !drawMode) {
      const hitC9 = interpolatedPlayers.find(
        (ip) =>
          ip.player.team === 'c9' &&
          Math.hypot(ip.x - pt.x, ip.y - pt.y) <= 28
      );
      if (hitC9) {
        setDraggingPlayerId(hitC9.player.id);
        setSelectedNote(
          `Moving ${hitC9.player.ign} (${hitC9.player.agent}) — updating crossfires & win rate live...`
        );
        return;
      }
    }

    if (!drawMode) return;
    setDraftArrow({ id: `arrow-${Date.now()}`, start: pt, end: pt });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = getSvgCoords(e);
    if (!pt) return;

    if (draggingPlayerId) {
      onMoveC9Player(draggingPlayerId, pt);
      return;
    }

    if (!drawMode || !draftArrow) return;
    setDraftArrow((prev) => (prev ? { ...prev, end: pt } : null));
  };

  const handlePointerUp = () => {
    if (draggingPlayerId) {
      setDraggingPlayerId(null);
      return;
    }
    if (!drawMode || !draftArrow) return;
    const dist = Math.hypot(
      draftArrow.end.x - draftArrow.start.x,
      draftArrow.end.y - draftArrow.start.y
    );
    if (dist > 18) {
      setDrawnArrows((prev) => [...prev, draftArrow]);
    }
    setDraftArrow(null);
  };

  const handleStepPhase = (dir: -1 | 1) => {
    const idx = PHASE_STOPS.findIndex((p) => p.id === activePhase);
    const nextIdx = (idx + dir + PHASE_STOPS.length) % PHASE_STOPS.length;
    onChangeProgress(PHASE_STOPS[nextIdx].progress);
  };

  const topCollision = simOutcome.collisions[0];

  return (
    <section
      aria-label="Interactive Tactical Map and Counter Simulator"
      className="flex h-full min-h-[560px] flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131B]"
    >
      {/* Top Map Header + Layer Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-display text-sm font-bold text-slate-950 dark:text-white">
            {scenario.mapName}
          </span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span className="font-mono font-semibold text-[#0077CC] dark:text-[#38BDF8] tabular-nums">
            Round {round.roundNumber}
          </span>
          <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            ({formatMatchClock(timelineProgress)})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { label: 'Heat', active: showHeatmap, toggle: () => setShowHeatmap((v) => !v), Icon: Flame },
            { label: 'Paths', active: showPaths, toggle: () => setShowPaths((v) => !v), Icon: Route },
            { label: 'FOV', active: showFov, toggle: () => setShowFov((v) => !v), Icon: Eye },
            { label: 'Op Line', active: showSniperLine, toggle: () => setShowSniperLine((v) => !v), Icon: Crosshair },
            { label: 'Stacks', active: showCollisions, toggle: () => setShowCollisions((v) => !v), Icon: AlertTriangle },
            { label: 'Counters', active: showCounters, toggle: () => setShowCounters((v) => !v), Icon: Target },
          ].map(({ label, active, toggle, Icon }) => (
            <button
              key={label}
              type="button"
              onClick={toggle}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-sky-50 dark:bg-sky-500/15 text-[#0077CC] dark:text-[#38BDF8] font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="h-3 w-3" />
              <span>{label}</span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setRepositionMode((v) => !v);
              setDrawMode(false);
            }}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              repositionMode
                ? 'border-[#0077CC] bg-[#0077CC] text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-[#0077CC]'
            }`}
          >
            <Move className="h-3 w-3" />
            <span>Move C9</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDrawMode((v) => !v);
              setRepositionMode(false);
            }}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              drawMode
                ? 'border-amber-600 bg-amber-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-amber-500'
            }`}
          >
            <PenTool className="h-3 w-3" />
            <span>{drawMode ? 'Drawing' : 'Draw'}</span>
          </button>

          {drawnArrows.length > 0 && (
            <button
              type="button"
              onClick={() => setDrawnArrows([])}
              aria-label="Clear drawn arrows"
              className="inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 p-1 text-slate-500 hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Before vs After Counter Simulator Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F16] px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg bg-slate-200/70 dark:bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => onChangeSimMode('default')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                simMode === 'default'
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              Before: Default
            </button>
            <button
              type="button"
              onClick={() => onChangeSimMode('counter')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                simMode === 'counter'
                  ? 'bg-[#0077CC] text-white font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="h-3 w-3" />
              <span>After: C9 Counter</span>
            </button>
          </div>

          {hasOverrides && (
            <button
              type="button"
              onClick={onResetC9Positions}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-[#0077CC]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset Drag</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
          <span className="text-slate-600 dark:text-slate-400">
            Win Prob:{' '}
            <strong className="text-slate-950 dark:text-white">
              {simOutcome.simulatedWinPct}%
            </strong>
            {simOutcome.deltaPct !== 0 && (
              <span
                className={`ml-1 font-semibold ${
                  simOutcome.deltaPct > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                ({simOutcome.deltaPct > 0 ? `+${simOutcome.deltaPct}%` : `${simOutcome.deltaPct}%`})
              </span>
            )}
          </span>
          <span className="text-slate-500">
            Crossfires:{' '}
            <strong className="text-[#0077CC] dark:text-[#38BDF8]">
              {simOutcome.crossfireCount}
            </strong>
          </span>
          <span className="text-slate-500">
            Exposed:{' '}
            <strong
              className={
                simOutcome.exposedCount > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }
            >
              {simOutcome.exposedCount}
            </strong>
          </span>
        </div>
      </div>

      {/* Round Switcher & Sniper Duel Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 px-4 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2.5">
          {scenario.rounds.length > 1 && (
            <div className="flex items-center rounded-md bg-slate-100 dark:bg-slate-900 p-0.5">
              {scenario.rounds.map((r, idx) => (
                <button
                  key={r.roundNumber}
                  type="button"
                  onClick={() => onSelectRound(idx)}
                  className={`rounded px-2 py-0.5 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                    idx === roundIndex
                      ? 'bg-[#0077CC] font-semibold text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  R{r.roundNumber}
                </button>
              ))}
            </div>
          )}

          <span className="font-mono font-semibold text-[#0077CC] dark:text-[#38BDF8]">
            C9 {round.c9Side} ({simOutcome.buyTier})
          </span>
          <span aria-hidden="true" className="text-slate-400">/</span>
          <span className="font-mono font-semibold text-amber-700 dark:text-amber-300">
            {scenario.opponentTag} ({round.buyTypeOpp})
          </span>
        </div>

        <div className="flex items-center gap-3">
          {focusedPlayer && (
            <button
              type="button"
              onClick={onClearFocusPlayer}
              className="text-[11px] font-semibold text-[#0077CC] dark:text-[#38BDF8] hover:underline whitespace-nowrap shrink-0"
            >
              Focus: {focusedPlayer.ign} (Clear)
            </button>
          )}
          {simOutcome.sniperModel && (
            <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
              Op Dry: <strong className="text-rose-600 dark:text-rose-400">{simOutcome.sniperModel.dryPeekWinPct}%</strong>
              {' · '}
              Countered: <strong className="text-emerald-600 dark:text-emerald-400">{simOutcome.sniperModel.counteredWinPct}%</strong>
            </span>
          )}
        </div>
      </div>

      {/* Zone Illumination Quick-Bar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090D14] px-4 py-2">
        <span className="mr-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Light Zone:
        </span>
        {scenario.heatmapZones.map((hz) => {
          const isLit = litZoneId === hz.id;
          return (
            <button
              key={hz.id}
              type="button"
              onClick={() => {
                setLitZoneId((prev) => (prev === hz.id ? null : hz.id));
                setSelectedNote(`${hz.callout} — ${hz.frequencyText}`);
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 ${
                isLit
                  ? 'bg-[#0088EE] text-white shadow-sm shadow-[#0088EE]/40'
                  : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101724] text-slate-600 dark:text-slate-300 hover:border-[#0099FF]'
              }`}
            >
              <Zap className="h-2.5 w-2.5" />
              <span>{hz.callout}</span>
            </button>
          );
        })}
      </div>

      {/* Main SVG Tactical Viewport */}
      <div className="relative flex flex-1 flex-col justify-between bg-slate-50/50 dark:bg-[#070A0F] p-3">
        <div className="flex flex-1 items-center justify-center">
          <svg
            ref={svgRef}
            viewBox="0 0 1000 920"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className={`h-full w-full max-h-[460px] max-w-[530px] touch-none ${
              drawMode
                ? 'cursor-crosshair'
                : draggingPlayerId
                  ? 'cursor-grabbing'
                  : 'cursor-default'
            }`}
            role="img"
            aria-label={`${scenario.mapName} 2D tactical counter simulator map`}
          >
            <defs>
              <filter id="warroom-zone-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="11" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <radialGradient id="heat-utility" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#0099FF" stopOpacity="0.45" />
                <stop offset="60%" stopColor="#0284C7" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="heat-duel" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.45" />
                <stop offset="60%" stopColor="#D97706" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#D97706" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="heat-lurk" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FB7185" stopOpacity="0.45" />
                <stop offset="60%" stopColor="#E11D48" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="fov-c9" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#0099FF" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#0099FF" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="fov-opp" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#EA580C" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#EA580C" stopOpacity="0" />
              </linearGradient>
              <marker
                id="strat-arrowhead"
                markerWidth="8"
                markerHeight="8"
                refX="6"
                refY="4"
                orient="auto"
              >
                <path d="M0,1 L7,4 L0,7 Z" fill="#0099FF" />
              </marker>
            </defs>

            <ValorantMapSvg mapId={scenario.mapId} />

            {showHeatmap &&
              visibleHeatmapZones.map((hz) => {
                const isLit =
                  litZoneId === hz.id ||
                  (focusedPlayer &&
                    hz.playerIgn?.toLowerCase() === focusedPlayer.ign.toLowerCase());
                return (
                  <g
                    key={hz.id}
                    className="cursor-pointer"
                    filter={isLit ? 'url(#warroom-zone-glow)' : undefined}
                    onClick={() => {
                      setLitZoneId((prev) => (prev === hz.id ? null : hz.id));
                      setSelectedNote(`${hz.callout} — ${hz.frequencyText}`);
                    }}
                  >
                    <circle
                      cx={hz.x}
                      cy={hz.y}
                      r={isLit ? hz.radius + 14 : hz.radius}
                      fill={
                        hz.category === 'utility'
                          ? 'url(#heat-utility)'
                          : hz.category === 'duel'
                            ? 'url(#heat-duel)'
                            : 'url(#heat-lurk)'
                      }
                      opacity={isLit ? 1 : hz.intensity}
                    />
                    {isLit && (
                      <circle
                        cx={hz.x}
                        cy={hz.y}
                        r={hz.radius + 22}
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="2"
                        strokeDasharray="6 4"
                      />
                    )}
                    <circle
                      cx={hz.x}
                      cy={hz.y}
                      r={isLit ? 6 : 4}
                      fill={isLit ? '#38BDF8' : 'none'}
                      stroke={
                        isLit
                          ? '#FFFFFF'
                          : hz.category === 'utility'
                            ? '#38BDF8'
                            : hz.category === 'duel'
                              ? '#F59E0B'
                              : '#FB7185'
                      }
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })}

            {showCollisions &&
              simOutcome.collisions.map((col) => (
                <g
                  key={col.id}
                  className="cursor-pointer"
                  onClick={() =>
                    setSelectedNote(
                      `Utility Stack (${col.dangerScore}% danger · ${col.timingWindow}): ${col.counterDirective}`
                    )
                  }
                >
                  <circle
                    cx={col.center.x}
                    cy={col.center.y}
                    r={col.radius}
                    fill="rgba(225, 29, 72, 0.08)"
                    stroke="#E11D48"
                    strokeWidth="1.6"
                    strokeDasharray="6 4"
                  />
                  <text
                    x={col.center.x}
                    y={col.center.y - col.radius - 6}
                    textAnchor="middle"
                    className="font-mono text-[9px] font-bold fill-rose-700 dark:fill-rose-400"
                  >
                    STACK {col.dangerScore}%
                  </text>
                </g>
              ))}

            {showSniperLine && simOutcome.sniperModel && (
              <g
                className="cursor-pointer"
                onClick={() =>
                  setSelectedNote(
                    `${simOutcome.sniperModel!.playerIgn} (${simOutcome.sniperModel!.openingTiming}): ${simOutcome.sniperModel!.antiOpDirective}`
                  )
                }
              >
                <line
                  x1={simOutcome.sniperModel.origin.x}
                  y1={simOutcome.sniperModel.origin.y}
                  x2={simOutcome.sniperModel.target.x}
                  y2={simOutcome.sniperModel.target.y}
                  stroke={simOutcome.sniperModel.sightlineDenied ? '#0077CC' : '#EA580C'}
                  strokeWidth="2.2"
                  strokeDasharray={simOutcome.sniperModel.sightlineDenied ? '4 6' : '8 4'}
                  opacity="0.85"
                />
                <circle
                  cx={simOutcome.sniperModel.target.x}
                  cy={simOutcome.sniperModel.target.y}
                  r="6"
                  fill={simOutcome.sniperModel.sightlineDenied ? '#0077CC' : '#EA580C'}
                />
                <text
                  x={simOutcome.sniperModel.target.x}
                  y={simOutcome.sniperModel.target.y - 10}
                  textAnchor="middle"
                  className={`font-mono text-[9px] font-bold ${
                    simOutcome.sniperModel.sightlineDenied
                      ? 'fill-[#0077CC] dark:fill-[#38BDF8]'
                      : 'fill-amber-700 dark:fill-amber-300'
                  }`}
                >
                  {simOutcome.sniperModel.sightlineDenied
                    ? 'OP DENIED'
                    : `OP LINE (${simOutcome.sniperModel.dryPeekWinPct}% DRY)`}
                </text>
              </g>
            )}

            {simMode === 'counter' &&
              simOutcome.crossfireLinks.slice(0, 4).map((xf) => (
                <line
                  key={xf.id}
                  x1={xf.from.x}
                  y1={xf.from.y}
                  x2={xf.to.x}
                  y2={xf.to.y}
                  stroke="#0077CC"
                  strokeWidth="1.6"
                  strokeDasharray="3 3"
                  opacity="0.65"
                />
              ))}

            {showPaths &&
              simOutcome.effectivePlayers.map((player) => {
                const isFocused =
                  !focusedPlayer ||
                  focusedPlayer.ign.toLowerCase() === player.ign.toLowerCase();
                const pts = `${player.phases.setup.pos.x},${player.phases.setup.pos.y} ${player.phases.midround.pos.x},${player.phases.midround.pos.y} ${player.phases.exec.pos.x},${player.phases.exec.pos.y} ${player.phases.postplant.pos.x},${player.phases.postplant.pos.y}`;

                return (
                  <polyline
                    key={`path-${player.id}`}
                    points={pts}
                    fill="none"
                    stroke={player.team === 'c9' ? '#0077CC' : '#EA580C'}
                    strokeWidth={isFocused ? 2 : 1}
                    strokeDasharray="5 4"
                    opacity={isFocused ? 0.55 : 0.14}
                  />
                );
              })}

            {visibleUtilities.map((util) => {
              const isSmoke = util.type === 'smoke';
              const isRecon = util.type === 'recon';
              const isFlash = util.type === 'flash';
              const strokeColor = util.team === 'c9' ? '#0077CC' : '#D97706';
              const fillColor =
                util.team === 'c9'
                  ? 'rgba(0, 119, 204, 0.22)'
                  : isSmoke
                    ? 'rgba(100, 116, 139, 0.28)'
                    : isRecon
                      ? 'rgba(0, 119, 204, 0.14)'
                      : isFlash
                        ? 'rgba(217, 119, 6, 0.22)'
                        : 'rgba(225, 29, 72, 0.2)';

              return (
                <g
                  key={util.id}
                  className="cursor-pointer"
                  onClick={() =>
                    setSelectedNote(`${util.ownerIgn} · ${util.callout} (${util.type})`)
                  }
                >
                  <circle
                    cx={util.pos.x}
                    cy={util.pos.y}
                    r={util.radius}
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth="1.4"
                    strokeDasharray={isRecon ? '4 4' : undefined}
                  />
                  <text
                    x={util.pos.x}
                    y={util.pos.y + 4}
                    textAnchor="middle"
                    className="font-mono text-[9px] font-bold fill-slate-900 dark:fill-slate-100"
                  >
                    {util.team === 'c9' ? 'C9 ' : ''}
                    {util.type.slice(0, 3).toUpperCase()}
                  </text>
                </g>
              );
            })}

            {showCounters &&
              round.recommendedCounters.map((rc) => (
                <g
                  key={rc.id}
                  className="cursor-pointer"
                  onClick={() =>
                    setSelectedNote(`Counter (${rc.agent}) at ${rc.callout}: ${rc.instruction}`)
                  }
                >
                  {(counterHighlightActive || simMode === 'counter') && (
                    <circle
                      cx={rc.pos.x}
                      cy={rc.pos.y}
                      r="25"
                      fill="none"
                      stroke="#0077CC"
                      strokeWidth="1.6"
                      strokeDasharray="4 3"
                    />
                  )}
                  <rect
                    x={rc.pos.x - 11}
                    y={rc.pos.y - 11}
                    width="22"
                    height="22"
                    rx="4"
                    fill="#0077CC"
                    fillOpacity="0.18"
                    stroke="#0077CC"
                    strokeWidth="1.5"
                  />
                  <text
                    x={rc.pos.x}
                    y={rc.pos.y + 4}
                    textAnchor="middle"
                    className="font-mono text-[10px] font-bold fill-[#0077CC] dark:fill-[#38BDF8]"
                  >
                    C9
                  </text>
                </g>
              ))}

            {interpolatedPlayers.map(({ player, x, y, lookingAngle, alive, actionNote }) => {
              const isC9 = player.team === 'c9';
              const isHighlighted =
                focusedPlayer &&
                focusedPlayer.ign.toLowerCase() === player.ign.toLowerCase();
              const isExposed = simOutcome.exposedPlayerIds.includes(player.id);

              return (
                <g
                  key={player.id}
                  className={isC9 ? 'cursor-grab' : 'cursor-pointer'}
                  style={{ opacity: alive ? 1 : 0.35 }}
                  onClick={() =>
                    setSelectedNote(
                      `${player.ign} (${player.agent} · ${player.weapon}) — ${
                        actionNote || 'Holding angle'
                      }`
                    )
                  }
                >
                  {showFov && alive && (
                    <g transform={`translate(${x}, ${y}) rotate(${lookingAngle})`}>
                      <path
                        d="M 0 0 L -22 -60 A 64 64 0 0 1 22 -60 Z"
                        fill={isC9 ? 'url(#fov-c9)' : 'url(#fov-opp)'}
                      />
                    </g>
                  )}

                  {isExposed && alive && (
                    <circle
                      cx={x}
                      cy={y}
                      r="18"
                      fill="none"
                      stroke="#E11D48"
                      strokeWidth="2"
                      strokeDasharray="3 2"
                    />
                  )}

                  {isHighlighted && (
                    <circle
                      cx={x}
                      cy={y}
                      r="19"
                      fill="none"
                      stroke="#0077CC"
                      strokeWidth="1.8"
                      strokeDasharray="3 3"
                    />
                  )}

                  <circle
                    cx={x}
                    cy={y}
                    r="12"
                    fill={isC9 ? '#0077CC' : '#EA580C'}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />

                  <text
                    x={x}
                    y={y + 3.5}
                    textAnchor="middle"
                    className="font-mono text-[9.5px] font-bold fill-white"
                  >
                    {alive ? player.agent.slice(0, 2).toUpperCase() : 'X'}
                  </text>

                  <text
                    x={x}
                    y={y + 24}
                    textAnchor="middle"
                    className="font-mono text-[10px] font-semibold fill-slate-900 dark:fill-slate-200"
                  >
                    {player.ign}
                  </text>
                </g>
              );
            })}

            {drawnArrows.map((arrow) => (
              <line
                key={arrow.id}
                x1={arrow.start.x}
                y1={arrow.start.y}
                x2={arrow.end.x}
                y2={arrow.end.y}
                stroke="#0077CC"
                strokeWidth="3"
                strokeLinecap="round"
                markerEnd="url(#strat-arrowhead)"
              />
            ))}
            {draftArrow && (
              <line
                x1={draftArrow.start.x}
                y1={draftArrow.start.y}
                x2={draftArrow.end.x}
                y2={draftArrow.end.y}
                stroke="#D97706"
                strokeWidth="2.5"
                strokeDasharray="5 4"
              />
            )}
          </svg>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 pt-2.5 text-[11px] text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0077CC]" />
              {scenario.c9TeamName}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
              <span className="h-2.5 w-2.5 rounded-full bg-[#EA580C]" />
              {scenario.opponentTeam}
            </span>
          </div>
          <span className="max-w-[380px] truncate text-slate-700 dark:text-slate-300">
            {drawMode
              ? 'Drag across minimap to draw tactical arrow'
              : repositionMode
                ? 'Drag any blue C9 agent token to simulate custom crossfires'
                : selectedNote ||
                  (topCollision
                    ? `${topCollision.timingWindow}: ${topCollision.counterDirective}`
                    : round.tacticalNote)}
          </span>
        </div>
      </div>

      {/* Bottom Round Timeline Scrubber */}
      <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F16] px-4 py-3">
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={100}
            value={timelineProgress}
            onChange={(e) => onChangeProgress(Number(e.target.value))}
            aria-label="Round timeline scrubber"
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-slate-300 dark:bg-slate-700 accent-[#0077CC]"
          />
          <span className="w-10 text-right font-mono text-[11px] font-bold text-[#0077CC] dark:text-[#38BDF8] tabular-nums">
            {Math.round(timelineProgress)}%
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleStepPhase(-1)}
              aria-label="Previous phase"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-[#0077CC] hover:text-[#0077CC]"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0077CC] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0062A8] whitespace-nowrap shrink-0"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleStepPhase(1)}
              aria-label="Next phase"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-[#0077CC] hover:text-[#0077CC]"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleSpeed}
              className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:border-[#0077CC]"
            >
              {playbackSpeed}x
            </button>
          </div>

          <div className="flex flex-wrap items-center rounded-lg bg-slate-200/70 dark:bg-slate-900 p-0.5">
            {PHASE_STOPS.map((p) => {
              const active = p.id === activePhase;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChangeProgress(p.progress)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0077CC] font-semibold text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
