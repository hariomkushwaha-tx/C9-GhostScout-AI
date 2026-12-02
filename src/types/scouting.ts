export type ValorantMapId = 'ascent' | 'haven' | 'lotus';

export type SimulationPhase = 'setup' | 'midround' | 'exec' | 'postplant';

export type AgentRole = 'Duelist' | 'Initiator' | 'Controller' | 'Sentinel';

export interface Vec2 {
  x: number; // 0..1000 SVG coordinate space
  y: number; // 0..1000 SVG coordinate space
}

export interface PlayerPhaseState {
  pos: Vec2;
  lookingAngle: number; // degrees
  alive: boolean;
  actionNote?: string;
}

export interface PlayerToken {
  id: string;
  team: 'c9' | 'opp';
  ign: string;
  agent: string;
  role: AgentRole;
  weapon: string;
  phases: Record<SimulationPhase, PlayerPhaseState>;
}

export interface UtilityNode {
  id: string;
  type: 'smoke' | 'recon' | 'flash' | 'molly' | 'trap';
  team: 'c9' | 'opp';
  ownerIgn: string;
  callout: string;
  pos: Vec2;
  radius: number;
  activePhases: SimulationPhase[];
}

export interface CounterMarker {
  id: string;
  callout: string;
  pos: Vec2;
  instruction: string;
  agent: string;
}

export interface HeatmapZone {
  id: string;
  x: number;
  y: number;
  radius: number;
  intensity: number; // 0.3..1.0
  category: 'utility' | 'duel' | 'lurk';
  callout: string;
  playerIgn?: string;
  frequencyText: string;
}

export interface RoundSimData {
  roundNumber: number;
  c9Score: number;
  oppScore: number;
  c9Side: 'Attack' | 'Defense';
  buyTypeC9: 'Full Buy' | 'Force Buy' | 'Eco' | 'Pistol';
  buyTypeOpp: 'Full Buy' | 'Force Buy' | 'Eco' | 'Pistol';
  c9BankAvg: number;
  oppBankAvg: number;
  headline: string;
  tacticalNote: string;
  players: PlayerToken[];
  utilities: UtilityNode[];
  recommendedCounters: CounterMarker[];
}

export interface OperatorPlaybookCard {
  id: string;
  ign: string;
  agent: string;
  role: AgentRole;
  signatureWeapon: string;
  aggressionIndex: number; // 0-100
  firstBloodRate: string;
  openingAngle: string;
  patternSummary: string;
  counterPlayRule: string;
  focusZone: Vec2;
}

export interface JarvisCardSet {
  threatPattern: {
    title: string;
    callout: string;
    confidence: string;
    summary: string;
    keyTrigger: string;
  };
  counterSetup: {
    title: string;
    positioning: string;
    utilityTiming: string;
    primaryAgent: string;
  };
  economyRiskCall: {
    title: string;
    buyDirective: string;
    ultDelta: string;
    riskLevel: 'Low' | 'Moderate' | 'High';
    rationale: string;
  };
  teamCallout30s: {
    title: string;
    durationLabel: string;
    script: string;
  };
}

export type TrainingDomain =
  | 'Valorant Tactics'
  | 'Sniper & Duel'
  | 'Economy'
  | 'Engineering & Code'
  | 'General Problem';

export interface TrainingRule {
  id: string;
  domain: TrainingDomain;
  trigger: string;
  instruction: string;
  exampleAnswer: string;
  active: boolean;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export type ReasoningMode = 'fast' | 'deep';

export type SkillLens = 'general' | 'code' | 'study' | 'writing' | 'esports';

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'file';
  dataBase64?: string;
  previewUrl?: string;
  textContent?: string;
  sizeLabel: string;
}

export interface TacticalMessage {
  id: string;
  sender: 'user' | 'jarvis';
  text: string;
  timestamp: string;
  contextLabel?: string;
  modeUsed?: 'tactical' | 'universal';
  cards?: JarvisCardSet;
  solutionMarkdown?: string;
  sources?: GroundingSource[];
  attachmentNames?: string[];
  queryForRegen?: string;
}

export interface TeamTendencyStat {
  label: string;
  value: string;
  detail: string;
}

export interface MapVetoEntry {
  map: string;
  c9WinPct: number;
  oppWinPct: number;
  recommendation: 'PICK' | 'PICK 2' | 'DECIDER' | 'BAN';
}

export interface MatchScenario {
  id: string;
  shortLabel: string;
  title: string;
  tournament: string;
  mapId: ValorantMapId;
  mapName: string;
  c9TeamName: string;
  opponentTeam: string;
  opponentTag: string;
  scoreSummary: string;
  overview: string;
  teamTendencies: TeamTendencyStat[];
  mapVetoPool?: MapVetoEntry[];
  suggestedPrompts: string[];
  rounds: RoundSimData[];
  heatmapZones: HeatmapZone[];
  playbooks: OperatorPlaybookCard[];
  jetbrainsMeta: {
    pycharmParser: string;
    webstormComponent: string;
    pythonSnippet: string;
  };
}
