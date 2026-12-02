import React, { useMemo, useState } from 'react';
import { X, Plus, Play, Trash2, CheckCircle2, RotateCcw } from 'lucide-react';
import { TrainingDomain, TrainingRule } from '../types/scouting';
import { evaluateTrainingCorpus } from '../engine/tacticalAi';

interface TrainAiModalProps {
  isOpen: boolean;
  onClose: () => void;
  rules: TrainingRule[];
  onAddRule: (rule: TrainingRule) => void;
  onToggleRule: (id: string) => void;
  onDeleteRule: (id: string) => void;
  onResetDefaults: () => void;
}

const DOMAINS: TrainingDomain[] = [
  'Valorant Tactics',
  'Sniper & Duel',
  'Economy',
  'Engineering & Code',
  'General Problem',
];

export const TrainAiModal: React.FC<TrainAiModalProps> = ({
  isOpen,
  onClose,
  rules,
  onAddRule,
  onToggleRule,
  onDeleteRule,
  onResetDefaults,
}) => {
  const [domain, setDomain] = useState<TrainingDomain>('General Problem');
  const [trigger, setTrigger] = useState('');
  const [instruction, setInstruction] = useState('');
  const [exampleAnswer, setExampleAnswer] = useState('');
  const [benchmarkRan, setBenchmarkRan] = useState(false);

  const benchmark = useMemo(() => evaluateTrainingCorpus(rules), [rules]);

  if (!isOpen) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trigger.trim() || !instruction.trim()) return;
    onAddRule({
      id: `custom-tr-${Date.now()}`,
      domain,
      trigger: trigger.trim(),
      instruction: instruction.trim(),
      exampleAnswer: exampleAnswer.trim() || instruction.trim(),
      active: true,
    });
    setTrigger('');
    setInstruction('');
    setExampleAnswer('');
    setBenchmarkRan(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="GhostScout AI Training and Calibration Studio"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131B] text-slate-950 dark:text-slate-100 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div>
            <h3 className="font-display text-base font-bold">
              AI Training &amp; Calibration Studio
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Teach GhostScout custom Few-Shot rules synced live to Gemini 4 Hydrogen &amp; Instant Engine
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Training Studio"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 divide-y divide-slate-200 dark:divide-slate-800 overflow-y-auto">
          {/* Benchmark Strip */}
          <div className="bg-slate-50/70 dark:bg-[#0B0F16] px-6 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Active Trained Rules:{' '}
                  <span className="font-mono text-[#0077CC] dark:text-[#38BDF8]">
                    {rules.filter((r) => r.active).length}/{rules.length}
                  </span>
                </span>
                {benchmarkRan && (
                  <span className="ml-3 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Benchmark: {benchmark.passed}/{benchmark.total} ({benchmark.scorePct}%)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBenchmarkRan(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0077CC] bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-[#0077CC] dark:text-[#38BDF8] hover:bg-sky-50 dark:hover:bg-sky-500/15"
                >
                  <Play className="h-3 w-3" />
                  <span>Run Calibration Benchmark</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetDefaults();
                    setBenchmarkRan(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:border-slate-500"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {benchmarkRan && (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {benchmark.details.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-[11px]"
                  >
                    <div className="truncate font-semibold text-slate-800 dark:text-slate-200">
                      {d.domain}
                    </div>
                    <div
                      className={`font-mono font-bold ${
                        d.passed
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {d.passed ? `PASS (${d.matchedRuleId})` : 'NEEDS RULE'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add Custom Rule Form */}
          <form onSubmit={handleCreate} className="space-y-3.5 p-6">
            <div className="text-xs font-semibold text-slate-950 dark:text-white">
              Add Custom Problem-Solving Rule (Hindi, Hinglish, or English)
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Domain
                </label>
                <select
                  value={domain}
                  onChange={(e) => setDomain(e.target.value as TrainingDomain)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-950 dark:text-slate-100 focus:border-[#0077CC] focus:outline-none"
                >
                  {DOMAINS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-8">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Trigger Keywords (comma-separated)
                </label>
                <input
                  type="text"
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value)}
                  placeholder="e.g. pistol round, fast A rush, python bug, timeout"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-950 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#0077CC] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Trained Reasoning Rule
                </label>
                <textarea
                  rows={2}
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                  placeholder="How should GhostScout diagnose and solve this situation?"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-950 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#0077CC] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Example Output / Callout
                </label>
                <textarea
                  rows={2}
                  value={exampleAnswer}
                  onChange={(e) => setExampleAnswer(e.target.value)}
                  placeholder="Exact counter callout or step-by-step fix..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-950 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#0077CC] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!trigger.trim() || !instruction.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0077CC] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0062A8] disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add &amp; Train Rule</span>
              </button>
            </div>
          </form>

          {/* Existing Trained Rules List */}
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {rules.map((r) => (
              <div
                key={r.id}
                className="flex items-start justify-between gap-3 px-6 py-3.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleRule(r.id)}
                      className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        r.active
                          ? 'border-[#0077CC] bg-sky-50 dark:bg-sky-500/15 text-[#0077CC] dark:text-[#38BDF8]'
                          : 'border-slate-300 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      {r.active ? 'ACTIVE' : 'PAUSED'}
                    </button>
                    <span className="font-semibold text-slate-950 dark:text-white">
                      {r.domain}
                    </span>
                    <span className="truncate font-mono text-[10px] text-slate-500">
                      Triggers: {r.trigger}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                    {r.instruction}
                  </p>
                  <div className="mt-1 text-[11px] font-medium text-[#0077CC] dark:text-[#38BDF8]">
                    Example: {r.exampleAnswer}
                  </div>
                </div>

                {r.id.startsWith('custom-tr-') && (
                  <button
                    type="button"
                    aria-label="Delete custom rule"
                    onClick={() => onDeleteRule(r.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F16] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#0077CC] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0062A8]"
          >
            Done &amp; Sync to AI
          </button>
        </div>
      </div>
    </div>
  );
};
