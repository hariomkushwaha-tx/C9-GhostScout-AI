import {
  JarvisCardSet,
  MatchScenario,
  OperatorPlaybookCard,
  RoundSimData,
  TrainingRule,
} from '../types/scouting';
import { AI_BENCHMARK_CASES } from '../data/trainingCorpus';

interface TacticalQueryContext {
  scenario: MatchScenario;
  round: RoundSimData;
  focusedPlayer?: OperatorPlaybookCard | null;
  query: string;
  trainedRules?: TrainingRule[];
}

function findMatchingTrainedRule(
  query: string,
  rules?: TrainingRule[]
): TrainingRule | undefined {
  if (!rules || rules.length === 0) return undefined;
  const q = query.toLowerCase();
  return rules.find((r) => {
    if (!r.active) return false;
    const triggers = r.trigger
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length >= 2);
    return triggers.some((t) => q.includes(t));
  });
}

export function generateJarvisBriefing({
  scenario,
  round,
  focusedPlayer,
  query,
  trainedRules,
}: TacticalQueryContext): JarvisCardSet {
  const q = query.toLowerCase();

  // Prioritize custom user-added training rules (id starting with custom-tr-)
  const customTrained = findMatchingTrainedRule(
    query,
    trainedRules?.filter((r) => r.id.startsWith('custom-tr-'))
  );
  if (customTrained) {
    return {
      threatPattern: {
        title: `Calibrated Rule · ${customTrained.domain}`,
        callout: scenario.heatmapZones[0]?.callout || scenario.mapName,
        confidence: 'Trained Rule Match',
        summary: customTrained.instruction,
        keyTrigger: `Matched trained trigger: ${customTrained.trigger}`,
      },
      counterSetup: {
        title: 'Trained Counter Execution',
        positioning: customTrained.exampleAnswer,
        utilityTiming: 'Execute on trigger contact per calibrated coach playbook.',
        primaryAgent: round.players.find((p) => p.team === 'c9')?.agent ?? 'C9 Core',
      },
      economyRiskCall: {
        title: 'Economy & Risk Call',
        buyDirective: `${round.buyTypeC9} (${round.c9BankAvg.toLocaleString()} avg creds)`,
        ultDelta: `${scenario.opponentTag} Avg Bank ${round.oppBankAvg.toLocaleString()}`,
        riskLevel: 'Low',
        rationale: 'Calibrated directly against active custom coaching rule.',
      },
      teamCallout30s: {
        title: '30-Sec Team Callout',
        durationLabel: 'Trained Playbook Callout',
        script: `"Coach Rule Active: ${customTrained.exampleAnswer}"`,
      },
    };
  }

  // Check if user is asking specifically about an eco/force/economy scenario
  const isEcoQuery =
    q.includes('eco') ||
    q.includes('force') ||
    q.includes('stinger') ||
    q.includes('buy') ||
    q.includes('economy') ||
    round.buyTypeOpp === 'Eco';

  // Check if user is asking about Operator / Sniper / Mid duel
  const isOpQuery =
    q.includes('op') ||
    q.includes('operator') ||
    q.includes('sniper') ||
    q.includes('mid') ||
    q.includes('c long') ||
    q.includes('catwalk');

  // Check if user is asking about lurk / flank / weak anchor
  const isLurkQuery =
    q.includes('lurk') ||
    q.includes('flank') ||
    q.includes('weak') ||
    q.includes('viper') ||
    q.includes('killjoy') ||
    q.includes('b ');

  // Check if user focused on a specific player playbook card or named an opponent IGN
  const matchedPlayer =
    focusedPlayer ||
    scenario.playbooks.find((p) => q.includes(p.ign.toLowerCase()) || q.includes(p.agent.toLowerCase()));

  if (matchedPlayer && !isEcoQuery && q.includes(matchedPlayer.ign.toLowerCase())) {
    return {
      threatPattern: {
        title: `${matchedPlayer.ign} (${matchedPlayer.agent}) Tendency`,
        callout: matchedPlayer.openingAngle,
        confidence: `${matchedPlayer.aggressionIndex}% Aggression`,
        summary: matchedPlayer.patternSummary,
        keyTrigger: `First Blood Rate: ${matchedPlayer.firstBloodRate} with ${matchedPlayer.signatureWeapon}`,
      },
      counterSetup: {
        title: `Anti-${matchedPlayer.ign} Protocol`,
        positioning: matchedPlayer.counterPlayRule,
        utilityTiming: `Deny ${matchedPlayer.openingAngle} sightline in the first 12 seconds before rotating.`,
        primaryAgent: round.players.find((p) => p.team === 'c9')?.agent ?? 'Omen / Initiator',
      },
      economyRiskCall: {
        title: 'Economy & Risk Call',
        buyDirective: `${round.buyTypeC9} (${round.c9BankAvg.toLocaleString()} avg creds)`,
        ultDelta: `${scenario.opponentTag} Avg Bank ${round.oppBankAvg.toLocaleString()} · ${round.buyTypeOpp}`,
        riskLevel: matchedPlayer.aggressionIndex > 80 ? 'High' : 'Moderate',
        rationale: `Allowing ${matchedPlayer.ign} an untraded opening duel flips round win probability by -24%. Trade spacing is mandatory.`,
      },
      teamCallout30s: {
        title: '30-Sec Team Callout',
        durationLabel: 'IGL Timeout Script',
        script: `"Watch ${matchedPlayer.ign} on ${matchedPlayer.openingAngle}. Do not dry peek her early—${matchedPlayer.counterPlayRule} Play two together for the instant trade and keep our retake utility intact."`,
      },
    };
  }

  // Scenario-tailored intelligence
  if (scenario.mapId === 'ascent') {
    if (isEcoQuery) {
      return {
        threatPattern: {
          title: 'SR Eco B-Main Stack & Stinger Rush',
          callout: 'B Main / Market Stairs',
          confidence: '42% Eco Trigger',
          summary:
            'After losing gun rounds, Shopify Rebellion stacks 4 players B Lobby with Stingers and Sheriffs while Killjoy lurks Mid Link.',
          keyTrigger: 'Early B Market smoke paired with immediate KAY/O flash through B Garage.',
        },
        counterSetup: {
          title: 'Anti-Eco Long Spacing Crossfire',
          positioning: 'Jett holds long B Boat angle with Operator/Vandal; Killjoy anchors back site behind Double Nanoswarms.',
          utilityTiming: 'Drop B Main smoke at 1:36, trigger first Nanoswarm on B Lane contact, keep Market Alarmbot active.',
          primaryAgent: 'Killjoy & Omen',
        },
        economyRiskCall: {
          title: 'Economy & Risk Call',
          buyDirective: 'Full Buy · Zero Close-Range Peeks',
          ultDelta: 'C9 +3,150 Credit Lead',
          riskLevel: 'Low',
          rationale:
            'The only loss condition vs SR eco is donating rifles inside B Garage. Keep duels beyond 22 meters.',
        },
        teamCallout30s: {
          title: '30-Sec Team Callout',
          durationLabel: 'IGL Timeout Script',
          script:
            '"They are on Sheriffs and Stingers—do NOT walk into B Garage. Vanity smokes B Main off barrier, Moose pops swarms on lane entry, Oxy holds long from Boat. Zero close peeks, play for trades and keep rifles safe."',
        },
      };
    }

    if (isOpQuery) {
      return {
        threatPattern: {
          title: 'Mid Top Jump-Peek & Catwalk Crunch',
          callout: 'Top Mid -> Catwalk',
          confidence: '88% Duel Frequency',
          summary:
            'florescent contests Top Mid or scales Catwalk behind Omen smoke at 1:24 while KAY/O preps pop-flash over Mid Box.',
          keyTrigger: 'Omen drops Catwalk door smoke 3 seconds before Jett updrafts onto A Generator.',
        },
        counterSetup: {
          title: 'Passive Market Cross + Anti-Flash',
          positioning: 'Avoid dry-peeking Mid Top at 1:32. Hold passive Market Arch one-way with Omen + Jett off-angle.',
          utilityTiming: 'Fire Omen Paranoia straight down Catwalk 1.5s after SR A-Door smoke blooms.',
          primaryAgent: 'Omen & Jett',
        },
        economyRiskCall: {
          title: 'Economy & Risk Call',
          buyDirective: 'Full Buy + Operator on Jett',
          ultDelta: 'Even Rifle Economy (4,350 vs 4,100)',
          riskLevel: 'Moderate',
          rationale:
            'Investing Operator Mid Top is high reward if supported by Sova/KAY/O flash; solo dry peeking risks giving SR a free Op.',
        },
        teamCallout30s: {
          title: '30-Sec Team Callout',
          durationLabel: 'IGL Timeout Script',
          script:
            '"No dry duels Top Mid. Vanity sets Market one-way, Oxy falls passive to Heaven/Arch on contact. The second their Tree smoke lands, Vanity blinds straight down Catwalk and Xeppaa flashes A Door to shut down florescent."',
        },
      };
    }

    return {
      threatPattern: {
        title: 'Mid-to-A Tree Split Execute',
        callout: 'A Main + A Tree Crunch',
        confidence: '64% Late-Round Split',
        summary:
          'SR drills A Backwall Sova recon at 1:34, smokes A Door + Heaven, then pinches A Site from Catwalk and A Main simultaneously.',
        keyTrigger: 'Sova Drone clears A Main cubby right as KAY/O suppresses Tree.',
      },
      counterSetup: {
        title: 'Tree Counter-Paranoia & Heaven Anchor',
        positioning: 'Stack KAY/O anti-flash in Tree with Sova anchored Hell/Dice and Jett playing Heaven rotate.',
        utilityTiming: 'Shoot A Backwall dart immediately, then send Omen Paranoia down Catwalk as A Door smoke lands.',
        primaryAgent: 'Omen & KAY/O',
      },
      economyRiskCall: {
        title: 'Economy & Risk Call',
        buyDirective: 'Full Buy · Maintain 2 Retake Smokes',
        ultDelta: 'Round 14 Swing · 7–6 Lead',
        riskLevel: 'Moderate',
        rationale:
          'Winning Round 14 breaks SR bonus momentum and forces them onto Stinger/Sheriff eco in Round 15.',
      },
      teamCallout30s: {
        title: '30-Sec Team Callout',
        durationLabel: 'IGL Timeout Script',
        script:
          '"Expect the A Tree crunch off Sova dart. Runi breaks recon instantly, Xeppaa plays anti-flash in Tree, and Vanity holds Paranoia for Catwalk stairs. Moose keeps Market Alarmbot up for noia’s late flank—hold site first, retake together if needed."',
      },
    };
  }

  if (scenario.mapId === 'haven') {
    if (isOpQuery) {
      return {
        threatPattern: {
          title: 'C-Long Operator Lockdown & Fast CT Rotate',
          callout: 'C Long -> A Heaven',
          confidence: '71% Op Opening Bias',
          summary:
            'G2 mary posts Operator on C Long box at barrier drop and sprints CT toward A only after Astra confirms silence.',
          keyTrigger: 'Petra Sova dart on Garage doors triggers mary’s early rotation window (~11.4s).',
        },
        counterSetup: {
          title: 'C-Long Utility Bait into A-Short Hit',
          positioning: 'Stage 4 C9 players A Lobby/Short while Sova fires C Long recon + Astra drops fake C Long star smoke.',
          utilityTiming: 'Trigger C Long fake at 1:35, wait 3 seconds for Breach to burn A Lobby stun, then hit A Short.',
          primaryAgent: 'Sova & Astra',
        },
        economyRiskCall: {
          title: 'Economy & Risk Call',
          buyDirective: 'Full Buy · Save 1 Astra Star for Post-Plant',
          ultDelta: '9–9 Tied · High Value Op Denial',
          riskLevel: 'Moderate',
          rationale:
            'Forcing mary to retake A with an Operator against Breach Aftershock + Astra Gravity Well yields a 68% C9 conversion.',
        },
        teamCallout30s: {
          title: '30-Sec Team Callout',
          durationLabel: 'IGL Timeout Script',
          script:
            '"Bob darts C Long and Mel fakes the C smoke to pin mary’s Op. Four of us stay silent A Lobby, bait mimi’s Breach stun, then explode A Short off Alexis’s flash. Katsumi walks Mid Grass at 0:42 to catch their B-to-A rotate."',
        },
      };
    }

    if (isLurkQuery) {
      return {
        threatPattern: {
          title: 'Solo Astra B-Site Anchor & Garage Gap',
          callout: 'B Site / Mid Window',
          confidence: '24% B Stack Rate',
          summary:
            'G2 leaves Astra solo on B Site with stars split across A and C, creating a 6-second rotation gap through Mid Window.',
          keyTrigger: 'Breach + Killjoy over-commit utility on A Lobby reclear.',
        },
        counterSetup: {
          title: 'Mid-Window Pinch & B Split',
          positioning: 'Killjoy holds Mid Grass walk-up while Jett + Breach pressure A Short then pivot through Window.',
          utilityTiming: 'Smoke B Gong and C Link simultaneously at 0:48 as Killjoy cuts Defender Spawn.',
          primaryAgent: 'Killjoy & Jett',
        },
        economyRiskCall: {
          title: 'Economy & Risk Call',
          buyDirective: 'Full Buy · Exploit Low B Presence',
          ultDelta: 'Even Credits · Safe Bomb Plant',
          riskLevel: 'Low',
          rationale:
            'Punishing G2’s solo B anchor forces G2 into awkward 4v5 retakes without Breach utility.',
        },
        teamCallout30s: {
          title: '30-Sec Team Callout',
          durationLabel: 'IGL Timeout Script',
          script:
            '"G2 is leaving glace solo on B whenever we show A Lobby presence. Let’s make noise A Long, wait for mimi’s Breach stun, then fast-pivot Mid Window to B. Katsumi cuts Spawn rotate."',
        },
      };
    }

    return {
      threatPattern: {
        title: 'A-Lobby Reclear & C-Retake Flood',
        callout: 'A Short / Sewer + C Long',
        confidence: '78% Op + Breach Combo',
        summary:
          'G2 Gozen opens with Breach Fault Line down A Lobby at 1:28 while mary holds C Long Operator.',
        keyTrigger: 'Early A Lobby contact pulls Petra from Garage to Spawn.',
      },
      counterSetup: {
        title: 'Staggered A-Short Execute + Mid Grass Lurk',
        positioning: 'Hold A Lobby steps passively until 1:25, bait out Breach stun, then scale A Short behind Astra Gravity Well on Hell.',
        utilityTiming: 'Breach flashes A Heaven/Hell at 0:48 while Sova Drones Sewer.',
        primaryAgent: 'Breach & Jett',
      },
      economyRiskCall: {
        title: 'Economy & Risk Call',
        buyDirective: 'Full Buy (4,800 avg)',
        ultDelta: '9–9 Overtime-Pace Swing Round',
        riskLevel: 'Moderate',
        rationale:
          'Avoid giving mary free opening picks on C Long; force G2 to retake A Site through smokes.',
      },
      teamCallout30s: {
        title: '30-Sec Team Callout',
        durationLabel: 'IGL Timeout Script',
        script:
          '"Wait out mimi’s Breach stun A Lobby at 1:28, fake C Long with Sova dart + Astra star, then hit A Short hard. Mel pulls Hell with Gravity Well, Jazzy dashes Default, Katsumi pinches from Mid Grass."',
      },
    };
  }

  // Lotus scenario
  if (isLurkQuery) {
    return {
      threatPattern: {
        title: 'Viper C-Mound Solo Orb & Late C-Link Cut',
        callout: 'C Mound / C Link',
        confidence: '62% Solo Lurk Rate',
        summary:
          'isaa throws C Mound poison orb early to bait C9 utility, then walks quietly to cut C-to-B rotations during B Pillars hits.',
        keyTrigger: 'Solo Viper orb pops on C Mound with zero accompanying Fade Haunt or Raze satchel.',
      },
      counterSetup: {
        title: 'Single-Anchor Discipline on C Site',
        positioning: 'Keep Killjoy passive on C Waterfall while Viper rotates fast to B Upper only after 2+ enemies are spotted A/B.',
        utilityTiming: 'Do not spend Killjoy Nanoswarms on C Mound orb alone; verify footsteps first.',
        primaryAgent: 'Killjoy & Viper',
      },
      economyRiskCall: {
        title: 'Economy & Risk Call',
        buyDirective: 'Full Buy · Preserve C Utility',
        ultDelta: '5–6 · Half-End Economy Crucial',
        riskLevel: 'Low',
        rationale:
          'Over-rotating off isaa’s solo orb hands TL free B Pillars plants. Disciplined info saves the half.',
      },
      teamCallout30s: {
        title: '30-Sec Team Callout',
        durationLabel: 'IGL Timeout Script',
        script:
          '"isaa loves throwing solo C Mound orb while the pack hits A or B. Moose stays disciplined C Waterfall until we confirm spike or two rifles—Runi rotates B Upper with Snakebite ready for default plant."',
        },
    };
  }

  return {
    threatPattern: {
      title: 'A-Rubble Flood into B Rotating Door Pinch',
      callout: 'A Rubble -> B Pillars',
      confidence: '79% Opener + 58% Door Pivot',
      summary:
        'TL Brazil opens with bstrdd Paint Shells + daiki Fade Haunt on A Rubble at 1:38, then flips the A-to-B Rotating Door at 0:55.',
      keyTrigger: 'Rotating Door activation sound 15–25s after A Rubble utility dump.',
    },
    counterSetup: {
      title: 'Deep A-Stairs Give + B Door Paranoia Trap',
      positioning: 'Concede front A Rubble for 6s to dodge Raze nade; anchor Omen B Pillars with Paranoia aimed at Rotating Door exit.',
      utilityTiming: 'Trigger Omen Paranoia + Fade Seize on B Door exit the instant the wheel spins.',
      primaryAgent: 'Omen & Raze',
    },
    economyRiskCall: {
      title: 'Economy & Risk Call',
      buyDirective: 'Full Buy · Avoid Front Rubble Fight',
      ultDelta: '5–6 Deficit · Round 11 Pivot',
      riskLevel: 'High',
      rationale:
        'Fighting front A Rubble into Raze Paint Shells + Fade Haunt loses 72% of opening duels. Give space, win the B Door pinch.',
    },
    teamCallout30s: {
      title: '30-Sec Team Callout',
      durationLabel: 'IGL Timeout Script',
      script:
        '"Give front A Rubble to dodge bstrdd’s nade and Fade Haunt—Oxy plays back A Stairs. The moment A Rotating Door spins, Vanity blinds the door exit, Xeppaa drops Seize on B Pillars, and Runi snakebites B default."',
    },
  };
}

