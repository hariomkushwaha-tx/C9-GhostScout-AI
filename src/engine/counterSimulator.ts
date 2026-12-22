import {
  PlayerToken,
  RoundSimData,
  SimulationPhase,
  UtilityNode,
  Vec2,
} from '../types/scouting';

export interface UtilityCollision {
  id: string;
  utilA: UtilityNode;
  utilB: UtilityNode;
  center: Vec2;
  radius: number;
  sharedPhases: SimulationPhase[];
  dangerScore: number; // 0..100
  timingWindow: string;
  counterDirective: string;
}

export interface CrossfireLink {
  id: string;
  from: Vec2;
  to: Vec2;
  agents: string;
}

export interface SniperEngagementModel {
  playerIgn: string;
  agent: string;
  weapon: string;
  origin: Vec2;
  target: Vec2;
  dryPeekWinPct: number;
  counteredWinPct: number;
  sightlineDenied: boolean;
  openingTiming: string;
  antiOpDirective: string;
}

export interface SimulationOutcome {
  effectivePlayers: PlayerToken[];
  effectiveUtilities: UtilityNode[];
  crossfireLinks: CrossfireLink[];
  exposedPlayerIds: string[];
  collisions: UtilityCollision[];
  sniperModel: SniperEngagementModel | null;
  baselineWinPct: number;
  simulatedWinPct: number;
  deltaPct: number;
  crossfireCount: number;
  exposedCount: number;
  buyTier: RoundSimData['buyTypeC9'];
  verdictLabel: string;
}

const BUY_STRENGTH: Record<RoundSimData['buyTypeC9'], number> = {
  'Full Buy': 100,
  'Force Buy': 66,
  Pistol: 52,
  Eco: 30,
};

