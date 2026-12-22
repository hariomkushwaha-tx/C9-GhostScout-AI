import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Play,
  Timer,
  RotateCcw,
  Upload,
  Sun,
  Moon,
  ChevronRight,
  X,
} from 'lucide-react';
import {
  ChatAttachment,
  GroundingSource,
  JarvisCardSet,
  MatchScenario,
  OperatorPlaybookCard,
  ReasoningMode,
  RoundSimData,
  SkillLens,
  TacticalMessage,
  TrainingRule,
  Vec2,
} from '../types/scouting';
import { DEFAULT_TRAINING_CORPUS } from '../data/trainingCorpus';
import { generateJarvisBriefing, solveUniversalLocal } from '../engine/tacticalAi';
import { simulateRoundOutcome } from '../engine/counterSimulator';
import { TacticalChatPanel } from './TacticalChatPanel';
import { TacticalMapBoard } from './TacticalMapBoard';
import { PlaybookPanel } from './PlaybookPanel';
import { TrainAiModal } from './TrainAiModal';

interface WarRoomProps {
  scenarios: MatchScenario[];
  activeScenarioId: string;
  autoDemoTrigger: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenImport: () => void;
  onSelectScenario: (id: string) => void;
  onBackToLanding: () => void;
}

function formatClockTime(): string {
  const now = new Date();
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const WarRoom: React.FC<WarRoomProps> = ({
  scenarios,
  activeScenarioId,
  autoDemoTrigger,
  theme,
  onToggleTheme,
  onOpenImport,
  onSelectScenario,
  onBackToLanding,
}) => {
  const scenario =
    scenarios.find((s) => s.id === activeScenarioId) || scenarios[0];

  const [roundIndex, setRoundIndex] = useState(0);
  const [timelineProgress, setTimelineProgress] = useState(35);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 2>(1);
  const [focusedPlayer, setFocusedPlayer] = useState<OperatorPlaybookCard | null>(
    null
  );
  const [counterHighlightActive, setCounterHighlightActive] = useState(true);
  const [messages, setMessages] = useState<TacticalMessage[]>([]);
  const [aiMode, setAiMode] = useState<'local' | 'gemini'>('local');
  const [solverMode, setSolverMode] = useState<'tactical' | 'universal'>('tactical');
  const [reasoningMode, setReasoningMode] = useState<ReasoningMode>('fast');
  const [webSearch, setWebSearch] = useState(false);
  const [skillLens, setSkillLens] = useState<SkillLens>('general');
  const [isTrainModalOpen, setIsTrainModalOpen] = useState(false);
  const [trainedRules, setTrainedRules] = useState<TrainingRule[]>(() => {
    try {
      const saved = window.localStorage.getItem('c9-ghostscout-training-v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback ignored
    }
    return DEFAULT_TRAINING_CORPUS;
  });
  const [isQueryingAi, setIsQueryingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [lastAttempt, setLastAttempt] = useState<{
    query: string;
    attachments?: ChatAttachment[];
  } | null>(null);

  const [simMode, setSimMode] = useState<'default' | 'counter'>('default');
  const [c9PosOverrides, setC9PosOverrides] = useState<Record<string, Vec2>>({});
  const [c9BuyOverride, setC9BuyOverride] = useState<RoundSimData['buyTypeC9'] | null>(null);

  const [mobilePane, setMobilePane] = useState<'map' | 'chat' | 'playbook'>('map');
  const [tourStep, setTourStep] = useState<number | null>(null);

  const [timeoutSec, setTimeoutSec] = useState<number>(30.0);
  const [timeoutActive, setTimeoutActive] = useState(false);

  const round = scenario.rounds[roundIndex] || scenario.rounds[0];

  const simOutcome = useMemo(
    () =>
      simulateRoundOutcome({
        round,
        simMode,
        c9PosOverrides,
        c9BuyOverride,
      }),
    [round, simMode, c9PosOverrides, c9BuyOverride]
  );

  // Auto-enable Live Gemini if configured on server
  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.geminiConfigured) {
          setAiMode('gemini');
        }
      })
      .catch(() => {
        // Stay on zero-key local mode
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/workspace')
      .then((r) => r.json())
      .then((data) => {
        if (active && Array.isArray(data?.customRules) && data.customRules.length > 0) {
          setTrainedRules(data.customRules as TrainingRule[]);
        }
      })
      .catch(() => {
        // Ignore offline error
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('c9-ghostscout-training-v1', JSON.stringify(trainedRules));
    } catch {
      // Ignore storage error
    }
    fetch('/api/workspace/rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rules: trainedRules }),
    }).catch(() => {
      // Non-blocking sync
    });
  }, [trainedRules]);

  useEffect(() => {
    setRoundIndex(0);
    setFocusedPlayer(null);
    setTimelineProgress(35);
    setCounterHighlightActive(true);
    setSimMode('default');
    setC9PosOverrides({});
    setC9BuyOverride(null);
    setAiError(null);
    setLastAttempt(null);

    const firstRound = scenario.rounds[0];
    const initialPrompt = scenario.suggestedPrompts[0];
    const cards = generateJarvisBriefing({
      scenario,
      round: firstRound,
      query: initialPrompt,
      trainedRules,
    });

    setMessages([
      {
        id: `init-${scenario.id}`,
        sender: 'jarvis',
        text: `Loaded ${scenario.title} (${scenario.mapName}) · Round ${firstRound.roundNumber}`,
        timestamp: formatClockTime(),
        contextLabel: `${scenario.mapName} · R${firstRound.roundNumber}`,
        modeUsed: 'tactical',
        cards,
      },
    ]);
  }, [scenario]);

  useEffect(() => {
    if (autoDemoTrigger > 0) {
      setRoundIndex(0);
      setTimelineProgress(35);
      setCounterHighlightActive(true);
      setSimMode('default');
      setC9PosOverrides({});
      setC9BuyOverride(null);
      setIsPlaying(true);
      setMobilePane('map');
      setTourStep(1);
      setTimeoutSec(30.0);
      setTimeoutActive(true);
    }
  }, [autoDemoTrigger]);

  useEffect(() => {
    if (!isPlaying) return;
    const stepPerTick = playbackSpeed === 2 ? 1.4 : 0.75;
    const timer = window.setInterval(() => {
      setTimelineProgress((prev) =>
        prev >= 100 ? 0 : Math.min(100, prev + stepPerTick)
      );
    }, 50);
    return () => window.clearInterval(timer);
  }, [isPlaying, playbackSpeed]);

  useEffect(() => {
    if (!timeoutActive) return;
    const timer = window.setInterval(() => {
      setTimeoutSec((prev) => {
        if (prev <= 0.1) {
          setTimeoutActive(false);
          return 0;
        }
        return Number((prev - 0.1).toFixed(1));
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [timeoutActive]);

  const handleSendQuery = async (
    query: string,
    playerOverride?: OperatorPlaybookCard,
    attachments?: ChatAttachment[],
    options?: { skipUserBubble?: boolean; forceAiMode?: 'local' | 'gemini' }
  ) => {
    setAiError(null);
    if (!playerOverride) {
      setLastAttempt({ query, attachments });
    }
    const effectiveAiMode = options?.forceAiMode ?? aiMode;
    const activeSolverMode = playerOverride ? 'tactical' : solverMode;

    if (!options?.skipUserBubble) {
      const attachmentNames = attachments?.map((a) => a.name);
      const userMsg: TacticalMessage = {
        id: `u-${Date.now()}`,
        sender: 'user',
        text: query,
        timestamp: formatClockTime(),
        modeUsed: activeSolverMode,
        attachmentNames: attachmentNames && attachmentNames.length > 0 ? attachmentNames : undefined,
      };
      setMessages((prev) => [...prev, userMsg]);
    }

    if (effectiveAiMode === 'gemini') {
      setIsQueryingAi(true);
      try {
        if (activeSolverMode === 'universal') {
          const matchContext = [
            `Match: ${scenario.title} on ${scenario.mapName} Round ${round.roundNumber} (${round.c9Side})`,
            `Simulated C9 Win Prob: ${simOutcome.baselineWinPct}% -> ${simOutcome.simulatedWinPct}% (${simOutcome.verdictLabel})`,
            `Buy Tier: C9 ${simOutcome.buyTier} (${round.c9BankAvg} avg) vs ${scenario.opponentTag} ${round.buyTypeOpp} (${round.oppBankAvg} avg)`,
            `Detected Utility Collisions: ${
              simOutcome.collisions.length > 0
                ? simOutcome.collisions
                    .map((c) => `${c.utilA.callout} (${c.dangerScore}%, ${c.timingWindow})`)
                    .join('; ')
                : 'None active'
            }`,
            `Opponent Playbooks: ${scenario.playbooks
              .slice(0, 5)
              .map(
                (p) =>
                  `${p.ign} (${p.agent}, ${p.signatureWeapon}, FB ${p.firstBloodRate}, ${p.openingAngle}) -> Counter: ${p.counterPlayRule}`
              )
              .join(' | ')}`,
            scenario.mapVetoPool?.length
              ? `BO3 Veto Pool: ${scenario.mapVetoPool
                  .map((m) => `${m.map} (C9 ${m.c9WinPct}% vs Opp ${m.oppWinPct}% -> ${m.recommendation})`)
                  .join('; ')}`
              : '',
            round.recommendedCounters.length > 0
              ? `Recommended Counters: ${round.recommendedCounters
                  .map((c) => `${c.callout} [${c.agent}]: ${c.instruction}`)
                  .join('; ')}`
              : '',
          ]
            .filter(Boolean)
            .join('\n');

          const res = await fetch('/api/ai/solve-stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query,
              matchContext,
              reasoningMode,
              webSearch,
              skillLens,
              attachments: attachments?.map((a) => ({
                name: a.name,
                mimeType: a.mimeType,
                kind: a.kind,
                dataBase64: a.dataBase64,
                textContent: a.textContent,
              })),
              history: messages.slice(-6).map((m) => ({
                sender: m.sender,
                text: m.solutionMarkdown || m.text || m.cards?.teamCallout30s.script || '',
              })),
              trainedRules,
            }),
          });

          if (!res.ok || !res.body) {
            const rawText = await res.text().catch(() => '');
            let errMessage = '';
            try {
              const errJson = JSON.parse(rawText) as { error?: string };
              errMessage = errJson.error || '';
            } catch {
              if (res.status === 504 || res.status === 502 || res.status === 503) {
                errMessage =
                  'Google Gemini servers timed out or are busy (503). Tap "Retry Live AI" or click "Use Instant Engine & Answer Now" below.';
              }
            }
            setAiError(
              errMessage ||
                'Live Gemini request failed. Tap "Retry Live AI" or click "Use Instant Engine & Answer Now" below.'
            );
            setIsQueryingAi(false);
            return;
          }

          const streamMsgId = `j-${Date.now() + 1}`;
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let fullText = '';
          let appended = false;
          let sawError = false;

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n\n');
            buffer = lines.pop() ?? '';

            for (const line of lines) {
              const clean = line.replace(/^data:\s*/, '').trim();
              if (!clean) continue;
              let payload: {
                delta?: string;
                done?: boolean;
                sources?: GroundingSource[];
                model?: string;
                error?: string;
              };
              try {
                payload = JSON.parse(clean);
              } catch {
                continue;
              }
              if (payload.error) {
                sawError = true;
                setAiError(payload.error);
                break;
              }
              if (payload.delta) {
                fullText += payload.delta;
                if (!appended) {
                  appended = true;
                  setIsQueryingAi(false);
                  const initialMsg: TacticalMessage = {
                    id: streamMsgId,
                    sender: 'jarvis',
                    text: '',
                    timestamp: formatClockTime(),
                    contextLabel:
                      reasoningMode === 'deep'
                        ? 'Hydrogen Deep Think · Streaming'
                        : 'Flash Lite · Streaming',
                    modeUsed: 'universal',
                    solutionMarkdown: fullText,
                    sources: [],
                    queryForRegen: query,
                  };
                  setMessages((prev) => [...prev, initialMsg]);
                } else {
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === streamMsgId ? { ...m, solutionMarkdown: fullText } : m
                    )
                  );
                }
              }
              if (payload.done) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === streamMsgId
                      ? {
                          ...m,
                          contextLabel: payload.model || 'Flash Lite · Instant',
                          sources: payload.sources || [],
                        }
                      : m
                  )
                );
              }
            }
          }

          if (!appended && !sawError) {
            setAiError(
              'Live AI returned an empty response. Tap "Retry Live AI" or click "Use Instant Engine & Answer Now" below.'
            );
          }
          return;
        }

        const res = await fetch('/api/scout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: `${query} (Win Prob: ${simOutcome.simulatedWinPct}%, Buy: ${simOutcome.buyTier}, Crossfires: ${simOutcome.crossfireCount})`,
            scenarioTitle: scenario.title,
            mapName: scenario.mapName,
            opponentTeam: scenario.opponentTeam,
            roundNumber: round.roundNumber,
            roundHeadline: round.headline,
            roundNote: round.tacticalNote,
            buyTypeC9: simOutcome.buyTier,
            buyTypeOpp: round.buyTypeOpp,
            c9BankAvg: round.c9BankAvg,
            oppBankAvg: round.oppBankAvg,
            playbooks: scenario.playbooks,
            trainedRules,
          }),
        });

        const rawScoutText = await res.text().catch(() => '');
        let data: { cards?: JarvisCardSet; model?: string; error?: string } = {};
        try {
          data = JSON.parse(rawScoutText) as typeof data;
        } catch {
          data = {};
        }

        if (!res.ok || !data.cards) {
          setAiError(
            data.error ||
              'Google Gemini servers timed out or are busy (503). Tap "Retry Live AI" or click "Use Instant Engine & Answer Now" below.'
          );
          setIsQueryingAi(false);
          return;
        }

        const modelTag = data.model === 'gemini-4-hydrogen' ? 'Hydrogen' : 'Flash Lite';
        const jarvisMsg: TacticalMessage = {
          id: `j-${Date.now() + 1}`,
          sender: 'jarvis',
          text: '',
          timestamp: formatClockTime(),
          contextLabel: `${modelTag} · ${scenario.mapName} R${round.roundNumber}`,
          modeUsed: 'tactical',
          cards: data.cards,
        };
        setCounterHighlightActive(true);
        setMessages((prev) => [...prev, jarvisMsg]);
      } catch (err) {
        setAiError(
          err instanceof Error
            ? err.message
            : 'Network error calling AI endpoint.'
        );
      } finally {
        setIsQueryingAi(false);
      }
      return;
    }

    const isGeneralGreetingOrMath =
      /^(hi+|hello+|hey+|namaste|hlo+|hola|kaise ho|how are you|who are you|what can you do|help|tum kaun ho|aap kaun ho|kya kar sakte ho)[?!.\s]*$/i.test(
        query.trim()
      ) || /^[\d\s+\-*/^().%]+$/.test(query.trim());

    if (activeSolverMode === 'universal' || isGeneralGreetingOrMath) {
      const solutionMarkdown = solveUniversalLocal(
        query,
        scenario,
        { ...round, buyTypeC9: simOutcome.buyTier },
        trainedRules,
        isGeneralGreetingOrMath ? 'general' : skillLens
      );
      const localOmniMsg: TacticalMessage = {
        id: `j-${Date.now() + 1}`,
        sender: 'jarvis',
        text: '',
        timestamp: formatClockTime(),
        contextLabel: `Instant Engine (${trainedRules.filter((r) => r.active).length} rules)`,
        modeUsed: 'universal',
        solutionMarkdown,
        queryForRegen: query,
      };
      setMessages((prev) => [...prev, localOmniMsg]);
      return;
    }

    const cards = generateJarvisBriefing({
      scenario,
      round: { ...round, buyTypeC9: simOutcome.buyTier },
      focusedPlayer: playerOverride ?? focusedPlayer,
      query,
      trainedRules,
    });

    const jarvisMsg: TacticalMessage = {
      id: `j-${Date.now() + 1}`,
      sender: 'jarvis',
      text: '',
      timestamp: formatClockTime(),
      contextLabel: `${scenario.mapName} · R${round.roundNumber}`,
      modeUsed: 'tactical',
      cards,
    };

    setCounterHighlightActive(true);
    setMessages((prev) => [...prev, jarvisMsg]);
  };

  const handleSelectPlayer = (player: OperatorPlaybookCard) => {
    setFocusedPlayer((prev) => (prev?.id === player.id ? null : player));
  };

  const handleAskJarvisForPlayer = (player: OperatorPlaybookCard) => {
    setFocusedPlayer(player);
    setMobilePane('chat');
    handleSendQuery(
      `Analyze ${player.ign} (${player.agent}) tendencies and give counter setup`,
      player
    );
  };

  const handleMoveC9Player = (playerId: string, pos: Vec2) => {
    setC9PosOverrides((prev) => ({ ...prev, [playerId]: pos }));
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 dark:bg-[#090C11] py-4">
      <div className="mx-auto flex max-w-[1540px] flex-col gap-4 px-4 sm:px-6">
        {/* Top Unified Workspace Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131B] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 transition-colors hover:text-[#0077CC] dark:hover:text-[#38BDF8] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Overview</span>
            </button>

            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">|</span>

            <div className="flex flex-wrap items-center gap-1.5">
              {scenarios.map((sc, idx) => {
                const active = sc.id === scenario.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      onSelectScenario(sc.id);
                      setIsPlaying(true);
                    }}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#0088EE] text-white font-semibold'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {idx < 3 ? `${sc.mapName} · vs ${sc.opponentTag}` : sc.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 30-Sec VCT Timeout Clock */}
            <div className="flex items-center overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => {
                  if (timeoutSec === 0) setTimeoutSec(30.0);
                  setTimeoutActive((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:text-[#0077CC] whitespace-nowrap shrink-0"
              >
                <Timer className="h-3.5 w-3.5 text-[#0077CC] dark:text-[#38BDF8]" />
                <span>{timeoutActive ? 'Timeout' : '30s Clock'}</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    timeoutSec === 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : timeoutSec <= 10
                        ? 'text-amber-600 dark:text-amber-300'
                        : 'text-[#0077CC] dark:text-[#38BDF8]'
                  }`}
                >
                  {timeoutSec.toFixed(1)}s
                </span>
              </button>
              <button
                type="button"
                aria-label="Reset 30s timeout clock"
                onClick={() => {
                  setTimeoutActive(false);
                  setTimeoutSec(30.0);
                }}
                className="border-l border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-slate-500 hover:text-slate-950 dark:hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-[#0077CC] hover:text-[#0077CC] whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5 text-[#0077CC] dark:text-[#38BDF8]" />
              <span>Import GRID</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTimelineProgress(35);
                setSimMode('counter');
                setIsPlaying(true);
                setTourStep(3);
                setTimeoutSec(30.0);
                setTimeoutActive(true);
                handleSendQuery(
                  `Give a 30-sec timeout callout for Round ${round.roundNumber}`
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-white hover:border-[#0077CC] hover:text-[#0077CC] whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 text-[#0077CC] dark:text-[#38BDF8]" />
              <span>Run Counter Sim</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle Light or Dark theme"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 text-slate-700 dark:text-slate-200 hover:border-[#0077CC]"
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4 text-amber-300" />
              )}
            </button>
          </div>
        </div>

        {/* Guided 4-Step Tactical Walkthrough Strip */}
        {tourStep !== null && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 dark:border-sky-800/60 bg-sky-50/90 dark:bg-[#101C2C] px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-bold text-[#0077CC] dark:text-[#38BDF8]">
                Playbook Step {tourStep}/4
              </span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {tourStep === 1 &&
                  `Utility Collision Engine detected ${simOutcome.collisions.length} opponent stack(s) — look at the dashed STACK rings on the map.`}
                {tourStep === 2 &&
                  `Operator Sightline Model: ${
                    simOutcome.sniperModel
                      ? `${simOutcome.sniperModel.playerIgn} holds a ${simOutcome.sniperModel.dryPeekWinPct}% dry-peek advantage.`
                      : 'Primary choke sightline locked.'
                  }`}
                {tourStep === 3 &&
                  `C9 Counter Applied: Win probability lifted from ${simOutcome.baselineWinPct}% to ${simOutcome.simulatedWinPct}% with ${simOutcome.crossfireCount} active crossfires.`}
                {tourStep === 4 &&
                  '30-Sec Timeout Brief & Coach Dossier ready — check GhostScout AI or export from JetBrains IDE.'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const next = tourStep + 1;
                  if (next === 2) {
                    setMobilePane('map');
                    setSimMode('default');
                    setTimelineProgress(35);
                    if (scenario.playbooks[0]) setFocusedPlayer(scenario.playbooks[0]);
                    setTourStep(2);
                  } else if (next === 3) {
                    setMobilePane('map');
                    setSimMode('counter');
                    setFocusedPlayer(null);
                    setTimelineProgress(68);
                    setTourStep(3);
                  } else if (next === 4) {
                    setMobilePane('chat');
                    setTourStep(4);
                  } else {
                    setTourStep(null);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0077CC] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#0062A8]"
              >
                <span>{tourStep < 4 ? 'Next Step' : 'Finish Tour'}</span>
                <ChevronRight className="h-3 w-3" />
              </button>
              <button
                type="button"
                aria-label="Close demo tour"
                onClick={() => setTourStep(null)}
                className="p-1 text-slate-500 hover:text-slate-950 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Mobile Quick-Switch Bar */}
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131B] p-1 lg:hidden">
          {[
            { id: 'map' as const, label: '2D Map & Sim' },
            { id: 'chat' as const, label: 'GhostScout AI' },
            { id: 'playbook' as const, label: 'Veto & GRID' },
          ].map((pane) => (
            <button
              key={pane.id}
              type="button"
              onClick={() => setMobilePane(pane.id)}
              className={`rounded-lg py-2.5 text-xs font-semibold transition-colors ${
                mobilePane === pane.id
                  ? 'bg-[#0077CC] text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {pane.label}
            </button>
          ))}
        </div>

        {/* 3-Panel Studio Grid with Clean Breathing Space */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className={`${mobilePane === 'chat' ? 'block' : 'hidden'} lg:block lg:col-span-4`}>
            <TacticalChatPanel
              scenario={scenario}
              messages={messages}
              aiMode={aiMode}
              onChangeAiMode={(m) => {
                setAiMode(m);
                setAiError(null);
              }}
              solverMode={solverMode}
              onChangeSolverMode={setSolverMode}
              reasoningMode={reasoningMode}
              onChangeReasoningMode={setReasoningMode}
              webSearch={webSearch}
              onToggleWebSearch={() => setWebSearch((w) => !w)}
              skillLens={skillLens}
              onChangeSkillLens={setSkillLens}
              trainedCount={trainedRules.filter((r) => r.active).length}
              onOpenTrainAi={() => setIsTrainModalOpen(true)}
              onClearChat={() => {
                setAiError(null);
                setLastAttempt(null);
                setMessages([]);
              }}
              isQuerying={isQueryingAi}
              aiError={aiError}
              onRetryLast={
                lastAttempt
                  ? () =>
                      handleSendQuery(lastAttempt.query, undefined, lastAttempt.attachments, {
                        skipUserBubble: true,
                      })
                  : undefined
              }
              onSwitchToInstantAndSolve={() => {
                setAiMode('local');
                setAiError(null);
                if (lastAttempt) {
                  handleSendQuery(lastAttempt.query, undefined, lastAttempt.attachments, {
                    skipUserBubble: true,
                    forceAiMode: 'local',
                  });
                }
              }}
              onSendQuery={(q, atts) => handleSendQuery(q, undefined, atts)}
              counterHighlightActive={counterHighlightActive}
              onToggleCounterHighlight={() => {
                setCounterHighlightActive((prev) => {
                  const next = !prev;
                  setSimMode(next ? 'counter' : 'default');
                  return next;
                });
              }}
              onApplyCounterAndTimer={() => {
                setCounterHighlightActive(true);
                setSimMode('counter');
                setTimelineProgress(35);
                setIsPlaying(true);
                setTimeoutSec(30.0);
                setTimeoutActive(true);
                setMobilePane('map');
              }}
            />
          </div>

          <div className={`${mobilePane === 'map' ? 'block' : 'hidden'} lg:block lg:col-span-5`}>
            <TacticalMapBoard
              scenario={scenario}
              round={round}
              roundIndex={roundIndex}
              onSelectRound={(idx) => {
                setRoundIndex(idx);
                setTimelineProgress(0);
                setC9PosOverrides({});
                setC9BuyOverride(null);
              }}
              timelineProgress={timelineProgress}
              onChangeProgress={(val) => {
                setIsPlaying(false);
                setTimelineProgress(val);
              }}
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              playbackSpeed={playbackSpeed}
              onToggleSpeed={() => setPlaybackSpeed((s) => (s === 1 ? 2 : 1))}
              focusedPlayer={focusedPlayer}
              onClearFocusPlayer={() => setFocusedPlayer(null)}
              counterHighlightActive={counterHighlightActive}
              simMode={simMode}
              onChangeSimMode={(mode) => {
                setSimMode(mode);
                setCounterHighlightActive(mode === 'counter');
              }}
              simOutcome={simOutcome}
              hasOverrides={Object.keys(c9PosOverrides).length > 0}
              onMoveC9Player={handleMoveC9Player}
              onResetC9Positions={() => setC9PosOverrides({})}
            />
          </div>

          <div className={`${mobilePane === 'playbook' ? 'block' : 'hidden'} lg:block lg:col-span-3`}>
            <PlaybookPanel
              scenario={scenario}
              round={round}
              focusedPlayer={focusedPlayer}
              onSelectPlayer={handleSelectPlayer}
              onAskJarvisForPlayer={handleAskJarvisForPlayer}
              simMode={simMode}
              onChangeSimMode={(mode) => {
                setSimMode(mode);
                setCounterHighlightActive(mode === 'counter');
              }}
              c9BuyOverride={c9BuyOverride}
              onChangeBuyOverride={setC9BuyOverride}
              simOutcome={simOutcome}
            />
          </div>
        </div>
      </div>

      <TrainAiModal
        isOpen={isTrainModalOpen}
        onClose={() => setIsTrainModalOpen(false)}
        rules={trainedRules}
        onAddRule={(rule) => setTrainedRules((prev) => [rule, ...prev])}
        onToggleRule={(id) =>
          setTrainedRules((prev) =>
            prev.map((r) => (r.id === id ? { ...r, active: !r.active } : r))
          )
        }
        onDeleteRule={(id) =>
          setTrainedRules((prev) => prev.filter((r) => r.id !== id))
        }
        onResetDefaults={() => setTrainedRules(DEFAULT_TRAINING_CORPUS)}
      />
    </div>
  );
};
