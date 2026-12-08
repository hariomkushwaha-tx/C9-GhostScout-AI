import {
  JarvisCardSet,
  MatchScenario,
  OperatorPlaybookCard,
  RoundSimData,
  SkillLens,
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

function evaluateSafeMathExpression(raw: string): number | null {
  const cleaned = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '')
    .replace(/\bsqrt\s*\(/gi, 's(')
    .trim();

  if (!/^[0-9+\-*/^().\ss]+$/.test(cleaned) || !/\d/.test(cleaned)) {
    return null;
  }

  let idx = 0;
  const skipWs = () => {
    while (idx < cleaned.length && cleaned[idx] === ' ') idx += 1;
  };

  const parseExpr = (): number => {
    let val = parseTerm();
    while (true) {
      skipWs();
      if (cleaned[idx] === '+') {
        idx += 1;
        val += parseTerm();
      } else if (cleaned[idx] === '-') {
        idx += 1;
        val -= parseTerm();
      } else {
        break;
      }
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parsePower();
    while (true) {
      skipWs();
      if (cleaned[idx] === '*') {
        idx += 1;
        val *= parsePower();
      } else if (cleaned[idx] === '/') {
        idx += 1;
        const denom = parsePower();
        if (denom === 0) throw new Error('Division by zero');
        val /= denom;
      } else {
        break;
      }
    }
    return val;
  };

  const parsePower = (): number => {
    const base = parseFactor();
    skipWs();
    if (cleaned[idx] === '^') {
      idx += 1;
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseFactor = (): number => {
    skipWs();
    if (cleaned[idx] === '+') {
      idx += 1;
      return parseFactor();
    }
    if (cleaned[idx] === '-') {
      idx += 1;
      return -parseFactor();
    }
    if (cleaned[idx] === 's' && cleaned[idx + 1] === '(') {
      idx += 2;
      const inner = parseExpr();
      skipWs();
      if (cleaned[idx] !== ')') throw new Error('Missing )');
      idx += 1;
      if (inner < 0) throw new Error('Negative sqrt');
      return Math.sqrt(inner);
    }
    if (cleaned[idx] === '(') {
      idx += 1;
      const inner = parseExpr();
      skipWs();
      if (cleaned[idx] !== ')') throw new Error('Missing )');
      idx += 1;
      return inner;
    }
    const start = idx;
    while (idx < cleaned.length && /[0-9.]/.test(cleaned[idx])) {
      idx += 1;
    }
    if (start === idx) throw new Error('Unexpected token');
    const num = Number(cleaned.slice(start, idx));
    if (!Number.isFinite(num)) throw new Error('NaN');
    return num;
  };

  try {
    const res = parseExpr();
    skipWs();
    if (idx !== cleaned.length || !Number.isFinite(res)) return null;
    return Number(res.toFixed(6));
  } catch {
    return null;
  }
}

function trySolveStructuredMath(query: string): string | null {
  const normalized = query.replace(/²/g, '^2').replace(/−/g, '-').replace(/₹|,/g, '');

  // 1. Quadratic equation: ax^2 + bx + c = 0
  const quadMatch = normalized.match(
    /([+-]?\s*\d*(?:\.\d+)?)x\^2\s*([+-]\s*\d*(?:\.\d+)?)?x?\s*([+-]\s*\d+(?:\.\d+)?)?\s*=\s*([+-]?\s*\d+(?:\.\d+)?)/i
  );
  if (quadMatch) {
    const parseCoeff = (raw: string | undefined, defaultIfEmpty: number) => {
      if (!raw) return 0;
      const s = raw.replace(/\s+/g, '');
      if (s === '' || s === '+') return defaultIfEmpty;
      if (s === '-') return -defaultIfEmpty;
      return Number(s);
    };
    const a = parseCoeff(quadMatch[1], 1);
    const hasLinear = /x\^2.*x(?!\^)/i.test(normalized);
    const b = hasLinear ? parseCoeff(quadMatch[2], 1) : 0;
    const cRaw = hasLinear ? quadMatch[3] : quadMatch[2];
    const rhs = Number((quadMatch[4] || '0').replace(/\s+/g, ''));
    const c = (cRaw ? Number(cRaw.replace(/\s+/g, '')) : 0) - rhs;

    if (a !== 0 && Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c)) {
      const disc = b * b - 4 * a * c;
      const twoA = 2 * a;
      if (disc >= 0) {
        const sqrtD = Math.sqrt(disc);
        const r1 = Number(((-b + sqrtD) / twoA).toFixed(4));
        const r2 = Number(((-b - sqrtD) / twoA).toFixed(4));
        const check1 = Number((a * r1 * r1 + b * r1 + c).toFixed(4));
        const check2 = Number((a * r2 * r2 + b * r2 + c).toFixed(4));
        return [
          '### Step-by-Step Quadratic Solution',
          `Equation: \`${a}x² ${b >= 0 ? '+' : '-'} ${Math.abs(b)}x ${c >= 0 ? '+' : '-'} ${Math.abs(c)} = 0\``,
          '',
          `1. **Coefficients:** \`a = ${a}\`, \`b = ${b}\`, \`c = ${c}\``,
          `2. **Discriminant:** \`Δ = b² - 4ac = (${b})² - 4(${a})(${c}) = ${Number(disc.toFixed(4))}\``,
          `3. **Quadratic Formula:** \`x = (-b ± √Δ) / (2a) = (${-b} ± ${Number(sqrtD.toFixed(4))}) / ${twoA}\``,
          `4. **Roots:** **x₁ = ${r1}** and **x₂ = ${r2}**`,
          `5. **Verification:** \`f(${r1}) = ${check1}\`, \`f(${r2}) = ${check2}\` (both equal 0)`,
        ].join('\n');
      }
      const realPart = Number((-b / twoA).toFixed(4));
      const imagPart = Number((Math.sqrt(-disc) / Math.abs(twoA)).toFixed(4));
      return [
        '### Step-by-Step Quadratic Solution (Complex Roots)',
        `1. **Coefficients:** \`a = ${a}\`, \`b = ${b}\`, \`c = ${c}\``,
        `2. **Discriminant:** \`Δ = ${Number(disc.toFixed(4))} < 0\``,
        `3. **Roots:** **x = ${realPart} ± ${imagPart}i**`,
      ].join('\n');
    }
  }

  // 2. Compound Interest detector
  const ciMatch = normalized.match(
    /compound interest.*?(\d+(?:\.\d+)?).*?(\d+(?:\.\d+)?)\s*%.*?(\d+(?:\.\d+)?)\s*(?:year|yr)/i
  );
  if (ciMatch) {
    const p = Number(ciMatch[1]);
    const r = Number(ciMatch[2]);
    const t = Math.min(20, Math.max(1, Math.round(Number(ciMatch[3]))));
    const amount = p * Math.pow(1 + r / 100, t);
    const interest = amount - p;
    const rows = Array.from({ length: t }, (_, i) => {
      const yr = i + 1;
      const yrAmt = p * Math.pow(1 + r / 100, yr);
      const prevAmt = p * Math.pow(1 + r / 100, yr - 1);
      return `| Year ${yr} | ₹${prevAmt.toFixed(2)} | ₹${(yrAmt - prevAmt).toFixed(2)} | ₹${yrAmt.toFixed(2)} |`;
    });
    return [
      '### Compound Interest Breakdown',
      `**Formula:** \`A = P(1 + r/100)^t\` with \`P = ₹${p.toLocaleString()}\`, \`r = ${r}%\`, \`t = ${t} years\``,
      '',
      '| Period | Opening Balance | Interest Earned | Closing Balance |',
      '| --- | --- | --- | --- |',
      ...rows,
      '',
      `- **Final Amount:** **₹${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}**`,
      `- **Total Compound Interest:** **₹${interest.toLocaleString(undefined, { maximumFractionDigits: 2 })}**`,
    ].join('\n');
  }

  // 3. Percentage expression: X% of Y
  const pctMatch = normalized.match(/(\d+(?:\.\d+)?)\s*%\s*(?:of|ka)?\s*(\d+(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2]);
    const result = Number(((pct / 100) * base).toFixed(4));
    return [
      '### Percentage Calculation',
      `**${pct}% of ${base}** = \`(${pct} / 100) × ${base}\` = **${result}**`,
      `- Remainder after deducting ${pct}%: **${Number((base - result).toFixed(4))}**`,
      `- Added total (${base} + ${pct}%): **${Number((base + result).toFixed(4))}**`,
    ].join('\n');
  }

  // 4. General safe arithmetic expression (supports parentheses, ^, sqrt, +, -, *, /)
  const candidateExpr = normalized
    .replace(/^(calculate|solve|eval|what is|kitna hoga)\s+/i, '')
    .replace(/[=?]+$/g, '')
    .trim();
  if (/[\d)]/.test(candidateExpr) && /[+\-*/^]|sqrt/i.test(candidateExpr)) {
    const val = evaluateSafeMathExpression(candidateExpr);
    if (val !== null) {
      return [
        '### Exact Math Solver',
        `**Expression:** \`${candidateExpr}\``,
        `**Answer:** **${val}**`,
      ].join('\n');
    }
  }

  return null;
}

function trySolveKnowledgePlaybook(
  query: string,
  scenario: MatchScenario,
  hindi: boolean
): string | null {
  const q = query.toLowerCase();

  // Map Veto Strategy Table (uses real live scenario veto pool!)
  if (/\b(veto|bo3|map pool|pick.*ban|ban.*pick)\b/i.test(q) && scenario.mapVetoPool?.length) {
    const rows = scenario.mapVetoPool.map((m) => {
      const delta = m.c9WinPct - m.oppWinPct;
      return `| ${m.map} | ${m.c9WinPct}% | ${m.oppWinPct}% | ${delta >= 0 ? '+' : ''}${delta}% | **${m.recommendation}** |`;
    });
    return [
      `### BO3 Map Veto Matrix · ${scenario.title}`,
      '| Map | C9 Win % | Opp Win % | Net Delta | Directive |',
      '| --- | --- | --- | --- | --- |',
      ...rows,
      '',
      '**Execution Summary:** Ban negative-delta comfort maps first, lock C9 highest-delta map as Pick 1, and float balanced decider.',
    ].join('\n');
  }

  // FastAPI async route
  if (/fastapi/i.test(q)) {
    return [
      '### Production FastAPI Async Route with Retry & Error Handling',
      '```python',
      'from fastapi import FastAPI, HTTPException',
      'import httpx',
      '',
      'app = FastAPI()',
      '',
      '@app.get("/api/match/{match_id}")',
      'async def get_match_state(match_id: str):',
      '    try:',
      '        async with httpx.AsyncClient(timeout=8.0) as client:',
      '            res = await client.get(f"https://api.example.com/matches/{match_id}")',
      '            res.raise_for_status()',
      '            return {"ok": True, "data": res.json()}',
      '    except httpx.TimeoutException:',
      '        raise HTTPException(status_code=504, detail="Upstream telemetry timed out")',
      '    except httpx.HTTPStatusError as exc:',
      '        raise HTTPException(status_code=exc.response.status_code, detail="Upstream API error")',
      '```',
    ].join('\n');
  }

  // React stale closure in setInterval
  if (/stale closure|setinterval/i.test(q)) {
    return [
      '### Fixing React Stale Closure inside `setInterval`',
      '**Root Cause:** Passing `count` directly inside `useEffect(..., [])` captures the initial `0` forever.',
      '',
      '```tsx',
      'useEffect(() => {',
      '  const id = window.setInterval(() => {',
      '    // Functional updater always reads the latest React state',
      '    setCount((prev) => prev + 1);',
      '  }, 1000);',
      '  return () => window.clearInterval(id);',
      '}, []);',
      '```',
      '',
      'For side effects reading non-state values (like props or callbacks), store the latest value in a `useRef` synchronized on render.',
    ].join('\n');
  }

  // SQL composite indexing
  if (/sql.*index|composite index|optimize sql/i.test(q)) {
    return [
      '### SQL Composite Indexing for Sub-10ms Queries',
      'Follow the **Equality -> Range -> Sort (ERS)** column order rule:',
      '',
      '```sql',
      '-- Query: WHERE team_id = $1 AND status = $2 ORDER BY created_at DESC LIMIT 25',
      'CREATE INDEX CONCURRENTLY idx_matches_team_status_created',
      'ON matches (team_id, status, created_at DESC);',
      '',
      'EXPLAIN (ANALYZE, BUFFERS)',
      'SELECT id, map_name, created_at',
      'FROM matches',
      'WHERE team_id = 9 AND status = \'live\'',
      'ORDER BY created_at DESC LIMIT 25;',
      '```',
    ].join('\n');
  }

  // TypeScript debounce + retry fetch
  if (/debounce.*retry|retry.*fetch|typescript.*fetch/i.test(q)) {
    return [
      '### TypeScript Debounce + Exponential Retry Fetch Helper',
      '```ts',
      'export async function fetchWithRetry<T>(url: string, retries = 2, delayMs = 400): Promise<T> {',
      '  for (let i = 0; i <= retries; i += 1) {',
      '    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });',
      '    if (res.ok) return (await res.json()) as T;',
      '    if (res.status < 500 || i === retries) throw new Error(`HTTP ${res.status}`);',
      '    await new Promise((r) => setTimeout(r, delayMs * (i + 1)));',
      '  }',
      '  throw new Error("Unreachable");',
      '}',
      '```',
    ].join('\n');
  }

  // Bayes Theorem
  if (/bayes/i.test(q)) {
    return [
      '### Bayes Theorem Explained with Concrete Math',
      '**Formula:** `P(A | B) = [P(B | A) × P(A)] / P(B)`',
      '',
      '**Real Example (VCT Site Read):**',
      '- Prior probability opponent hits **A Site**: `P(A) = 0.40`',
      '- Probability Sova darts A Main given A hit: `P(Dart | A) = 0.85`',
      '- False-alarm dart rate on B hits: `P(Dart | B) = 0.15`',
      '- Total dart rate: `P(Dart) = (0.85 × 0.40) + (0.15 × 0.60) = 0.43`',
      '- **Updated Confidence:** `P(A | Dart) = (0.85 × 0.40) / 0.43 =` **79.1%**',
    ].join('\n');
  }

  // Newton's 3 laws
  if (/newton/i.test(q)) {
    return hindi
      ? [
          '### Newton के 3 Laws of Motion (Hinglish Revision)',
          '1. **First Law (Inertia):** कोई चीज़ रुकी है तो रुकी रहेगी और चल रही है तो चलती रहेगी जब तक बाहर से कोई force न लगे (जैसे bus के अचानक रुकने पर आगे झुकना)।',
          '2. **Second Law (`F = m × a`):** जितना ज़्यादा mass या acceleration चाहिए, उतना ज़्यादा force लगेगा।',
          '3. **Third Law (Action–Reaction):** हर action के बराबर और उल्टा reaction होता है (जैसे rocket का नीचे धुआँ फेंकना और ऊपर उड़ना)।',
        ].join('\n')
      : [
          '### Newton’s 3 Laws of Motion',
          '1. **Inertia:** An object maintains rest or uniform motion unless acted on by a net external force.',
          '2. **Force (`F = m·a`):** Net force equals mass times acceleration.',
          '3. **Action–Reaction:** Every force exerts an equal and opposite reaction force.',
        ].join('\n');
  }

  // AI agents vs chatbots
  if (/ai agents? vs chatbots?/i.test(q)) {
    return [
      '### AI Agents vs Chatbots — Clear Comparison',
      '| Dimension | Traditional Chatbot | Frontier AI Agent (like GhostScout) |',
      '| --- | --- | --- |',
      '| **Workflow** | Single-turn Q&A replies | Multi-step planning + tool execution |',
      '| **Data Access** | Static training text | Live telemetry, Python parsers, Web Search, URLs |',
      '| **Actions** | Text only | Pins map counters, runs simulations, triggers timers |',
      '',
      hindi
        ? '**सरल शब्दों में:** Chatbot सिर्फ़ जवाब लिखता है, जबकि AI Agent डेटा पढ़कर सही tool चुनता है और असली action भी execute करता है।'
        : '**In short:** Chatbots answer questions; Agents reason, invoke tools, and drive real system actions.',
    ].join('\n');
  }

  // 7-day productivity table
  if (/7-day|timetable|study plan/i.test(q)) {
    return [
      '### 7-Day High-Focus Productivity & Study Timetable',
      '| Day | Morning Deep Work (2h) | Afternoon Build / Practice (2h) | Evening Review (45m) |',
      '| --- | --- | --- | --- |',
      '| Mon | Core Concept / Theory | 3 Coding / Problem Drills | Flashcards & Error Log |',
      '| Tue | System Design / Math | Timed Practice Set | Weak-Topic Fix |',
      '| Wed | Architecture & Docs | Real Project Feature | Refactor & Clean Notes |',
      '| Thu | Mock Test / Challenge | Debug & Optimize | Metrics Check |',
      '| Fri | Deep Reading + Summary | End-to-End Integration | Demo Rehearsal |',
      '| Sat | Full Timed Simulation | Polish UI & Edge Cases | Peer / Self Audit |',
      '| Sun | Light Revision | Plan Next Week Goals | Full Rest & Recovery |',
    ].join('\n');
  }

  return null;
}

function isHindiOrHinglish(query: string): boolean {
  return (
    /[\u0900-\u097F]/.test(query) ||
    /\b(bhai|yaar|kya|kaise|hai|hain|karo|batao|samjhao|namaste|theek|madad|banao|dikhao)\b/i.test(
      query
    )
  );
}

export function solveUniversalLocal(
  query: string,
  scenario: MatchScenario,
  round: RoundSimData,
  trainedRules: TrainingRule[],
  skillLens: SkillLens = 'general'
): string {
  const cleaned = query.trim().toLowerCase();
  const hindi = isHindiOrHinglish(query);

  if (
    /^(hi+|hello+|hey+|namaste|hlo+|hola|kaise ho|how are you|good morning|good evening)[!.?\s]*$/i.test(
      cleaned
    ) ||
    /^(who are you|what can you do|help|tum kaun ho|aap kaun ho|kya kar sakte ho)[?!.\s]*$/i.test(
      cleaned
    )
  ) {
    if (hindi) {
      return [
        '### GhostScout AI · Instant Engine तैयार है',
        'नमस्ते! मैं **GhostScout Instant Engine** हूँ — बिना किसी server delay के तुरंत काम करता हूँ।',
        '',
        '**मैं अभी क्या-क्या तुरंत solve कर सकता हूँ:**',
        `- **VALORANT & C9 Scouting (${scenario.mapName} R${round.roundNumber}):** Counter setup, Operator angle, BO3 Map Veto table, eco calls और 30s IGL callouts।`,
        '- **Math & Equations:** Quadratic (`2x^2 - 7x + 3 = 0`), Compound Interest, Percentages और BODMAS expressions।',
        '- **Coding & Study:** FastAPI, React, SQL indexing, TypeScript retry, Bayes Theorem, 7-day plan और आपके **Train AI** rules।',
      ].join('\n');
    }

    return [
      '### GhostScout AI · Instant Engine Ready',
      'Hi! I am **GhostScout AI** running in **Instant Engine** mode (zero latency, zero quota limits).',
      '',
      '**What I solve immediately right now:**',
      `- **Tactical Scouting (${scenario.mapName} R${round.roundNumber}):** Counter setups, Op angles, BO3 map veto tables, eco calls, and 30s IGL scripts.`,
      '- **Math & Finance:** Quadratic equations (`2x^2 - 7x + 3 = 0`), compound interest, percentages, and arithmetic.',
      '- **Engineering, Study & Custom Rules:** Coding patterns, STEM concepts, study tables, or your **Train** rules. Switch to **Live AI** anytime for multimodal images & live web search.',
    ].join('\n');
  }

  const mathAnswer = trySolveStructuredMath(query);
  const matched = findMatchingTrainedRule(query, trainedRules);

  if (mathAnswer && matched) {
    return [
      mathAnswer,
      '',
      `### Matched Training Protocol (${matched.domain})`,
      matched.instruction,
      `> **Applied Example:** ${matched.exampleAnswer}`,
    ].join('\n');
  }

  if (mathAnswer) {
    return mathAnswer;
  }

  const playbookAnswer = trySolveKnowledgePlaybook(query, scenario, hindi);
  if (playbookAnswer) {
    return playbookAnswer;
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
      '*Switch to **Live AI** when Gemini servers are clear for open-web Google Search grounded reasoning.*',
    ].join('\n');
  }

  const isEsportsQuery =
    skillLens === 'esports' ||
    /\b(c9|cloud9|valorant|ascent|haven|lotus|jett|sova|omen|viper|killjoy|kayo|kay\/o|raze|breach|astra|fade|eco|op|operator|lurk|flank|retake|smoke|flash|callout|veto|grid|round|mid|site|b main|a main|c long)\b/i.test(
      query
    ) ||
    scenario.playbooks.some(
      (p) =>
        query.toLowerCase().includes(p.ign.toLowerCase()) ||
        query.toLowerCase().includes(p.agent.toLowerCase())
    );

  if (!isEsportsQuery) {
    const lensTitle =
      skillLens === 'code'
        ? 'Code & Debug'
        : skillLens === 'study'
          ? 'Study & Math'
          : skillLens === 'writing'
            ? 'Docs & Writing'
            : 'All-Purpose';

    if (hindi) {
      return [
        `### Instant Engine (${lensTitle})`,
        `यह open-ended सवाल (**"${query.slice(0, 100)}"**) generative Live AI (Gemini) से सबसे बेहतर solve होगा।`,
        '',
        '**Instant Engine में अभी तुरंत try करें:**',
        '- Math समीकरण जैसे `2x^2 - 7x + 3 = 0` या `50000 at 8% for 3 years`',
        `- **${scenario.mapName} Round ${round.roundNumber}** tactics, BO3 map veto, या opponent player counter`,
        '- या ऊपर **Live AI** पर क्लिक करके Gemini से पूरा जवाब पाएं।',
      ].join('\n');
    }

    return [
      `### Instant Engine (${lensTitle})`,
      `Your prompt **"${query.slice(0, 100)}"** needs open-ended generative AI for full custom reasoning.`,
      '',
      '**Available offline right now in Instant Engine:**',
      '- Quadratic/arithmetic math (e.g. `2x^2 - 7x + 3 = 0`, `18% of 5400`, compound interest)',
      `- Live **${scenario.mapName} R${round.roundNumber}** C9 counter strats & BO3 Map Veto table`,
      '- Custom Q&A playbooks via **Train**, or switch back to **Live AI** for full Gemini reasoning.',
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
    '*Tip: Add custom rules inside **Train** to teach Instant Engine new workflows, or switch to **Live AI** for open-ended web-grounded answers.*',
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