const PHASE_TIMING_LABEL: Record<SimulationPhase, string> = {
  setup: '1:40–1:32 (Barrier)',
  midround: '1:32–1:05 (Mid-Round)',
  exec: '1:05–0:35 (Site Exec)',
  postplant: '0:35–0:00 (Post-Plant)',
};

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clampCoord(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Spatial-temporal collision detector:
 * Finds pairs of opponent abilities whose AoE radii overlap or stack inside
 * a tight choke point during the same round phase.
 */
export function detectUtilityCollisions(round: RoundSimData): UtilityCollision[] {
  const oppUtils = round.utilities.filter((u) => u.team === 'opp');
  const collisions: UtilityCollision[] = [];

  for (let i = 0; i < oppUtils.length; i++) {
    for (let j = i + 1; j < oppUtils.length; j++) {
      const uA = oppUtils[i];
      const uB = oppUtils[j];
      const sharedPhases = uA.activePhases.filter((p) =>
        uB.activePhases.includes(p)
      );
      if (sharedPhases.length === 0) continue;

      const d = dist(uA.pos, uB.pos);
      const overlapThreshold = uA.radius + uB.radius + 45;
      if (d <= overlapThreshold) {
        const proximityFactor = 1 - d / Math.max(1, overlapThreshold);
        const dangerScore = Math.min(
          97,
          Math.max(62, Math.round(64 + proximityFactor * 26 + sharedPhases.length * 4))
        );
        const primaryPhase = sharedPhases.includes('exec')
          ? 'exec'
          : sharedPhases[0];

        collisions.push({
          id: `col-${uA.id}-${uB.id}`,
          utilA: uA,
          utilB: uB,
          center: {
            x: Math.round((uA.pos.x + uB.pos.x) / 2),
            y: Math.round((uA.pos.y + uB.pos.y) / 2),
          },
          radius: Math.round(Math.max(uA.radius, uB.radius) + 18),
          sharedPhases,
          dangerScore,
          timingWindow: PHASE_TIMING_LABEL[primaryPhase],
          counterDirective: `Delay ${uA.callout} contact by 1.8s until ${uA.ownerIgn} + ${uB.ownerIgn} stack clears.`,
        });
      }
    }
  }

  // Ensure even imported/sparse rounds surface the highest-threat opponent node
  if (collisions.length === 0 && oppUtils.length > 0) {
    const primary = oppUtils[0];
    const phase = primary.activePhases[0] || 'midround';
    collisions.push({
      id: `col-${primary.id}-solo`,
      utilA: primary,
      utilB: primary,
      center: primary.pos,
      radius: primary.radius + 16,
      sharedPhases: primary.activePhases,
      dangerScore: 71,
      timingWindow: PHASE_TIMING_LABEL[phase],
      counterDirective: `Break or smoke off ${primary.callout} (${primary.type}) before swinging.`,
    });
  }

  return collisions.sort((a, b) => b.dangerScore - a.dangerScore);
}

interface SimulateRoundInput {
  round: RoundSimData;
  simMode: 'default' | 'counter';
  c9PosOverrides: Record<string, Vec2>;
  c9BuyOverride: RoundSimData['buyTypeC9'] | null;
}

/**
 * Interactive Before vs. After Counter Simulator:
 * Recalculates C9 player trajectories, counter-utility bursts, crossfire geometry,
 * opponent utility exposure, and live Win Probability %.
 */
export function simulateRoundOutcome({
  round,
  simMode,
  c9PosOverrides,
  c9BuyOverride,
}: SimulateRoundInput): SimulationOutcome {
  const collisions = detectUtilityCollisions(round);
  const buyTier = c9BuyOverride ?? round.buyTypeC9;
  const oppStrength = BUY_STRENGTH[round.buyTypeOpp];
  const baselineBuyDelta = (BUY_STRENGTH[round.buyTypeC9] - oppStrength) * 0.24;
  const buyDelta = (BUY_STRENGTH[buyTier] - oppStrength) * 0.24;

  const evalSnapshot = (
    players: PlayerToken[],
    utilities: UtilityNode[],
    evalBuyDelta: number
  ): {
    winPct: number;
    crossfireLinks: CrossfireLink[];
    exposedIds: string[];
  } => {
    const c9Players = players.filter((p) => p.team === 'c9');
    const oppPlayers = players.filter((p) => p.team === 'opp');
    const oppUtils = utilities.filter((u) => u.team === 'opp');
    const c9Utils = utilities.filter((u) => u.team === 'c9');

    // 1. Check how many C9 players get caught in opponent AoE utility at midround/exec
    const exposedIds: string[] = [];
    for (const p of c9Players) {
      const checkPhases: SimulationPhase[] = ['midround', 'exec'];
      const isHit = checkPhases.some((ph) => {
        const pt = p.phases[ph].pos;
        return oppUtils.some(
          (u) => u.activePhases.includes(ph) && dist(pt, u.pos) <= u.radius + 12
        );
      });
      if (isHit) exposedIds.push(p.id);
    }

    // 2. Check crossfire pairs (2 C9 players within trade distance 55..200 at exec/midround)
    const crossfireLinks: CrossfireLink[] = [];
    for (let i = 0; i < c9Players.length; i++) {
      for (let j = i + 1; j < c9Players.length; j++) {
        const pA = c9Players[i];
        const pB = c9Players[j];
        const posA = pA.phases.exec.pos;
        const posB = pB.phases.exec.pos;
        const d = dist(posA, posB);
        if (d >= 52 && d <= 205) {
          crossfireLinks.push({
            id: `xf-${pA.id}-${pB.id}`,
            from: posA,
            to: posB,
            agents: `${pA.agent} + ${pB.agent}`,
          });
        }
      }
    }

    // 3. Check counter-utility coverage onto opponent exec positions
    let counterHits = 0;
    for (const cu of c9Utils) {
      const hitOpp = oppPlayers.some((op) =>
        cu.activePhases.some(
          (ph) => dist(op.phases[ph].pos, cu.pos) <= cu.radius + 32
        )
      );
      if (hitOpp) counterHits += 1;
    }

    // 4. Survival balance in exec/postplant
    const c9AliveEnd = c9Players.filter((p) => p.phases.postplant.alive).length;
    const oppAliveEnd = oppPlayers.filter((p) => p.phases.postplant.alive).length;

    const rawScore =
      48 +
      evalBuyDelta +
      (round.c9Side === 'Defense' ? 3 : -1) +
      Math.min(18, crossfireLinks.length * 5) +
      Math.min(14, counterHits * 5) -
      exposedIds.length * 7 +
      (c9AliveEnd - oppAliveEnd) * 3;

    const winPct = Math.min(89, Math.max(14, Math.round(rawScore)));
    return { winPct, crossfireLinks, exposedIds };
  };

  // Baseline evaluation (recorded round without custom overrides or counter protocol)
  const baselineEval = evalSnapshot(round.players, round.utilities, baselineBuyDelta);

  // Build effective players & utilities for active mode + coach drag overrides
  let effectiveUtilities: UtilityNode[] = [...round.utilities];

  if (simMode === 'counter') {
    const counterBursts: UtilityNode[] = round.recommendedCounters.map(
      (rc, idx) => ({
        id: `sim-counter-util-${rc.id}`,
        type: idx % 2 === 0 ? 'flash' : 'smoke',
        team: 'c9',
        ownerIgn: rc.agent,
        callout: `${rc.callout} Counter`,
        pos: rc.pos,
        radius: 44,
        activePhases: ['midround', 'exec'],
      })
    );
    effectiveUtilities = [...effectiveUtilities, ...counterBursts];
  }

  const effectivePlayers: PlayerToken[] = round.players.map((player, idx) => {
    const override = c9PosOverrides[player.id];

    if (player.team === 'c9') {
      const phases = {
        setup: { ...player.phases.setup, pos: { ...player.phases.setup.pos } },
        midround: {
          ...player.phases.midround,
          pos: { ...player.phases.midround.pos },
        },
        exec: { ...player.phases.exec, pos: { ...player.phases.exec.pos } },
        postplant: {
          ...player.phases.postplant,
          pos: { ...player.phases.postplant.pos },
        },
      };

      if (simMode === 'counter') {
        const counterTarget =
          round.recommendedCounters[
            idx % Math.max(1, round.recommendedCounters.length)
          ];
        if (counterTarget) {
          // Shift C9 agents into crossfire spacing around the recommended counter zone
          const angleOffset = (idx % 3 - 1) * 58;
          const targetX = clampCoord(counterTarget.pos.x + angleOffset, 150, 850);
          const targetY = clampCoord(
            counterTarget.pos.y + (idx % 2 === 0 ? -42 : 46),
            160,
            780
          );
          phases.midround.pos = {
            x: Math.round((phases.midround.pos.x + targetX) / 2),
            y: Math.round((phases.midround.pos.y + targetY) / 2),
          };
          phases.exec.pos = { x: targetX, y: targetY };
          phases.exec.alive = true;
          phases.postplant.alive = true;
          phases.exec.actionNote = `Counter Protocol: ${counterTarget.instruction}`;
        }
      }

      if (override) {
        phases.midround.pos = { ...override };
        phases.exec.pos = {
          x: clampCoord(Math.round((override.x + phases.exec.pos.x) / 2), 140, 860),
          y: clampCoord(Math.round((override.y + phases.exec.pos.y) / 2), 150, 800),
        };
        phases.midround.actionNote = 'Coach custom reposition';
      }

      return { ...player, phases };
    }

    // In counter mode, key opponent entry/lurk suffers higher trade attrition
    if (simMode === 'counter' && idx % 2 === 0) {
      return {
        ...player,
        phases: {
          ...player.phases,
          exec: {
            ...player.phases.exec,
            alive: idx === 0 ? false : player.phases.exec.alive,
            actionNote:
              idx === 0
                ? 'Denied by C9 counter crossfire'
                : player.phases.exec.actionNote,
          },
          postplant: {
            ...player.phases.postplant,
            alive: false,
            actionNote: 'Traded out inside C9 counter trap',
          },
        },
      };
    }

    return player;
  });

  const simulatedEval = evalSnapshot(effectivePlayers, effectiveUtilities, buyDelta);
  const deltaPct = simulatedEval.winPct - baselineEval.winPct;

  let verdictLabel = 'Neutral Baseline';
  if (deltaPct >= 12) verdictLabel = 'Strong C9 Counter Edge';
  else if (deltaPct >= 4) verdictLabel = 'Favorable Trade Setup';
  else if (deltaPct <= -6) verdictLabel = 'High Utility Exposure';

  // 5. Operator / Sniper Opening-Engagement Model
  const oppSniper =
    effectivePlayers.find(
      (p) =>
        p.team === 'opp' &&
        (p.weapon.toLowerCase().includes('operator') || p.role === 'Duelist')
    ) || effectivePlayers.find((p) => p.team === 'opp');

  let sniperModel: SniperEngagementModel | null = null;
  if (oppSniper) {
    const origin = oppSniper.phases.midround.pos;
    const rad = ((oppSniper.phases.midround.lookingAngle - 90) * Math.PI) / 180;
    const beamLen = 215;
    const target: Vec2 = {
      x: clampCoord(Math.round(origin.x + Math.cos(rad) * beamLen), 90, 910),
      y: clampCoord(Math.round(origin.y + Math.sin(rad) * beamLen), 90, 830),
    };
    const midBeam: Vec2 = {
      x: Math.round((origin.x + target.x) / 2),
      y: Math.round((origin.y + target.y) / 2),
    };

    const c9CounterUtils = effectiveUtilities.filter((u) => u.team === 'c9');
    const sightlineDenied =
      simMode === 'counter' ||
      c9CounterUtils.some(
        (u) => dist(u.pos, origin) <= u.radius + 95 || dist(u.pos, midBeam) <= u.radius + 95
      );

    const isOp = oppSniper.weapon.toLowerCase().includes('operator');
    const dryPeekWinPct = isOp ? 24 : 36;
    const counteredWinPct = Math.min(81, Math.round(dryPeekWinPct + (sightlineDenied ? 38 : 26) + (buyDelta > 0 ? 4 : -4)));

    sniperModel = {
      playerIgn: oppSniper.ign,
      agent: oppSniper.agent,
      weapon: oppSniper.weapon,
      origin,
      target,
      dryPeekWinPct,
      counteredWinPct,
      sightlineDenied,
      openingTiming: '1:34–1:24 Opening Line',
      antiOpDirective: sightlineDenied
        ? `Sightline broken: Smoke/Flash denies ${oppSniper.ign}'s ${oppSniper.weapon} lane before trade.`
        : `Dry-peeking ${oppSniper.ign} yields only ${dryPeekWinPct}% C9 win rate—apply Counter Protocol or smoke off.`,
    };
  }

  return {
    effectivePlayers,
    effectiveUtilities,
    crossfireLinks: simulatedEval.crossfireLinks,
    exposedPlayerIds: simulatedEval.exposedIds,
    collisions,
    sniperModel,
    baselineWinPct: baselineEval.winPct,
    simulatedWinPct: simulatedEval.winPct,
    deltaPct,
    crossfireCount: simulatedEval.crossfireLinks.length,
    exposedCount: simulatedEval.exposedIds.length,
    buyTier,
    verdictLabel,
  };
}
