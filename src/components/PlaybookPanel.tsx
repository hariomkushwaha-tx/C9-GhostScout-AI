import React, { useState } from 'react';
import {
  Crosshair,
  Download,
  Copy,
  Check,
  MessageSquarePlus,
  Play,
  AlertTriangle,
} from 'lucide-react';
import {
  MatchScenario,
  OperatorPlaybookCard,
  RoundSimData,
} from '../types/scouting';
import { SimulationOutcome } from '../engine/counterSimulator';

interface PlaybookPanelProps {
  scenario: MatchScenario;
  round: RoundSimData;
  focusedPlayer: OperatorPlaybookCard | null;
  onSelectPlayer: (player: OperatorPlaybookCard) => void;
  onAskJarvisForPlayer: (player: OperatorPlaybookCard) => void;
  simMode: 'default' | 'counter';
  onChangeSimMode: (mode: 'default' | 'counter') => void;
  c9BuyOverride: RoundSimData['buyTypeC9'] | null;
  onChangeBuyOverride: (buy: RoundSimData['buyTypeC9'] | null) => void;
  simOutcome: SimulationOutcome;
}

const BUY_OPTIONS: RoundSimData['buyTypeC9'][] = [
  'Full Buy',
  'Force Buy',
  'Eco',
];

export const PlaybookPanel: React.FC<PlaybookPanelProps> = ({
  scenario,
  round,
  focusedPlayer,
  onSelectPlayer,
  onAskJarvisForPlayer,
  simMode,
  onChangeSimMode,
  c9BuyOverride,
  onChangeBuyOverride,
  simOutcome,
}) => {
  const [activeTab, setActiveTab] = useState<'playbooks' | 'analytics' | 'jetbrains'>('playbooks');
  const [copiedPython, setCopiedPython] = useState(false);
  const [isRunningPython, setIsRunningPython] = useState(false);
  const [parserLog, setParserLog] = useState<string | null>(null);

  const vetoRows = scenario.mapVetoPool ?? [
    { map: scenario.mapName, c9WinPct: 68, oppWinPct: 54, recommendation: 'PICK' as const },
    { map: 'Haven', c9WinPct: 61, oppWinPct: 60, recommendation: 'DECIDER' as const },
    { map: 'Lotus', c9WinPct: 49, oppWinPct: 71, recommendation: 'BAN' as const },
    { map: 'Split', c9WinPct: 64, oppWinPct: 52, recommendation: 'PICK 2' as const },
  ];

  const handleCopyPython = async () => {
    try {
      await navigator.clipboard.writeText(scenario.jetbrainsMeta.pythonSnippet);
    } catch {
      // Fallback ignored
    }
    setCopiedPython(true);
    setTimeout(() => setCopiedPython(false), 1800);
  };

  const handleRunParserDemo = async () => {
    setIsRunningPython(true);
    try {
      const oppEvents = round.utilities
        .filter((u) => u.team === 'opp')
        .map((u, idx) => ({
          team: 'opp',
          callout: u.callout,
          x: u.pos.x,
          y: u.pos.y,
          ts: idx * 1.4,
        }));
      const res = await fetch('/api/run-python-parser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          map: scenario.mapId,
          opponentTeam: scenario.opponentTeam,
          opponentTag: scenario.opponentTag,
          roundNumber: round.roundNumber,
          c9Side: round.c9Side,
          events: oppEvents,
          players: scenario.playbooks.map((p) => ({ ign: p.ign, agent: p.agent })),
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setParserLog(
          JSON.stringify(
            {
              executed: `${data.pythonExecutable} ${data.script} (${data.runtimeMs}ms)`,
              ...data.output,
              simulatedEdgePct: `${simOutcome.baselineWinPct}% -> ${simOutcome.simulatedWinPct}%`,
            },
            null,
            2
          )
        );
      } else {
        setParserLog(JSON.stringify({ error: data.error || 'Python check failed' }, null, 2));
      }
    } catch (err) {
      setParserLog(
        JSON.stringify({ error: err instanceof Error ? err.message : 'Network error' }, null, 2)
      );
    } finally {
      setIsRunningPython(false);
    }
  };

  const handleDownloadPyCharmConfig = () => {
    const xml = `<component name="ProjectRunConfigurationManager">
  <configuration default="false" name="GhostScout Telemetry Parser" type="PythonConfigurationType" factoryName="Python">
    <module name="c9-ghostscout-ai" />
    <option name="SCRIPT_NAME" value="$PROJECT_DIR$/scouting/ghostscout_parser.py" />
    <option name="PARAMETERS" value="data/${scenario.id}.json" />
    <option name="WORKING_DIRECTORY" value="$PROJECT_DIR$" />
    <method v="2" />
  </configuration>
</component>
`;
    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'GhostScoutParser.run.xml';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const payload = {
      scenarioId: scenario.id,
      match: scenario.title,
      map: scenario.mapName,
      simulation: {
        mode: simMode,
        buyTier: simOutcome.buyTier,
        baselineWinPct: simOutcome.baselineWinPct,
        simulatedWinPct: simOutcome.simulatedWinPct,
        crossfireLinks: simOutcome.crossfireCount,
        exposedPlayers: simOutcome.exposedCount,
      },
      utilityCollisions: simOutcome.collisions.map((c) => ({
        callout: c.utilA.callout,
        abilities: `${c.utilA.ownerIgn} (${c.utilA.type}) + ${c.utilB.ownerIgn} (${c.utilB.type})`,
        dangerScore: c.dangerScore,
        timingWindow: c.timingWindow,
        counterDirective: c.counterDirective,
      })),
      operatorPlaybooks: scenario.playbooks,
      jetbrainsSource: scenario.jetbrainsMeta,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scenario.id}-playbook.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCoachDossier = () => {
    const esc = (val: unknown) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>${esc(scenario.title)} — C9 Coach Dossier</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;max-width:820px;margin:32px auto;padding:0 20px;color:#0a0a0a;line-height:1.45}
  h1{font-size:22px;margin:0 0 4px} .sub{color:#525252;font-size:13px;margin-bottom:20px}
  h2{font-size:14px;text-transform:uppercase;letter-spacing:.05em;color:#0077CC;border-bottom:1px solid #e5e5e5;padding-bottom:6px;margin-top:22px}
  table{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px}
  th,td{border:1px solid #e5e5e5;padding:8px 10px;text-align:left} th{background:#f8fafc}
  .box{background:#f8fafc;border:1px solid #e5e5e5;padding:12px;margin-top:10px;font-size:13px}
</style></head><body>
<h1>${esc(scenario.title)} (${esc(scenario.mapName)})</h1>
<div class="sub">C9 GhostScout AI · Pre-Match Stage Dossier · Simulated Edge: ${simOutcome.baselineWinPct}% → ${simOutcome.simulatedWinPct}%</div>
<h2>01. Operator Opening-Engagement Model</h2>
<div class="box">${
      simOutcome.sniperModel
        ? `<strong>${esc(simOutcome.sniperModel.playerIgn)} (${esc(simOutcome.sniperModel.weapon)})</strong> — Dry Peek: ${simOutcome.sniperModel.dryPeekWinPct}% | Countered: ${simOutcome.sniperModel.counteredWinPct}%<br>${esc(simOutcome.sniperModel.antiOpDirective)}`
        : 'Standard rifle opening posture.'
    }</div>
<h2>02. Detected Utility Collision Timings (Round ${round.roundNumber})</h2>
<table><thead><tr><th>Zone</th><th>Abilities</th><th>Window</th><th>Counter Timing</th></tr></thead><tbody>
${simOutcome.collisions
  .map(
    (c) =>
      `<tr><td>${esc(c.utilA.callout)} (${c.dangerScore}%)</td><td>${esc(c.utilA.ownerIgn)} + ${esc(c.utilB.ownerIgn)}</td><td>${esc(c.timingWindow)}</td><td>${esc(c.counterDirective)}</td></tr>`
  )
  .join('')}
</tbody></table>
<h2>03. Series Map Veto Recommendation</h2>
<table><thead><tr><th>Map</th><th>Cloud9</th><th>${esc(scenario.opponentTag)}</th><th>Recommendation</th></tr></thead><tbody>
${vetoRows
  .map((v) => `<tr><td>${esc(v.map)}</td><td>${v.c9WinPct}%</td><td>${v.oppWinPct}%</td><td><strong>${esc(v.recommendation)}</strong></td></tr>`)
  .join('')}
</tbody></table>
<h2>04. Opponent Operator Playbooks</h2>
<table><thead><tr><th>IGN</th><th>Agent / Weapon</th><th>Opening Angle</th><th>Counter Rule</th></tr></thead><tbody>
${scenario.playbooks
  .map(
    (p) =>
      `<tr><td><strong>${esc(p.ign)}</strong> (${esc(p.firstBloodRate)} FB)</td><td>${esc(p.agent)} · ${esc(p.signatureWeapon)}</td><td>${esc(p.openingAngle)}</td><td>${esc(p.counterPlayRule)}</td></tr>`
  )
  .join('')}
</tbody></table>
</body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scenario.id}-coach-dossier.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxBank = Math.max(
    5500,
    ...scenario.rounds.map((r) => Math.max(r.c9BankAvg, r.oppBankAvg))
  );

  return (
    <section
      aria-label="Playbook, Veto Analytics, and JetBrains IDE"
      className="flex h-full min-h-[560px] flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131B]"
    >
      {/* Top 3-Tab Header */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4">
        <div className="flex items-center gap-4 overflow-x-auto">
          {[
            { id: 'playbooks' as const, label: 'Weakness Cards' },
            { id: 'analytics' as const, label: 'Analytics & Veto' },
            { id: 'jetbrains' as const, label: 'JetBrains IDE' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`border-b-2 py-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'border-[#0077CC] text-slate-950 dark:text-white'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
          {scenario.opponentTag}
        </span>
      </div>

      {activeTab === 'playbooks' && (
        <div className="flex-1 overflow-y-auto">
          {/* Interactive What-If Win Probability + Buy Tier Sandbox */}
          <div className="space-y-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F16] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0077CC] dark:text-[#38BDF8]">
                {simOutcome.verdictLabel}
              </span>
              <span className="font-mono font-bold text-slate-950 dark:text-white tabular-nums">
                {simOutcome.baselineWinPct}% → {simOutcome.simulatedWinPct}%
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="bg-[#0077CC] transition-all duration-300"
                  style={{ width: `${simOutcome.simulatedWinPct}%` }}
                />
                <div
                  className="bg-[#EA580C] transition-all duration-300"
                  style={{ width: `${100 - simOutcome.simulatedWinPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[11px] text-slate-500 tabular-nums">
                <span>C9 {round.c9BankAvg.toLocaleString()}</span>
                <span>{scenario.opponentTag} {round.oppBankAvg.toLocaleString()}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Test Buy Tier:
              </span>
              <div className="flex items-center rounded-lg bg-slate-200/70 dark:bg-slate-900 p-0.5">
                {BUY_OPTIONS.map((buy) => {
                  const active = simOutcome.buyTier === buy;
                  return (
                    <button
                      key={buy}
                      type="button"
                      onClick={() =>
                        onChangeBuyOverride(buy === round.buyTypeC9 && !c9BuyOverride ? null : buy)
                      }
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#0077CC] text-white font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      {buy}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onChangeSimMode(simMode === 'default' ? 'counter' : 'default')
              }
              className="w-full rounded-lg border border-[#0077CC] bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-[#0077CC] dark:text-[#38BDF8] transition-colors hover:bg-sky-50 dark:hover:bg-sky-500/15"
            >
              {simMode === 'counter'
                ? 'Revert to Opponent Default'
                : 'Simulate C9 Counter on Map'}
            </button>
          </div>

          {/* Macro Tendency Matrix */}
          <div className="grid grid-cols-2 divide-x divide-y divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800">
            {scenario.teamTendencies.map((stat) => (
              <div key={stat.label} className="p-3.5">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {stat.label}
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-slate-950 dark:text-white tabular-nums">
                  {stat.value}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-500">{stat.detail}</div>
              </div>
            ))}
          </div>

          {/* Opponent Operator Playbooks */}
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {scenario.playbooks.map((card) => {
              const isSelected = focusedPlayer?.id === card.id;
              return (
                <article
                  key={card.id}
                  className={`p-4 transition-colors ${
                    isSelected
                      ? 'bg-sky-50/70 dark:bg-[#131C2A]'
                      : 'hover:bg-slate-50 dark:hover:bg-[#111722]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPlayer(card)}
                    className="w-full text-left focus-visible:outline-none"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-display text-sm font-bold text-slate-950 dark:text-white">
                          {card.ign}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="font-semibold text-[#0077CC] dark:text-[#38BDF8]">
                          {card.agent}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                        {card.firstBloodRate} FB
                      </span>
                    </div>

                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="truncate">{card.openingAngle}</span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 shrink-0">
                        {card.signatureWeapon}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center gap-2">
                      <span className="text-[10px] text-slate-500">Aggression</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="h-full bg-[#0077CC]"
                          style={{ width: `${card.aggressionIndex}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                        {card.aggressionIndex}
                      </span>
                    </div>

                    <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      <span className="font-semibold text-amber-600 dark:text-amber-300">Weakness: </span>
                      {card.patternSummary}
                    </p>

                    <div className="mt-1.5 text-[11px] font-semibold text-[#0088EE] dark:text-[#38BDF8]">
                      Exploit: {card.counterPlayRule}
                    </div>
                  </button>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectPlayer(card)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:text-[#0099FF]"
                    >
                      <Crosshair className="h-3 w-3" />
                      <span>{isSelected ? 'Zone Lit' : 'Light Up Zone'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onAskJarvisForPlayer(card)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-200 hover:border-[#0099FF] hover:text-[#0099FF] whitespace-nowrap shrink-0"
                    >
                      <MessageSquarePlus className="h-3 w-3" />
                      <span>Counter Call</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="flex-1 divide-y divide-slate-200 dark:divide-slate-800 overflow-y-auto">
          {simOutcome.sniperModel && (
            <div className="p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-950 dark:text-white">
                <span className="inline-flex items-center gap-1.5">
                  <Crosshair className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                  <span>Operator Opening-Engagement Model</span>
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  {simOutcome.sniperModel.playerIgn}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-900 p-3">
                  <div className="text-[11px] text-slate-500">Dry Peek Win %</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                    {simOutcome.sniperModel.dryPeekWinPct}%
                  </div>
                </div>
                <div className="rounded-lg bg-sky-50/70 dark:bg-sky-950/30 p-3">
                  <div className="text-[11px] text-slate-500">Countered Win %</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {simOutcome.sniperModel.counteredWinPct}%
                  </div>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                {simOutcome.sniperModel.antiOpDirective}
              </p>
            </div>
          )}

          {/* Utility Collision Matrix */}
          <div className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-950 dark:text-white">
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                <span>Utility Collision Matrix (R{round.roundNumber})</span>
              </span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {simOutcome.collisions.length} stack(s)
              </span>
            </div>

            <div className="mt-3 space-y-2">
              {simOutcome.collisions.map((col) => (
                <div
                  key={col.id}
                  className="rounded-lg bg-slate-50 dark:bg-slate-900 p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-950 dark:text-white">
                      {col.utilA.callout}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                      {col.dangerScore}% Danger
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {col.utilA.ownerIgn} ({col.utilA.type})
                    {col.utilA.id !== col.utilB.id &&
                      ` + ${col.utilB.ownerIgn} (${col.utilB.type})`}
                    {' · '}
                    {col.timingWindow}
                  </div>
                  <div className="mt-1.5 text-[11px] font-semibold text-[#0077CC] dark:text-[#38BDF8]">
                    {col.counterDirective}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Series Map Veto Predictor */}
          <div className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-950 dark:text-white">
              <span>Series Map Veto Predictor</span>
              <span className="font-mono text-[11px] font-normal text-slate-500">
                C9 vs {scenario.opponentTag}
              </span>
            </div>
            <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
              {vetoRows.map((row) => {
                const tone =
                  row.recommendation === 'PICK'
                    ? 'text-[#0077CC] dark:text-[#38BDF8]'
                    : row.recommendation === 'BAN'
                      ? 'text-rose-600 dark:text-rose-400'
                      : row.recommendation === 'DECIDER'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-emerald-600 dark:text-emerald-400';
                return (
                  <div key={row.map} className="flex items-center justify-between px-3 py-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {row.map}
                    </span>
                    <div className="flex items-center gap-4 font-mono text-[11px] tabular-nums">
                      <span className="text-slate-500">
                        {row.c9WinPct}% / {row.oppWinPct}%
                      </span>
                      <span className={`w-14 text-right font-bold ${tone}`}>
                        {row.recommendation}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Round Economy Differential */}
          <div className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-950 dark:text-white">
              <span>Round Economy Differential</span>
              <span className="font-mono text-[11px] font-normal text-slate-500">
                Avg Credits
              </span>
            </div>

            <div className="mt-3 space-y-2.5">
              {scenario.rounds.map((r) => {
                const c9Pct = Math.round((r.c9BankAvg / maxBank) * 100);
                const oppPct = Math.round((r.oppBankAvg / maxBank) * 100);
                return (
                  <div
                    key={r.roundNumber}
                    className="rounded-lg bg-slate-50 dark:bg-slate-900 p-3"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        Round {r.roundNumber} ({r.c9Side})
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {r.c9Score}–{r.oppScore}
                      </span>
                    </div>

                    <div className="mt-2 space-y-1.5 font-mono text-[10px] tabular-nums">
                      <div className="flex items-center gap-2">
                        <span className="w-8 text-[#0077CC] dark:text-[#38BDF8]">C9</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div className="h-full bg-[#0077CC]" style={{ width: `${c9Pct}%` }} />
                        </div>
                        <span className="w-12 text-right text-slate-800 dark:text-slate-200">
                          {r.c9BankAvg}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-8 text-amber-700 dark:text-amber-300">
                          {scenario.opponentTag}
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div className="h-full bg-[#EA580C]" style={{ width: `${oppPct}%` }} />
                        </div>
                        <span className="w-12 text-right text-slate-800 dark:text-slate-200">
                          {r.oppBankAvg}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'jetbrains' && (
        <div className="flex flex-1 flex-col justify-between space-y-4 overflow-y-auto p-4">
          <div className="space-y-3.5">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3 text-xs">
              <div className="font-semibold text-slate-950 dark:text-white">
                PyCharm &amp; WebStorm Pipeline
              </div>
              <div className="mt-2 space-y-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                <div className="truncate">
                  Parser:{' '}
                  <span className="text-slate-900 dark:text-slate-200">
                    {scenario.jetbrainsMeta.pycharmParser}
                  </span>
                </div>
                <div className="truncate">
                  UI:{' '}
                  <span className="text-slate-900 dark:text-slate-200">
                    {scenario.jetbrainsMeta.webstormComponent}
                  </span>
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090C11] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[11px] font-medium text-slate-500">
                  Python Extractor
                </span>
                <button
                  type="button"
                  onClick={handleCopyPython}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] text-slate-800 dark:text-slate-200 hover:border-[#0077CC]"
                >
                  {copiedPython ? (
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
              <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-800 dark:text-slate-200">
                <code>{scenario.jetbrainsMeta.pythonSnippet}</code>
              </pre>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isRunningPython}
                onClick={handleRunParserDemo}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0077CC] bg-sky-50 dark:bg-sky-500/15 px-3 py-2 text-[11px] font-semibold text-[#0077CC] dark:text-[#38BDF8] hover:bg-sky-100 dark:hover:bg-sky-500/25 disabled:opacity-50"
              >
                <Play className="h-3 w-3" />
                <span>{isRunningPython ? 'Running Python...' : 'Run Python Parser'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPyCharmConfig}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-[11px] font-semibold text-slate-800 dark:text-slate-200 hover:border-[#0077CC]"
              >
                <Download className="h-3 w-3" />
                <span>PyCharm .run.xml</span>
              </button>
            </div>

            {parserLog && (
              <pre className="max-h-44 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090C11] p-3 font-mono text-[10px] leading-relaxed text-emerald-700 dark:text-emerald-300">
                {parserLog}
              </pre>
            )}
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleExportCoachDossier}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#0077CC] bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-[#0077CC] dark:text-[#38BDF8] hover:bg-sky-50 dark:hover:bg-sky-500/15"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Coach Dossier (.html)</span>
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0077CC] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0062A8]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export {scenario.mapName} Simulation JSON</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
