import { TrainingRule } from '../types/scouting';

export const DEFAULT_TRAINING_CORPUS: TrainingRule[] = [
  {
    id: 'tr-1',
    domain: 'Sniper & Duel',
    trigger: 'Operator, Op peek, Sniper sightline, Mid Top, C Long',
    instruction:
      'Never recommend dry-peeking an Operator angle (baseline ~24% duel win rate). Always pair a Controller smoke or Initiator flash/drone 1.5s before entry to push duel conversion above 65%.',
    exampleAnswer:
      'Smoke the Op perch at 1:35, flash past the corner on contact, and double-swing within 0.4s for the guaranteed trade.',
    active: true,
  },
  {
    id: 'tr-2',
    domain: 'Valorant Tactics',
    trigger: 'Utility stack, collision, A Tree, B Main, Rubble, split execute',
    instruction:
      'When 2+ opponent utilities overlap within 4.5s at a choke, instruct defenders to concede the initial 4 seconds of front space, break recon first, and counter-flash the doorway exit.',
    exampleAnswer:
      'Give front choke for 4s to dodge overlapping nade/recon, then fire Omen Paranoia down the corridor as the smoke blooms.',
    active: true,
  },
  {
    id: 'tr-3',
    domain: 'Economy',
    trigger: 'Eco, Stinger, Sheriff, Force buy, Bonus round, credits',
    instruction:
      'Against opponent Eco/Force rounds (Sheriffs/Stingers), mandate long-range spacing (>22m) and forbid solo close-corner peeks inside cramped alleys or garages.',
    exampleAnswer:
      'Play long crossfires only; anchor behind utility traps and protect rifle economy into the bonus cycle.',
    active: true,
  },
  {
    id: 'tr-4',
    domain: 'Engineering & Code',
    trigger: 'Python, PyCharm, TypeScript, WebStorm, GRID JSON, bug, error, API',
    instruction:
      'For coding, PyCharm, WebStorm, or GRID API questions, provide exact root cause, production-ready code fix, and verification command without hand-waving.',
    exampleAnswer:
      'Normalize GRID seriesState.games[0].teams safely with optional chaining and validate coordinate bounds before pushing to the War Room.',
    active: true,
  },
  {
    id: 'tr-5',
    domain: 'Valorant Tactics',
    trigger: 'Map veto, pick, ban, decider, bo3, bo5',
    instruction:
      'Compute map veto priorities by comparing Cloud9 win percentage delta against opponent strongest comfort map, prioritizing banning >15% negative differential maps first.',
    exampleAnswer:
      'Ban opponent high-win Lotus (49% vs 71%), pick Ascent (68% vs 54%), and float Haven as Series Decider.',
    active: true,
  },
  {
    id: 'tr-6',
    domain: 'General Problem',
    trigger: 'Hindi, Hinglish, explain, solve, strategy, math, plan, hackathon',
    instruction:
      'Solve ANY general, technical, math, business, or strategy problem step-by-step. Match the user language (Hindi, Hinglish, or English) clearly with root diagnosis, exact solution steps, and verification.',
    exampleAnswer:
      '1) Root Diagnosis -> 2) Concrete Step-by-Step Solution -> 3) Edge-Case Check & Action Plan.',
    active: true,
  },
  {
    id: 'tr-7',
    domain: 'Valorant Tactics',
    trigger: 'Post-plant, retake, spike, lurk, flank, Killjoy, Viper',
    instruction:
      'On retakes, track late sentinel lurks (Killjoy/Viper) via Alarmbot or Mid info before committing full utility onto site.',
    exampleAnswer:
      'Hold 1 player anti-flank for 6s before tapping spike; pinch simultaneously from two lanes with remaining smoke + flash.',
    active: true,
  },
  {
    id: 'tr-8',
    domain: 'General Problem',
    trigger: '30-sec callout, timeout, IGL, voice, comms',
    instruction:
      'Keep 30-second IGL timeout scripts punchy, under 55 words, naming exact agent roles and timings so players can execute immediately.',
    exampleAnswer:
      '"No dry peeks Mid. Smoke off barrier, break dart instantly, hold Tree anti-flash, and pinch together on contact."',
    active: true,
  },
];

export interface BenchmarkCase {
  id: string;
  query: string;
  expectedKeywords: string[];
  domain: string;
}

export const AI_BENCHMARK_CASES: BenchmarkCase[] = [
  {
    id: 'bm-1',
    query: 'Counter Opponent Operator peeking Mid Top',
    expectedKeywords: ['smoke', 'flash', 'dry', 'peek'],
    domain: 'Sniper & Duel',
  },
  {
    id: 'bm-2',
    query: 'Opponent is on Sheriff Stinger Eco round',
    expectedKeywords: ['long', 'crossfire', 'close', 'rifle'],
    domain: 'Economy',
  },
  {
    id: 'bm-3',
    query: 'How to fix GRID seriesState JSON parsing in Python?',
    expectedKeywords: ['seriesState', 'games', 'python', 'parse'],
    domain: 'Engineering & Code',
  },
  {
    id: 'bm-4',
    query: 'Give a 30-sec timeout callout for A Tree split',
    expectedKeywords: ['tree', 'smoke', 'flash', 'callout'],
    domain: 'Valorant Tactics',
  },
];
