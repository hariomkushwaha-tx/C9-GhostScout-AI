import React, { useState } from 'react';
import { X, Upload, Play, AlertCircle } from 'lucide-react';
import { MatchScenario } from '../types/scouting';

interface ImportMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (scenario: MatchScenario) => void;
}

const SAMPLE_GRID_JSON = JSON.stringify(
  {
    tournament: 'GRID Esports Official Series State · VCT Masters',
    seriesState: {
      id: 'grid-series-269104',
      games: [
        {
          sequenceNumber: 1,
          map: { name: 'haven' },
          segments: [
            { id: 'A Lobby Reclear' },
            { id: 'C Long Op Line' },
          ],
          teams: [
            {
              name: 'Cloud9 Blue',
              score: 9,
              players: [],
            },
            {
              name: 'FNATIC GC',
              score: 8,
              players: [
                {
                  name: 'derke_gc',
                  kills: 21,
                  deaths: 13,
                  character: { name: 'Jett' },
                  weaponKills: { Operator: 9, Vandal: 10 },
                },
                {
                  name: 'leo_gc',
                  kills: 16,
                  deaths: 11,
                  character: { name: 'Sova' },
                  weaponKills: { Vandal: 14 },
                },
                {
                  name: 'chronicle_gc',
                  kills: 15,
                  deaths: 12,
                  character: { name: 'Breach' },
                  weaponKills: { Phantom: 12 },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  null,
  2
);

const SAMPLE_SCRIM_JSON = JSON.stringify(
  {
    map: 'ascent',
    opponentTeam: 'FNATIC GC Scrim',
    opponentTag: 'FNC',
    c9TeamName: 'Cloud9 Blue',
    roundNumber: 18,
    c9Side: 'Defense',
    buyTypeC9: 'Full Buy',
    buyTypeOpp: 'Full Buy',
    c9BankAvg: 4700,
    oppBankAvg: 4550,
    scoreSummary: '9 – 8 (Scrim Import)',
    headline: 'Round 18 · Fast B-Main Crunch + Market Split',
    tacticalNote: 'FNC stacks Omen blind + Sova dart on B Lane at 1:33 while Raze satchels Switch.',
    events: [
      {
        callout: 'B Main Choke',
        x: 230,
        y: 410,
        radius: 68,
        intensity: 0.9,
        category: 'utility',
        frequencyText: '4-man utility stack within 3.2s',
      },
      {
        callout: 'Mid Market Door',
        x: 375,
        y: 345,
        radius: 55,
        intensity: 0.78,
        category: 'duel',
        frequencyText: 'Repeated split timing at 0:52',
      },
    ],
    players: [
      {
        ign: 'alfajer_gc',
        agent: 'Raze',
        role: 'Duelist',
        weapon: 'Vandal',
        aggressionIndex: 92,
        firstBloodRate: '27.8%',
        openingAngle: 'B Garage Satchel Entry',
        patternSummary: 'Double-satchels B Switch immediately off Omen Paranoia.',
        counterPlayRule: 'Anchor B Boat passive and counter-flash B Lane exit.',
        x: 245,
        y: 330,
      },
      {
        ign: 'boaster_gc',
        agent: 'Omen',
        role: 'Controller',
        weapon: 'Phantom',
        aggressionIndex: 55,
        firstBloodRate: '11.5%',
        openingAngle: 'Market Door Smoke + Blind',
        patternSummary: 'Calls fast B Lane pinch while smoking Market stairs.',
        counterPlayRule: 'Keep Killjoy Alarmbot Market and delay with Nanoswarm.',
        x: 375,
        y: 345,
      },
    ],
  },
  null,
  2
);

export const ImportMatchModal: React.FC<ImportMatchModalProps> = ({
  isOpen,
  onClose,
  onImportSuccess,
}) => {
  const [preset, setPreset] = useState<'builder' | 'grid' | 'scrim'>('builder');
  const [jsonText, setJsonText] = useState(SAMPLE_GRID_JSON);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Quick Match Builder form fields
  const [oppName, setOppName] = useState('Paper Rex');
  const [mapChoice, setMapChoice] = useState<'ascent' | 'haven' | 'lotus'>('ascent');
  const [roundNum, setRoundNum] = useState(14);
  const [c9SideChoice, setC9SideChoice] = useState<'Defense' | 'Attack'>('Defense');
  const [starIgn, setStarIgn] = useState('something');
  const [starAgent, setStarAgent] = useState('Jett');
  const [starWeapon, setStarWeapon] = useState('Operator');
  const [primaryZone, setPrimaryZone] = useState('Mid Top / Catwalk');

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreset('scrim');
        setJsonText(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsText(file);
  };

  const handleSelectPreset = (next: 'builder' | 'grid' | 'scrim') => {
    setPreset(next);
    if (next === 'grid') setJsonText(SAMPLE_GRID_JSON);
    if (next === 'scrim') setJsonText(SAMPLE_SCRIM_JSON);
    setErrorMsg(null);
  };

  const buildVisualMatchPayload = () => {
    const zoneCoords =
      mapChoice === 'haven'
        ? { x: 225, y: 385 }
        : mapChoice === 'lotus'
          ? { x: 260, y: 430 }
          : { x: 525, y: 440 };

    return {
      map: mapChoice,
      opponentTeam: oppName.trim() || 'Custom Opponent',
      opponentTag: (oppName.trim() || 'OPP').slice(0, 3).toUpperCase(),
      c9TeamName: 'Cloud9',
      roundNumber: Number(roundNum) || 14,
      c9Side: c9SideChoice,
      buyTypeC9: 'Full Buy',
      buyTypeOpp: 'Full Buy',
      c9BankAvg: 4550,
      oppBankAvg: 4400,
      scoreSummary: '7 – 6 (Live Match)',
      tournament: 'Cloud9 Tactical Prep · Custom Match',
      headline: `Round ${Number(roundNum) || 14} · ${primaryZone} Pressure`,
      tacticalNote: `${oppName.trim() || 'Opponent'} targets ${primaryZone} early around ${starIgn.trim() || 'star'} (${starAgent} · ${starWeapon}).`,
      events: [
        {
          callout: primaryZone.trim() || 'Primary Choke',
          x: zoneCoords.x,
          y: zoneCoords.y,
          radius: 68,
          intensity: 0.92,
          category: starWeapon.toLowerCase().includes('operator') ? 'duel' : 'utility',
          playerIgn: starIgn.trim() || 'star_player',
          frequencyText: `High opening priority on ${primaryZone.trim() || 'Choke'}`,
        },
      ],
      players: [
        {
          ign: starIgn.trim() || 'star_duelist',
          agent: starAgent,
          role: 'Duelist',
          weapon: starWeapon,
          aggressionIndex: 90,
          firstBloodRate: '27.4%',
          openingAngle: primaryZone.trim() || 'Main Choke',
          patternSummary: `Contests ${primaryZone} early with ${starWeapon} backed by initiator utility.`,
          counterPlayRule: `Deny ${primaryZone} sightline with smoke + counter-flash before double-swinging.`,
          x: zoneCoords.x,
          y: zoneCoords.y,
        },
        {
          ign: 'igl_support',
          agent: 'Omen',
          role: 'Controller',
          weapon: 'Phantom',
          aggressionIndex: 56,
          firstBloodRate: '12.2%',
          openingAngle: 'Choke Support Smoke',
          patternSummary: 'Times site smokes and flash support 1.5s ahead of Duelist contact.',
          counterPlayRule: 'Bait early smoke then pinch alternate lane.',
          x: zoneCoords.x + 85,
          y: zoneCoords.y - 35,
        },
      ],
    };
  };

  const handleParseAndImport = async () => {
    setErrorMsg(null);
    let parsedBody: unknown;
    if (preset === 'builder') {
      if (!oppName.trim()) {
        setErrorMsg('Please enter an opponent team name.');
        return;
      }
      parsedBody = buildVisualMatchPayload();
    } else {
      try {
        parsedBody = JSON.parse(jsonText);
      } catch {
        setErrorMsg('Invalid JSON syntax. Please check brackets and commas.');
        return;
      }
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/parse-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsedBody),
      });
      const data = await response.json();
      if (!response.ok || !data.scenario) {
        setErrorMsg(data.error || 'Failed to parse telemetry payload.');
        setIsLoading(false);
        return;
      }
      onImportSuccess(data.scenario as MatchScenario);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Network error calling /api/parse-match.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Create Match or Import GRID Series State JSON"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131B] text-slate-950 dark:text-slate-100 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div>
            <h3 className="font-display text-base font-bold">
              Create Match Prep or Import GRID Telemetry
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Build a custom scouting prep visually or ingest GRID Series State JSON straight into the War Room
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => handleSelectPreset('builder')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  preset === 'builder'
                    ? 'bg-[#0077CC] text-white font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                Quick Match Builder
              </button>
              <button
                type="button"
                onClick={() => handleSelectPreset('grid')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  preset === 'grid'
                    ? 'bg-[#0077CC] text-white font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                GRID Series JSON
              </button>
              <button
                type="button"
                onClick={() => handleSelectPreset('scrim')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  preset === 'scrim'
                    ? 'bg-[#0077CC] text-white font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                Scrim Telemetry JSON
              </button>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold hover:border-[#0077CC]">
              <Upload className="h-3.5 w-3.5 text-[#0077CC]" />
              <span>Upload .json File</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          {preset === 'builder' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Opponent Team Name
                </label>
                <input
                  type="text"
                  value={oppName}
                  onChange={(e) => setOppName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-950 dark:text-slate-100 focus:border-[#0077CC] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Map
                </label>
                <select
                  value={mapChoice}
                  onChange={(e) => setMapChoice(e.target.value as 'ascent' | 'haven' | 'lotus')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-950 dark:text-slate-100 focus:border-[#0077CC] focus:outline-none"
                >
                  <option value="ascent">Ascent</option>
                  <option value="haven">Haven</option>
                  <option value="lotus">Lotus</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Key Opponent Star IGN
                </label>
                <input
                  type="text"
                  value={starIgn}
                  onChange={(e) => setStarIgn(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-950 dark:text-slate-100 focus:border-[#0077CC] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Agent
                  </label>
                  <select
                    value={starAgent}
                    onChange={(e) => setStarAgent(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-950 dark:text-slate-100 focus:border-[#0077CC] focus:outline-none"
                  >
                    <option value="Jett">Jett</option>
                    <option value="Raze">Raze</option>
                    <option value="Neon">Neon</option>
                    <option value="Chamber">Chamber</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Weapon
                  </label>
                  <select
                    value={starWeapon}
                    onChange={(e) => setStarWeapon(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-950 dark:text-slate-100 focus:border-[#0077CC] focus:outline-none"
                  >
                    <option value="Operator">Operator</option>
                    <option value="Vandal">Vandal</option>
                    <option value="Phantom">Phantom</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Primary Threat Callout
                </label>
                <input
                  type="text"
                  value={primaryZone}
                  onChange={(e) => setPrimaryZone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-950 dark:text-slate-100 focus:border-[#0077CC] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    C9 Side
                  </label>
                  <select
                    value={c9SideChoice}
                    onChange={(e) => setC9SideChoice(e.target.value as 'Defense' | 'Attack')}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-950 dark:text-slate-100 focus:border-[#0077CC] focus:outline-none"
                  >
                    <option value="Defense">Defense</option>
                    <option value="Attack">Attack</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Round #
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={roundNum}
                    onChange={(e) => setRoundNum(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs text-slate-950 dark:text-slate-100 focus:border-[#0077CC] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ) : (
            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              rows={11}
              spellCheck={false}
              aria-label="Match telemetry JSON input"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090C11] p-3.5 font-mono text-[11px] leading-relaxed text-slate-900 dark:text-slate-200 focus:border-[#0077CC] focus:outline-none"
            />
          )}

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F16] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={handleParseAndImport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0077CC] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0062A8] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{isLoading ? 'Parsing Telemetry...' : 'Load into War Room'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
