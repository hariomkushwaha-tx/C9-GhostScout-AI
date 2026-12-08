import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Copy,
  Check,
  Volume2,
  VolumeX,
  MapPinned,
  AlertCircle,
  Loader2,
  Sliders,
  ExternalLink,
  Mic,
  MicOff,
  Paperclip,
  X,
  Globe,
  RotateCcw,
  RefreshCw,
  FileText,
  Play,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  ChatAttachment,
  MatchScenario,
  ReasoningMode,
  SkillLens,
  TacticalMessage,
} from '../types/scouting';
import { RichMarkdownView } from './RichMarkdownView';

interface TacticalChatPanelProps {
  scenario: MatchScenario;
  messages: TacticalMessage[];
  aiMode: 'local' | 'gemini';
  onChangeAiMode: (mode: 'local' | 'gemini') => void;
  solverMode: 'tactical' | 'universal';
  onChangeSolverMode: (mode: 'tactical' | 'universal') => void;
  reasoningMode: ReasoningMode;
  onChangeReasoningMode: (mode: ReasoningMode) => void;
  webSearch: boolean;
  onToggleWebSearch: () => void;
  skillLens: SkillLens;
  onChangeSkillLens: (lens: SkillLens) => void;
  trainedCount: number;
  onOpenTrainAi: () => void;
  onClearChat: () => void;
  isQuerying: boolean;
  aiError: string | null;
  onRetryLast?: () => void;
  onSwitchToInstantAndSolve?: () => void;
  onSendQuery: (query: string, attachments?: ChatAttachment[]) => void;
  counterHighlightActive: boolean;
  onToggleCounterHighlight: () => void;
  onApplyCounterAndTimer?: () => void;
}

const SKILL_LENSES: Array<{ id: SkillLens; label: string }> = [
  { id: 'general', label: 'All-Purpose' },
  { id: 'code', label: 'Code & Debug' },
  { id: 'study', label: 'Study & Math' },
  { id: 'writing', label: 'Docs & Write' },
  { id: 'esports', label: 'Esports C9' },
];

const LENS_PROMPTS: Record<SkillLens, string[]> = {
  general: [
    'Make a 7-day productivity & study timetable in a clean table',
    'Explain AI agents vs chatbots in simple Hindi + English',
    'Compare Python vs TypeScript for startup backends',
    'Help me plan a winning 3-minute hackathon pitch',
  ],
  code: [
    'Write a clean Python FastAPI route with async error handling',
    'Debug React stale closure inside setInterval with fix',
    'Optimize SQL query latency with composite indexing example',
    'Write a TypeScript debounce + retry fetch helper',
  ],
  study: [
    'Solve step by step: 2x² - 7x + 3 = 0 and verify roots',
    'Explain Bayes Theorem with a clear real-life example',
    'Summarize Newton’s 3 laws in Hinglish for quick revision',
    'Calculate compound interest on ₹50,000 at 8% for 3 years',
  ],
  writing: [
    'Draft a crisp email to hackathon judges summarizing our app',
    'Turn rough bullet notes into an executive product brief',
    'Rewrite my LinkedIn bio to sound sharp and senior',
    'Create a pros & cons decision table for remote vs hybrid',
  ],
  esports: [
    'How do we win eco vs full buy + counter Op Mid?',
    'C9 winning map veto strategy for BO3 vs G2 Gozen',
    'Design an anti-dash Ascent A Site crossfire timing',
    'Explain how GhostScout parses GRID telemetry in PyCharm',
  ],
};