function tryEvaluateMathExpression(query: string): string | null {
  const pctMatch = query.match(/(\d+(?:\.\d+)?)\s*%\s*(?:of|ka|of)?\s*(\d+(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2]);
    const result = Number(((pct / 100) * base).toFixed(4));
    return `${pct}% of ${base} = **${result}** (Remaining: ${Number((base - result).toFixed(4))})`;
  }

  const exprMatch = query.match(/(-?\d+(?:\.\d+)?)\s*([+\-*/x×÷])\s*(-?\d+(?:\.\d+)?)/);
  if (exprMatch) {
    const a = Number(exprMatch[1]);
    const op = exprMatch[2];
    const b = Number(exprMatch[3]);
    let ans: number | null = null;
    if (op === '+') ans = a + b;
    else if (op === '-') ans = a - b;
    else if (op === '*' || op === 'x' || op === '×') ans = a * b;
    else if ((op === '/' || op === '÷') && b !== 0) ans = a / b;
    if (ans !== null) {
      return `${a} ${op} ${b} = **${Number(ans.toFixed(4))}**`;
    }
  }
  return null;
}

export function solveUniversalLocal(
  query: string,
  scenario: MatchScenario,
  round: RoundSimData,
  trainedRules: TrainingRule[]
): string {
  const mathAnswer = tryEvaluateMathExpression(query);
  const matched = findMatchingTrainedRule(query, trainedRules);

  if (mathAnswer && matched) {
    return [
      `### Direct Calculation & Trained Rule (${matched.domain})`,
      `**Computed Result:** ${mathAnswer}`,
      '',
      `### Matched Training Protocol (${matched.trigger})`,
      matched.instruction,
      `> **Applied Example:** ${matched.exampleAnswer}`,
    ].join('\n');
  }

  if (mathAnswer) {
    return [
      '### Quantitative Calculation (Instant Math Solver)',
      `**Result:** ${mathAnswer}`,
      '',
      '### Context Verification',
      `1. **Match Reference:** ${scenario.mapName} Round ${round.roundNumber} (C9 Avg Bank: ${round.c9BankAvg} vs Opp: ${round.oppBankAvg}).`,
      '2. **Engine Mode:** Solved deterministically with zero API key required.',
    ].join('\n');
  }

  if (matched) {
    return [
      `### Root Diagnosis (${matched.domain})`,
      matched.instruction,
      '',
      '### Step-by-Step Solution',
      `1. **Trigger Matched:** ${matched.trigger}`,
      `2. **Actionable Protocol:** ${matched.exampleAnswer}`,
      `3. **Match Context (${scenario.mapName} R${round.roundNumber}):** C9 ${round.buyTypeC9} (${round.c9BankAvg} creds) vs ${scenario.opponentTag} ${round.buyTypeOpp}.`,
      '',
      '*Switch to **Live Gemini** when your API quota is available for open-web Google Search grounded reasoning.*',
    ].join('\n');
  }

  const briefing = generateJarvisBriefing({
    scenario,
    round,
    query,
    trainedRules,
  });

  return [
    `### Tactical & Analytical Resolution (${scenario.mapName} R${round.roundNumber})`,
    `**Pattern Detected:** ${briefing.threatPattern.title} — ${briefing.threatPattern.summary}`,
    '',
    '### Actionable Solution',
    `1. **Setup:** ${briefing.counterSetup.positioning}`,
    `2. **Timing:** ${briefing.counterSetup.utilityTiming}`,
    `3. **Risk & Economy:** ${briefing.economyRiskCall.buyDirective} — ${briefing.economyRiskCall.rationale}`,
    '',
    `> **30s Callout:** ${briefing.teamCallout30s.script}`,
    '',
    '*Tip: Add custom rules inside **Train AI** to teach Instant Mode new domain workflows, or switch to **Live Gemini** for open-ended web-grounded answers.*',
  ].join('\n');
}

export interface BenchmarkResult {
  passed: number;
  total: number;
  scorePct: number;
  details: { id: string; domain: string; matchedRuleId: string; passed: boolean }[];
}

export function evaluateTrainingCorpus(rules: TrainingRule[]): BenchmarkResult {
  const details = AI_BENCHMARK_CASES.map((bm) => {
    const matched = findMatchingTrainedRule(bm.query, rules);
    const haystack = matched
      ? `${matched.instruction} ${matched.exampleAnswer} ${matched.trigger}`.toLowerCase()
      : '';
    const hits = bm.expectedKeywords.filter((kw) => haystack.includes(kw.toLowerCase()));
    const passed = Boolean(matched && hits.length >= 2);
    return {
      id: bm.id,
      domain: bm.domain,
      matchedRuleId: matched?.id ?? 'none',
      passed,
    };
  });

  const passedCount = details.filter((d) => d.passed).length;
  return {
    passed: passedCount,
    total: details.length,
    scorePct: Math.round((passedCount / Math.max(1, details.length)) * 100),
    details,
  };
}