export const TacticalChatPanel: React.FC<TacticalChatPanelProps> = ({
  scenario,
  messages,
  aiMode,
  onChangeAiMode,
  solverMode,
  onChangeSolverMode,
  reasoningMode,
  onChangeReasoningMode,
  webSearch,
  onToggleWebSearch,
  skillLens,
  onChangeSkillLens,
  trainedCount,
  onOpenTrainAi,
  onClearChat,
  isQuerying,
  aiError,
  onRetryLast,
  onSwitchToInstantAndSolve,
  onSendQuery,
  counterHighlightActive,
  onToggleCounterHighlight,
  onApplyCounterAndTimer,
}) => {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const lastSpokenMsgRef = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isQuerying]);

  useEffect(() => {
    if (!autoSpeak || messages.length === 0) return;
    const latest = messages[messages.length - 1];
    const spokenText =
      latest.cards?.teamCallout30s.script ||
      (latest.solutionMarkdown ? latest.solutionMarkdown.slice(0, 260) : '');
    if (
      latest.sender === 'jarvis' &&
      latest.id !== lastSpokenMsgRef.current &&
      spokenText
    ) {
      lastSpokenMsgRef.current = latest.id;
      handleSpeakCallout(latest.id, spokenText);
    }
  }, [messages, autoSpeak]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [scenario.id]);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const nextItems: ChatAttachment[] = [];
    for (const file of files.slice(0, 4)) {
      const sizeKb = Math.max(1, Math.round(file.size / 1024));
      const sizeLabel = sizeKb > 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;
      if (file.type.startsWith('image/')) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
        const commaIdx = dataUrl.indexOf(',');
        const dataBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
        nextItems.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type,
          kind: 'image',
          dataBase64,
          previewUrl: dataUrl,
          sizeLabel,
        });
      } else {
        const textContent = await file.text();
        nextItems.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type || 'text/plain',
          kind: 'file',
          textContent: textContent.slice(0, 24000),
          sizeLabel,
        });
      }
    }

    setAttachments((prev) => [...prev, ...nextItems].slice(0, 4));
    if (solverMode !== 'universal') {
      onChangeSolverMode('universal');
    }
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if ((!trimmed && attachments.length === 0) || isQuerying) return;
    const effectiveQuery =
      trimmed || `Analyze the attached file(s): ${attachments.map((a) => a.name).join(', ')}`;
    onSendQuery(effectiveQuery, attachments);
    setInput('');
    setAttachments([]);
  };

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback ignored
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const handleSpeakCallout = (id: string, script: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = script.replace(/[#>*`]/g, '').replace(/^"|"$/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.05;
    utterance.pitch = 0.95;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const handleToggleVoiceMic = () => {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecCtor) {
      setVoiceNote('Browser voice mic requires Chrome/Edge; type your command below.');
      setTimeout(() => setVoiceNote(null), 3200);
      return;
    }
    const recognition = new RecCtor();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    setVoiceNote(null);
    setIsListening(true);
    recognition.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInput(transcript);
        onSendQuery(transcript, attachments);
        setAttachments([]);
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const quickPrompts =
    solverMode === 'universal' ? LENS_PROMPTS[skillLens] : scenario.suggestedPrompts;

  return (
    <section
      aria-label="GhostScout Omni AI and Tactical Coach"
      className="flex h-full min-h-[580px] flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131B]"
    >
      {/* Panel Header */}
      <div className="space-y-2.5 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white">
            GhostScout AI
          </h2>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAutoSpeak((v) => !v)}
              title="Toggle automatic voice callout on new briefings"
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                autoSpeak
                  ? 'border-[#0077CC] bg-sky-50 dark:bg-sky-500/15 text-[#0077CC] dark:text-[#38BDF8]'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-[#0077CC]'
              }`}
            >
              {autoSpeak ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
              <span>Voice</span>
            </button>

            <button
              type="button"
              onClick={onOpenTrainAi}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-200 transition-colors hover:border-[#0077CC] hover:text-[#0077CC] whitespace-nowrap shrink-0"
            >
              <Sliders className="h-3 w-3 text-[#0077CC] dark:text-[#38BDF8]" />
              <span>Train ({trainedCount})</span>
            </button>

            <button
              type="button"
              onClick={onClearChat}
              title="Clear conversation"
              aria-label="Clear conversation"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-1.5 text-slate-600 dark:text-slate-300 transition-colors hover:border-[#0077CC] hover:text-[#0077CC] shrink-0"
            >
              <RotateCcw className="h-3 w-3" />
            </button>

            <div className="flex items-center rounded-lg bg-slate-100 dark:bg-slate-900 p-0.5">
              <button
                type="button"
                onClick={() => onChangeAiMode('local')}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  aiMode === 'local'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                Instant
              </button>
              <button
                type="button"
                onClick={() => onChangeAiMode('gemini')}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  aiMode === 'gemini'
                    ? 'bg-[#0077CC] text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                Live AI
              </button>
            </div>
          </div>
        </div>

        {/* Solver Capability Segmented Tabs */}
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => onChangeSolverMode('tactical')}
            className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              solverMode === 'tactical'
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            Tactical 4-Cards
          </button>
          <button
            type="button"
            onClick={() => onChangeSolverMode('universal')}
            className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              solverMode === 'universal'
                ? 'bg-[#0077CC] text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            Omni AI (Everyone)
          </button>
        </div>

        {/* Universal Mode Specialist Lenses & Reasoning Controls */}
        {solverMode === 'universal' && (
          <div className="space-y-2 pt-0.5">
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {SKILL_LENSES.map((lens) => (
                <button
                  key={lens.id}
                  type="button"
                  onClick={() => onChangeSkillLens(lens.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    skillLens === lens.id
                      ? 'bg-sky-50 dark:bg-sky-500/15 text-[#0077CC] dark:text-[#38BDF8] font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {lens.label}
                </button>
              ))}
            </div>

            {aiMode === 'gemini' && (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center rounded-lg bg-slate-100 dark:bg-slate-900 p-0.5">
                  <button
                    type="button"
                    onClick={() => onChangeReasoningMode('fast')}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      reasoningMode === 'fast'
                        ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs font-semibold'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Fast (~1s)
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeReasoningMode('deep')}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      reasoningMode === 'deep'
                        ? 'bg-white dark:bg-slate-800 text-[#0077CC] dark:text-[#38BDF8] shadow-xs font-semibold'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Deep Think
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onToggleWebSearch}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    webSearch
                      ? 'border-[#0077CC] bg-sky-50 dark:bg-sky-500/15 text-[#0077CC] dark:text-[#38BDF8]'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-[#0077CC]'
                  }`}
                >
                  <Globe className="h-3 w-3" />
                  <span>Web Search {webSearch ? 'On' : 'Off'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F16] px-4 py-2">
        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isQuerying}
              onClick={() => onSendQuery(prompt)}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-left text-[11px] font-medium text-slate-700 dark:text-slate-300 transition-colors hover:border-[#0077CC] hover:text-[#0077CC] dark:hover:text-[#38BDF8] disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation & Output Stream */}
      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-5 text-center">
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Ask GhostScout Omni AI anything
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Upload images or code/docs, toggle Web Search for live facts, or switch between Fast and Deep Think.
            </p>
          </div>
        )}

        {messages.map((msg) => {
          if (msg.sender === 'user') {
            return (
              <div key={msg.id} className="border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#0077CC] dark:text-[#38BDF8]">
                  <span>{msg.modeUsed === 'universal' ? 'Prompt' : 'Coach / IGL Query'}</span>
                  <span className="font-mono text-slate-400 tabular-nums">{msg.timestamp}</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-950 dark:text-white">
                  {msg.text}
                </p>
                {msg.attachmentNames && msg.attachmentNames.length > 0 && (
                  <div className="mt-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Attached: {msg.attachmentNames.join(' · ')}
                  </div>
                )}
              </div>
            );
          }

          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className="space-y-3"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {msg.modeUsed === 'universal' ? 'GhostScout Omni AI' : 'Jarvis Analyst'} ·{' '}
                  {msg.contextLabel || scenario.mapName}
                </span>
                <span className="font-mono tabular-nums">{msg.timestamp}</span>
              </div>

              {/* Universal Problem Solver View */}
              {msg.solutionMarkdown && (
                <div className="space-y-3 rounded-xl bg-slate-50 dark:bg-[#0B0F16] p-4">
                  <RichMarkdownView content={msg.solutionMarkdown} />

                  {msg.sources && msg.sources.length > 0 && (
                    <div className="border-t border-slate-200 dark:border-slate-800 pt-2.5">
                      <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Verified Web Sources
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {msg.sources.map((src, i) => (
                          <a
                            key={`${src.uri}-${i}`}
                            href={src.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-[#0077CC] dark:text-[#38BDF8] hover:underline"
                          >
                            <span className="max-w-[160px] truncate">{src.title}</span>
                            <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200 dark:border-slate-800 pt-2.5">
                    <button
                      type="button"
                      onClick={() => handleSpeakCallout(msg.id, msg.solutionMarkdown || '')}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#0077CC] hover:text-[#0077CC]"
                    >
                      {speakingId === msg.id ? (
                        <>
                          <VolumeX className="h-3 w-3 text-amber-600 dark:text-amber-300" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3 w-3 text-[#0077CC] dark:text-[#38BDF8]" />
                          <span>Speak</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyText(msg.id, msg.solutionMarkdown || '')}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#0077CC] hover:text-[#0077CC]"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>

                    {msg.queryForRegen && !isQuerying && (
                      <button
                        type="button"
                        onClick={() => onSendQuery(msg.queryForRegen!)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#0077CC] hover:text-[#0077CC]"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Retry</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* 4 Structured Tactical Briefing Cards */}
              {msg.cards && (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B0F16]">
                  {/* Card 1: Threat Pattern */}
                  <div className="p-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        Threat Pattern · {msg.cards.threatPattern.callout}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                        {msg.cards.threatPattern.confidence}
                      </span>
                    </div>
                    <h4 className="mt-1 font-display text-sm font-bold text-slate-950 dark:text-white">
                      {msg.cards.threatPattern.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {msg.cards.threatPattern.summary}
                    </p>
                    <p className="mt-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      Trigger: {msg.cards.threatPattern.keyTrigger}
                    </p>
                  </div>

                  {/* Card 2: Counter Setup */}
                  <div className="p-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0077CC] dark:text-[#38BDF8]">
                        Counter Setup · {msg.cards.counterSetup.primaryAgent}
                      </span>
                      <button
                        type="button"
                        onClick={onToggleCounterHighlight}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          counterHighlightActive
                            ? 'bg-[#0077CC] text-white'
                            : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <MapPinned className="h-3 w-3" />
                        <span>{counterHighlightActive ? 'On Map' : 'Pin Map'}</span>
                      </button>
                    </div>
                    <h4 className="mt-1 font-display text-sm font-bold text-slate-950 dark:text-white">
                      {msg.cards.counterSetup.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {msg.cards.counterSetup.positioning}
                    </p>
                    <p className="mt-1.5 font-mono text-[11px] font-medium text-[#0077CC] dark:text-[#38BDF8]">
                      Timing: {msg.cards.counterSetup.utilityTiming}
                    </p>
                  </div>

                  {/* Card 3: Economy & Risk Call */}
                  <div className="p-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Economy &amp; Risk Call
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        {msg.cards.economyRiskCall.riskLevel} Risk
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="font-display text-sm font-bold text-slate-950 dark:text-white">
                        {msg.cards.economyRiskCall.buyDirective}
                      </h4>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {msg.cards.economyRiskCall.ultDelta}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {msg.cards.economyRiskCall.rationale}
                    </p>
                  </div>

                  {/* Card 4: 30-Sec Team Callout */}
                  <div className="bg-sky-50/60 dark:bg-[#0D1624] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0077CC] dark:text-[#38BDF8]">
                        30-Sec Team Callout
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleSpeakCallout(msg.id, msg.cards!.teamCallout30s.script)
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200 transition-colors hover:border-[#0077CC] hover:text-[#0077CC] whitespace-nowrap shrink-0"
                        >
                          {speakingId === msg.id ? (
                            <>
                              <VolumeX className="h-3 w-3 text-amber-600 dark:text-amber-300" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3 w-3 text-[#0077CC] dark:text-[#38BDF8]" />
                              <span>Speak</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(msg.id, msg.cards!.teamCallout30s.script)
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-200 transition-colors hover:border-[#0077CC] hover:text-[#0077CC] whitespace-nowrap shrink-0"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-xs italic leading-relaxed text-slate-900 dark:text-slate-100">
                      {msg.cards.teamCallout30s.script}
                    </p>
                    {onApplyCounterAndTimer && (
                      <div className="mt-2.5 flex items-center justify-end">
                        <button
                          type="button"
                          onClick={onApplyCounterAndTimer}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#0077CC] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#0062A8]"
                        >
                          <Play className="h-3 w-3" />
                          <span>Apply Counter &amp; Start 30s Clock</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          );
        })}

        {!isQuerying &&
          !aiError &&
          messages.length > 0 &&
          messages[messages.length - 1].sender === 'jarvis' && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <Sparkles className="h-3 w-3 text-[#0077CC] dark:text-[#38BDF8]" />
                Next
              </span>
              {(solverMode === 'universal'
                ? skillLens === 'code'
                  ? [
                      'Add unit tests & edge cases',
                      'Optimize time & space complexity',
                      'Explain line by line in Hinglish',
                    ]
                  : skillLens === 'study'
                    ? [
                        'Verify with a second method',
                        'Give a practice problem to solve',
                        'Explain simply in Hinglish',
                      ]
                    : skillLens === 'esports'
                      ? [
                          'Give 30s IGL timeout comms',
                          'Show BO3 map veto matrix',
                          'What if opponent forces Stingers?',
                        ]
                      : [
                          'Summarize in a clean Markdown table',
                          'Explain in simple Hindi + English',
                          'Give an actionable 3-step checklist',
                        ]
                : [
                    `What if ${scenario.opponentTag} fakes and hits opposite site?`,
                    'Give BO3 map veto pick/ban order',
                    'Switch to anti-eco spacing plan',
                  ]
              ).map((followUp) => (
                <button
                  key={followUp}
                  type="button"
                  onClick={() => onSendQuery(followUp)}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 transition-colors hover:border-[#0077CC] hover:text-[#0077CC] dark:hover:text-[#38BDF8]"
                >
                  {followUp}
                </button>
              ))}
            </div>
          )}

        {isQuerying && (
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0077CC]" />
            <span>
              {solverMode === 'universal'
                ? reasoningMode === 'deep'
                  ? 'Hydrogen Deep Think analyzing...'
                  : 'Streaming Flash Lite response...'
                : 'Generating 4-card tactical briefing...'}
            </span>
          </div>
        )}

        {aiError && (
          <div className="space-y-2.5 rounded-lg border border-amber-300/70 dark:border-amber-500/40 bg-amber-50/80 dark:bg-amber-950/25 px-3.5 py-3 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span className="leading-relaxed">{aiError}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onRetryLast && (
                <button
                  type="button"
                  disabled={isQuerying}
                  onClick={onRetryLast}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300 dark:border-amber-500/50 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-amber-900 dark:text-amber-100 hover:bg-amber-100/70 dark:hover:bg-amber-950/60"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Retry Live AI</span>
                </button>
              )}
              {aiMode === 'gemini' && (
                <button
                  type="button"
                  onClick={() => {
                    if (onSwitchToInstantAndSolve) {
                      onSwitchToInstantAndSolve();
                    } else {
                      onChangeAiMode('local');
                    }
                  }}
                  className="rounded-md bg-[#0077CC] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0062A8]"
                >
                  Use Instant Engine &amp; Answer Now
                </button>
              )}
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Command Input + Multimodal Attach + Voice Mic */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F16] p-3"
      >
        {voiceNote && (
          <div className="mb-2 text-[11px] font-medium text-amber-600 dark:text-amber-300">
            {voiceNote}
          </div>
        )}

        {attachments.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px]"
              >
                {att.kind === 'image' && att.previewUrl ? (
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    className="h-5 w-5 rounded object-cover"
                  />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-[#0077CC] dark:text-[#38BDF8]" />
                )}
                <span className="max-w-[110px] truncate font-medium text-slate-800 dark:text-slate-200">
                  {att.name}
                </span>
                <span className="font-mono text-[10px] text-slate-400">{att.sizeLabel}</span>
                <button
                  type="button"
                  onClick={() =>
                    setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                  }
                  aria-label={`Remove ${att.name}`}
                  className="text-slate-400 hover:text-rose-500"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,.py,.ts,.tsx,.js,.json,.csv,.md,.txt"
          onChange={handleFilePick}
          className="hidden"
        />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach image or code/document file"
            title="Upload image, code, JSON, CSV, or text file"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 transition-colors hover:border-[#0077CC] hover:text-[#0077CC]"
          >
            <Paperclip className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleToggleVoiceMic}
            aria-label="Voice command to GhostScout AI"
            title="Speak command or question"
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              isListening
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-[#0077CC] hover:text-[#0077CC]'
            }`}
          >
            {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isListening
                ? 'Listening...'
                : solverMode === 'universal'
                  ? 'Ask anything, paste URL, attach image/code...'
                  : `Query ${scenario.opponentTag} on ${scenario.mapName}...`
            }
            aria-label="Ask GhostScout AI"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-950 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#0077CC] focus:outline-none"
          />

          <button
            type="submit"
            disabled={isQuerying}
            aria-label="Send query"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0077CC] text-white transition-colors hover:bg-[#0062A8] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077CC]"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </section>
  );
};
