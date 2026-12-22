import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WORKSPACE_DIR = process.env.VERCEL
  ? path.join('/tmp', '.ghostscout-data')
  : path.resolve(__dirname, '.ghostscout-data');
const WORKSPACE_FILE = path.join(WORKSPACE_DIR, 'workspace.json');

interface WorkspaceStore {
  customScenarios: Record<string, unknown>[];
  customRules: Record<string, unknown>[];
}

function readWorkspace(): WorkspaceStore {
  try {
    if (!fs.existsSync(WORKSPACE_FILE)) {
      return { customScenarios: [], customRules: [] };
    }
    const parsed = JSON.parse(fs.readFileSync(WORKSPACE_FILE, 'utf-8'));
    return {
      customScenarios: Array.isArray(parsed.customScenarios) ? parsed.customScenarios : [],
      customRules: Array.isArray(parsed.customRules) ? parsed.customRules : [],
    };
  } catch {
    return { customScenarios: [], customRules: [] };
  }
}

function writeWorkspace(next: WorkspaceStore): void {
  try {
    if (!fs.existsSync(WORKSPACE_DIR)) {
      fs.mkdirSync(WORKSPACE_DIR, { recursive: true });
    }
    fs.writeFileSync(WORKSPACE_FILE, JSON.stringify(next, null, 2), 'utf-8');
  } catch {
    // Ignore write failure on read-only environments
  }
}

const app = express();
app.use(express.json({ limit: '10mb' }));

const FAST_MODEL = 'gemini-3.1-flash-lite';
const SMART_MODEL = 'gemini-4-hydrogen';
let cachedAiClient: { key: string; client: GoogleGenAI } | null = null;

function getAiClient(apiKey: string): GoogleGenAI {
  if (cachedAiClient && cachedAiClient.key === apiKey) {
    return cachedAiClient.client;
  }
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  cachedAiClient = { key: apiKey, client };
  return client;
}

function formatCompactPlaybooks(playbooks: unknown): string {
  if (!Array.isArray(playbooks) || playbooks.length === 0) return 'None';
  return playbooks
    .slice(0, 5)
    .map((p) => {
      const rec = p as Record<string, unknown>;
      return `${String(rec.ign || '')} (${String(rec.agent || '')}, ${String(rec.signatureWeapon || 'Vandal')}): ${String(
        rec.openingAngle || ''
      )} | Counter: ${String(rec.counterPlayRule || '')}`;
    })
    .join('\n');
}

function shouldUseSearchGrounding(_query: string, explicitFlag?: boolean): boolean {
  return explicitFlag === true;
}

function hasUrlsInPrompt(query: string): boolean {
  return /https?:\/\/[^\s]+/i.test(query);
}

function getSkillLensInstruction(lens: unknown): string {
  switch (lens) {
    case 'code':
      return (
        'Active Specialist Mode: Principal Software Architect & Systems Debugger. ' +
        'Diagnose root causes precisely, deliver complete production-ready code inside labeled fenced blocks, highlight time/space complexity & edge cases, and give exact verification commands.'
      );
    case 'study':
      return (
        'Active Specialist Mode: Frontier STEM Tutor & Olympiad Problem Solver. ' +
        'Derive every math, physics, CS, or logic problem step-by-step with clear formulas, intuitive analogies, edge-case checks, and a bold verified final answer.'
      );
    case 'writing':
      return (
        'Active Specialist Mode: Executive Strategist, Product Writer & Analyst. ' +
        'Deliver crisp executive summaries, persuasive memos, structured Markdown comparison tables, hackathon pitches, and actionable decision matrices.'
      );
    case 'esports':
      return (
        'Active Specialist Mode: Cloud9 VCT Head Analyst & Tactical IGL Coach. ' +
        'Ground every answer in the live match telemetry, economy math, map callout timings, utility collision windows, and BO3 veto win deltas. Include exact 30-second comms when helpful.'
      );
    default:
      return (
        'Active Specialist Mode: Frontier Universal AI Assistant. ' +
        'Calibrate depth to the question: be crisp and direct for quick greetings or simple facts, and deeply structured with Markdown headings, comparison tables, code blocks, and step-by-step reasoning for complex tasks.'
      );
  }
}

function buildMultimodalContents(params: {
  query: string;
  matchContext?: string;
  history?: unknown;
  attachments?: unknown;
  includeMatchContext?: boolean;
}) {
  const { query, matchContext, history, attachments, includeMatchContext } = params;
  const historyText = Array.isArray(history)
    ? history
        .slice(-6)
        .map(
          (m: Record<string, unknown>) =>
            `${m.sender === 'user' ? 'User' : 'Assistant'}: ${String(m.text || '').slice(0, 600)}`
        )
        .join('\n')
    : '';

  const textFiles: string[] = [];
  const imageParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];

  if (Array.isArray(attachments)) {
    for (const raw of attachments.slice(0, 4)) {
      const att = raw as Record<string, unknown>;
      const name = String(att.name || 'attachment');
      const mimeType = String(att.mimeType || '');
      if (att.kind === 'image' && typeof att.dataBase64 === 'string' && att.dataBase64.length > 0) {
        imageParts.push({
          inlineData: {
            mimeType: mimeType.startsWith('image/') ? mimeType : 'image/png',
            data: att.dataBase64,
          },
        });
      } else if (typeof att.textContent === 'string' && att.textContent.trim().length > 0) {
        textFiles.push(`--- Attached File: ${name} ---\n${att.textContent.slice(0, 24000)}`);
      }
    }
  }

  const combinedText = [
    includeMatchContext && matchContext ? `Active Match Telemetry Context:\n${String(matchContext)}` : '',
    textFiles.length > 0 ? textFiles.join('\n\n') : '',
    historyText ? `Conversation History:\n${historyText}` : '',
    `User Request:\n${query}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  if (imageParts.length > 0) {
    return {
      parts: [...imageParts, { text: combinedText }],
    };
  }
  return combinedText;
}

function formatTrainedRules(trainedRules: unknown): string {
  if (!Array.isArray(trainedRules) || trainedRules.length === 0) return '';
  const active = trainedRules
    .filter(
      (r): r is Record<string, unknown> =>
        Boolean(r && typeof r === 'object' && (r as Record<string, unknown>).active !== false)
    )
    .slice(0, 16);
  if (active.length === 0) return '';
  return (
    '\n\nCALIBRATED TRAINING RULES & FEW-SHOT PLAYBOOK:\n' +
    active
      .map(
        (r, i) =>
          `${i + 1}. [${String(r.domain || 'Rule')}] When "${String(r.trigger || '')}" -> ${String(
            r.instruction || ''
          )} (Example: ${String(r.exampleAnswer || '')})`
      )
      .join('\n')
  );
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || 'Gemini request failed.');
  const lower = raw.toLowerCase();
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Gemini API quota/rate limit reached (429 RESOURCE_EXHAUSTED). Upgrade quota in Settings > Secrets or click "Switch to Instant" for zero-key problem solving.',
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand') || lower.includes('timeout') || lower.includes('aborted')) {
    return {
      status: 503,
      message:
        'Google Gemini servers are experiencing temporary high demand (503). Your API key is fine — tap "Retry Live AI" or click "Use Instant Engine & Answer Now" below.',
    };
  }
  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return {
      status: 403,
      message:
        'Gemini API key permission denied or invalid. Verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  return { status: 502, message: raw };
}

function isTransient503Error(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err || '').toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('timeout') ||
    msg.includes('aborted')
  );
}

function getModelCandidates(preferDeep: boolean): Array<{ model: string; thinking: ThinkingLevel; label: string }> {
  if (preferDeep) {
    return [
      { model: SMART_MODEL, thinking: ThinkingLevel.HIGH, label: 'Hydrogen Deep Think' },
      { model: FAST_MODEL, thinking: ThinkingLevel.MEDIUM, label: 'Flash Lite Deep (Auto Failover)' },
    ];
  }
  return [
    { model: FAST_MODEL, thinking: ThinkingLevel.MINIMAL, label: 'Flash Lite' },
    { model: SMART_MODEL, thinking: ThinkingLevel.LOW, label: 'Hydrogen (Auto Failover)' },
  ];
}

async function withGeminiRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let attempt = 0;
  while (true) {
    const startedAt = Date.now();
    try {
      return await fn();
    } catch (err) {
      const elapsed = Date.now() - startedAt;
      if (attempt < maxRetries && isTransient503Error(err) && elapsed < 4500) {
        attempt += 1;
        await new Promise((resolve) => setTimeout(resolve, 450 * attempt));
        continue;
      }
      throw err;
    }
  }
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

// Workspace Persistence Routes (Custom Imported Matches & Trained AI Rules)
app.get('/api/workspace', (_req, res) => {
  res.json(readWorkspace());
});

app.post('/api/workspace/rules', (req, res) => {
  const { rules } = req.body ?? {};
  if (!Array.isArray(rules)) {
    res.status(400).json({ error: 'rules array required' });
    return;
  }
  const current = readWorkspace();
  const next: WorkspaceStore = { ...current, customRules: rules };
  writeWorkspace(next);
  res.json({ ok: true, count: rules.length });
});

app.delete('/api/workspace/scenarios/:id', (req, res) => {
  const targetId = req.params.id;
  const current = readWorkspace();
  const next: WorkspaceStore = {
    ...current,
    customScenarios: current.customScenarios.filter((s) => s.id !== targetId),
  };
  writeWorkspace(next);
  res.json({ ok: true });
});

// Real PyCharm / Python 3 Telemetry Collision Parser Execution Endpoint
app.post('/api/run-python-parser', (req, res) => {
  try {
    const payload = req.body ?? {};
    const t0 = Date.now();
    const scriptPath = path.resolve(__dirname, 'scouting/ghostscout_parser.py');
    const proc = spawnSync('python3', [scriptPath, '--stdin'], {
      input: JSON.stringify(payload),
      encoding: 'utf-8',
      timeout: 5000,
    });

    if (!proc.error && proc.status === 0) {
      const parsed = JSON.parse(proc.stdout.trim() || '{}');
      res.json({
        ok: true,
        runtimeMs: Date.now() - t0,
        pythonExecutable: 'python3',
        script: 'scouting/ghostscout_parser.py',
        output: parsed,
      });
      return;
    }

    // Serverless Node fallback if python3 binary is not installed in container
    const rawEvents: Record<string, unknown>[] = Array.isArray(payload.events)
      ? payload.events
      : [];
    const oppEvents = rawEvents.filter((e) => String(e.team || 'opp') === 'opp');
    const clusters: Record<string, unknown>[] = [];
    for (let i = 0; i < oppEvents.length; i += 1) {
      const a = oppEvents[i];
      for (let j = i + 1; j < oppEvents.length; j += 1) {
        const b = oppEvents[j];
        const dist = Math.hypot(Number(a.x ?? 500) - Number(b.x ?? 500), Number(a.y ?? 500) - Number(b.y ?? 500));
        const dt = Math.abs(Number(a.ts ?? 0) - Number(b.ts ?? 0));
        if (dist <= 135 && dt <= 5.0) {
          clusters.push({
            callout: String(a.callout || 'Site Choke'),
            x: Math.round((Number(a.x ?? 500) + Number(b.x ?? 500)) / 2),
            y: Math.round((Number(a.y ?? 500) + Number(b.y ?? 500)) / 2),
            radius: 66,
            category: 'utility',
            intensity: 0.88,
            frequencyText: `Collision (${Math.round(dist)}px, ${dt.toFixed(1)}s window)`,
          });
        }
      }
    }
    res.json({
      ok: true,
      runtimeMs: Date.now() - t0,
      pythonExecutable: 'node-serverless-mirror',
      script: 'scouting/ghostscout_parser.py',
      output: {
        map: payload.map || 'ascent',
        opponentTeam: payload.opponentTeam || 'Opponent',
        opponentTag: payload.opponentTag || 'OPP',
        roundNumber: payload.roundNumber || 14,
        c9Side: payload.c9Side || 'Defender',
        tacticalNote: `Detected ${clusters.length} utility collision window(s) across ${oppEvents.length} opponent events.`,
        events: clusters,
        players: payload.players || [],
      },
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to execute Python parser.',
    });
  }
});

// Live Gemini Tactical Scouting Endpoint (returns 4 structured Jarvis cards)
app.post('/api/scout', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured in Secrets. Use Instant Engine (zero-key mode) or configure a Gemini API key in Settings > Secrets.',
    });
    return;
  }

  const {
    query,
    scenarioTitle,
    mapName,
    opponentTeam,
    roundNumber,
    roundHeadline,
    roundNote,
    buyTypeC9,
    buyTypeOpp,
    c9BankAvg,
    oppBankAvg,
    playbooks,
    trainedRules,
  } = req.body ?? {};

  if (!query || typeof query !== 'string') {
    res.status(400).json({ error: 'Missing tactical query string.' });
    return;
  }

  try {
    const ai = getAiClient(apiKey);

    const systemInstruction =
      'You are GhostScout Jarvis, an elite Cloud9 VALORANT tactical analyst. ' +
      'Respond strictly in JSON matching the schema. Be ultra-concise and sharp: ' +
      'every summary/positioning/rationale field under 22 words; 30-sec callout under 45 words. ' +
      'Match user language (Hindi/Hinglish/English) while keeping map callouts clear.' +
      formatTrainedRules(trainedRules);

    const prompt = [
      `Match: ${scenarioTitle || 'Cloud9 Match'} | ${mapName || 'Ascent'} vs ${opponentTeam || 'Opponent'}`,
      `Round ${roundNumber || 14}: ${roundHeadline || ''} — ${roundNote || ''}`,
      `Economy: C9 ${buyTypeC9 || 'Full Buy'} (${c9BankAvg || 4200}) vs Opp ${buyTypeOpp || 'Full Buy'} (${oppBankAvg || 4000})`,
      `Roster:\n${formatCompactPlaybooks(playbooks)}`,
      `Query: ${query}`,
    ].join('\n');

    const candidates = getModelCandidates(false);
    let response = null;
    let usedModel = FAST_MODEL;
    let lastErr: unknown = null;

    for (let idx = 0; idx < candidates.length; idx += 1) {
      const cand = candidates[idx];
      try {
        response = await withGeminiRetry(
          () =>
            ai.models.generateContent({
              model: cand.model,
              contents: prompt,
              config: {
                abortSignal: AbortSignal.timeout(9000),
                systemInstruction,
                thinkingConfig: { thinkingLevel: cand.thinking },
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    threatPattern: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        callout: { type: Type.STRING },
                        confidence: { type: Type.STRING },
                        summary: { type: Type.STRING },
                        keyTrigger: { type: Type.STRING },
                      },
                      required: ['title', 'callout', 'confidence', 'summary', 'keyTrigger'],
                    },
                    counterSetup: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        positioning: { type: Type.STRING },
                        utilityTiming: { type: Type.STRING },
                        primaryAgent: { type: Type.STRING },
                      },
                      required: ['title', 'positioning', 'utilityTiming', 'primaryAgent'],
                    },
                    economyRiskCall: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        buyDirective: { type: Type.STRING },
                        ultDelta: { type: Type.STRING },
                        riskLevel: { type: Type.STRING },
                        rationale: { type: Type.STRING },
                      },
                      required: ['title', 'buyDirective', 'ultDelta', 'riskLevel', 'rationale'],
                    },
                    teamCallout30s: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        durationLabel: { type: Type.STRING },
                        script: { type: Type.STRING },
                      },
                      required: ['title', 'durationLabel', 'script'],
                    },
                  },
                  required: ['threatPattern', 'counterSetup', 'economyRiskCall', 'teamCallout30s'],
                },
              },
            }),
          idx === candidates.length - 1 ? 1 : 0
        );
        usedModel = cand.model;
        break;
      } catch (err) {
        lastErr = err;
        if (isTransient503Error(err) && idx < candidates.length - 1) {
          continue;
        }
        throw err;
      }
    }

    if (!response) {
      throw lastErr || new Error('Gemini unavailable');
    }

    const rawText = response.text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned an empty tactical briefing.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({ cards: parsed, model: usedModel });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Universal Problem-Solver AI Streaming Endpoint (Flash Lite Fast / Hydrogen Deep Think + Multimodal + Search)
app.post('/api/ai/solve-stream', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured in Secrets. Configure a Gemini API key in Settings > Secrets to run GhostScout Omni AI.',
    });
    return;
  }

  const {
    query,
    matchContext,
    history,
    trainedRules,
    reasoningMode,
    webSearch,
    skillLens,
    attachments,
  } = req.body ?? {};
  if (!query || typeof query !== 'string') {
    res.status(400).json({ error: 'Missing problem prompt.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  try {
    const ai = getAiClient(apiKey);
    const isDeep = reasoningMode === 'deep';
    const candidates = getModelCandidates(isDeep);
    let useSearch = shouldUseSearchGrounding(query, Boolean(webSearch));
    let useUrlContext = hasUrlsInPrompt(query);
    let searchFallbackUsed = false;

    const systemInstruction =
      'You are GhostScout Omni AI — a frontier-grade, adaptive universal intelligence combining deep analytical reasoning, production engineering, STEM rigor, and VCT tactical analytics. ' +
      `${getSkillLensInstruction(skillLens)} ` +
      'Always respond in the exact language and script of the user (Hindi, Hinglish, or English). ' +
      'Structure complex responses with clean Markdown headings, numbered steps, tables, or fenced language code blocks; keep casual greetings brief and natural. Never output vague filler.' +
      formatTrainedRules(trainedRules);

    const contents = buildMultimodalContents({
      query,
      matchContext,
      history,
      attachments,
      includeMatchContext:
        skillLens === 'esports' ||
        /\b(c9|cloud9|ascent|haven|lotus|jett|sova|omen|viper|killjoy|round|eco|map|veto|match|grid)\b/i.test(query),
    });

    const collectedSources: { title: string; uri: string }[] = [];
    const seenUris = new Set<string>();
    let activeLabel = candidates[0].label;
    let emittedAnyDelta = false;
    let succeeded = false;
    let lastErr: unknown = null;

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const keepalive = setInterval(() => {
      if (!res.writableEnded && !clientClosed) {
        res.write(': keepalive\n\n');
      }
    }, 3000);

    try {
      const perAttemptTimeoutMs = isDeep ? 15000 : 8500;
      for (let idx = 0; idx < candidates.length; idx += 1) {
        if (clientClosed) break;
        const cand = candidates[idx];
        activeLabel = cand.label;

        const runStream = async (withSearch: boolean, withUrl: boolean) => {
          const tools: Array<Record<string, Record<string, never>>> = [];
          if (withSearch) tools.push({ googleSearch: {} });
          if (withUrl) tools.push({ urlContext: {} });
          return ai.models.generateContentStream({
            model: cand.model,
            contents,
            config: {
              abortSignal: AbortSignal.timeout(perAttemptTimeoutMs),
              systemInstruction,
              thinkingConfig: { thinkingLevel: cand.thinking },
              ...(tools.length > 0 ? { tools } : {}),
            },
          });
        };

        try {
          let stream = await withGeminiRetry(async () => {
            try {
              return await runStream(useSearch, useUrlContext);
            } catch (streamInitErr) {
              const msg =
                streamInitErr instanceof Error ? streamInitErr.message.toLowerCase() : '';
              if (
                (useSearch || useUrlContext) &&
                (msg.includes('429') ||
                  msg.includes('resource_exhausted') ||
                  msg.includes('quota') ||
                  msg.includes('unsupported') ||
                  msg.includes('400'))
              ) {
                useSearch = false;
                useUrlContext = false;
                searchFallbackUsed = true;
                return await runStream(false, false);
              }
              throw streamInitErr;
            }
          }, 1);

          for await (const chunk of stream) {
            if (clientClosed) break;
            const textChunk = chunk.text;
            if (textChunk) {
              emittedAnyDelta = true;
              res.write(`data: ${JSON.stringify({ delta: textChunk })}\n\n`);
            }
            const rawChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
            if (Array.isArray(rawChunks)) {
              for (const ch of rawChunks) {
                const web = (ch as { web?: { uri?: string; title?: string } }).web;
                if (web?.uri && !seenUris.has(web.uri)) {
                  seenUris.add(web.uri);
                  collectedSources.push({ title: web.title || web.uri, uri: web.uri });
                }
              }
            }
          }

          if (emittedAnyDelta || clientClosed) {
            succeeded = emittedAnyDelta;
            break;
          }
          if (idx < candidates.length - 1) {
            continue;
          }
        } catch (candErr) {
          lastErr = candErr;
          if (!emittedAnyDelta && isTransient503Error(candErr) && idx < candidates.length - 1) {
            continue;
          }
          throw candErr;
        }
      }
    } finally {
      clearInterval(keepalive);
    }

    if (clientClosed) {
      if (!res.writableEnded) res.end();
      return;
    }

    if (!succeeded || !emittedAnyDelta) {
      throw lastErr || new Error('Gemini returned an empty stream. Please retry.');
    }

    const capabilities: string[] = [];
    if (useSearch) capabilities.push('Web Search');
    if (useUrlContext) capabilities.push('URL Reader');
    if (searchFallbackUsed) capabilities.push('Direct');
    const modelLabel =
      capabilities.length > 0
        ? `${activeLabel} · ${capabilities.join(' + ')}`
        : `${activeLabel} · Streaming`;
    res.write(
      `data: ${JSON.stringify({
        done: true,
        sources: collectedSources.slice(0, 5),
        model: modelLabel,
      })}\n\n`
    );
    res.end();
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
    res.end();
  }
});

// Universal Problem-Solver AI Non-Streaming Fallback Endpoint
app.post('/api/ai/solve', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured in Secrets. Configure a Gemini API key in Settings > Secrets to run Universal Problem Solver.',
    });
    return;
  }

  const {
    query,
    matchContext,
    history,
    trainedRules,
    reasoningMode,
    webSearch,
    skillLens,
    attachments,
  } = req.body ?? {};
  if (!query || typeof query !== 'string') {
    res.status(400).json({ error: 'Missing problem prompt.' });
    return;
  }

  try {
    const ai = getAiClient(apiKey);
    const isDeep = reasoningMode === 'deep';
    const candidates = getModelCandidates(isDeep);
    let useSearch = shouldUseSearchGrounding(query, Boolean(webSearch));

    const systemInstruction =
      'You are GhostScout Omni AI — a frontier-grade, universal AI assistant. ' +
      `${getSkillLensInstruction(skillLens)} ` +
      'Respond in the exact language of the user (Hindi, Hinglish, or English) using clean Markdown.' +
      formatTrainedRules(trainedRules);

    const contents = buildMultimodalContents({
      query,
      matchContext,
      history,
      attachments,
      includeMatchContext: skillLens === 'esports',
    });

    let response = null;
    let activeLabel = candidates[0].label;
    let lastErr: unknown = null;

    for (let idx = 0; idx < candidates.length; idx += 1) {
      const cand = candidates[idx];
      activeLabel = cand.label;
      try {
        response = await withGeminiRetry(
          () =>
            ai.models.generateContent({
              model: cand.model,
              contents,
              config: {
                abortSignal: AbortSignal.timeout(9500),
                systemInstruction,
                thinkingConfig: { thinkingLevel: cand.thinking },
                ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
              },
            }),
          idx === candidates.length - 1 ? 1 : 0
        );
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (useSearch && (msg.includes('429') || msg.includes('resource_exhausted') || msg.includes('quota'))) {
          useSearch = false;
          response = await ai.models.generateContent({
            model: cand.model,
            contents,
            config: {
              abortSignal: AbortSignal.timeout(9500),
              systemInstruction,
              thinkingConfig: { thinkingLevel: cand.thinking },
            },
          });
          break;
        }
        lastErr = err;
        if (isTransient503Error(err) && idx < candidates.length - 1) {
          continue;
        }
        throw err;
      }
    }

    if (!response) {
      throw lastErr || new Error('Omni AI returned an empty response.');
    }

    const solution = response.text?.trim();
    if (!solution) {
      res.status(502).json({ error: 'Omni AI returned an empty response.' });
      return;
    }

    const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    const sources = Array.isArray(rawChunks)
      ? rawChunks
          .map((ch) => {
            const web = (ch as { web?: { uri?: string; title?: string } }).web;
            if (!web?.uri) return null;
            return {
              title: web.title || web.uri,
              uri: web.uri,
            };
          })
          .filter((s): s is { title: string; uri: string } => Boolean(s))
          .slice(0, 5)
      : [];

    res.json({
      solution,
      sources,
      model: useSearch ? `${activeLabel} · Web Search` : `${activeLabel} · Instant`,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Custom Match Telemetry Parser Endpoint (Ingests VALORANT / GRID JSON into War Room Scenario)
app.post('/api/parse-match', (req, res) => {
  try {
    const rawInput = req.body;
    if (!rawInput || typeof rawInput !== 'object') {
      res.status(400).json({ error: 'Invalid JSON payload.' });
      return;
    }

    // Native GRID Esports Data Series State normalization
    const gridRoot =
      rawInput.seriesState && typeof rawInput.seriesState === 'object'
        ? (rawInput.seriesState as Record<string, unknown>)
        : rawInput;
    const gridGames = Array.isArray(gridRoot.games)
      ? (gridRoot.games as Record<string, unknown>[])
      : null;

    let body: Record<string, unknown> = rawInput as Record<string, unknown>;
    let isGridFormat = false;

    if (gridGames && gridGames.length > 0) {
      isGridFormat = true;
      const g0 = gridGames[0];
      const mapObj = g0.map as Record<string, unknown> | undefined;
      const teams = Array.isArray(g0.teams)
        ? (g0.teams as Record<string, unknown>[])
        : [];
      const oppGridTeam =
        teams.find((t) => !String(t.name || '').toLowerCase().includes('cloud9')) ||
        teams[1] ||
        teams[0] ||
        {};
      const c9GridTeam =
        teams.find((t) => String(t.name || '').toLowerCase().includes('cloud9')) ||
        teams[0] ||
        {};

      const gridPlayers = Array.isArray(oppGridTeam.players)
        ? (oppGridTeam.players as Record<string, unknown>[])
        : [];

      const mappedPlayers = gridPlayers.map((gp, idx) => {
        const charObj = gp.character as Record<string, unknown> | undefined;
        const kills = Number(gp.kills ?? 12);
        const deaths = Math.max(1, Number(gp.deaths ?? 10));
        const kdRatio = Number((kills / deaths).toFixed(2));
        const weaponCounts = gp.weaponKills as Record<string, number> | undefined;
        const topWeapon = weaponCounts
          ? Object.entries(weaponCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Vandal'
          : idx === 0
            ? 'Operator'
            : 'Vandal';
        return {
          ign: String(gp.name || `grid_player_${idx + 1}`),
          agent: String(charObj?.name || 'Jett'),
          role: idx === 0 ? 'Duelist' : idx === 1 ? 'Initiator' : idx === 2 ? 'Controller' : 'Sentinel',
          weapon: topWeapon,
          aggressionIndex: Math.min(96, Math.max(45, Math.round(58 + kdRatio * 18))),
          firstBloodRate: `${Math.min(34, Math.round(12 + kdRatio * 8))}.4%`,
          openingAngle: idx === 0 ? 'Mid Top / Main Op Line' : 'Site Choke Support',
          patternSummary: `GRID Series State: ${kills}K / ${deaths}D (${kdRatio} K/D), top weapon ${topWeapon}.`,
          counterPlayRule:
            topWeapon.toLowerCase().includes('operator')
              ? 'Deny early Operator sightline with Controller smoke + Initiator flash before swinging.'
              : 'Stack trade crossfire outside choke utility radius.',
          x: 340 + idx * 105,
          y: 365 + (idx % 2) * 55,
        };
      });

      const gridSegments = Array.isArray(g0.segments)
        ? (g0.segments as Record<string, unknown>[])
        : [];
      const mappedEvents =
        gridSegments.length > 0
          ? gridSegments.slice(0, 4).map((seg, idx) => ({
              callout: String(seg.id || `Choke ${idx + 1}`),
              x: 420 + idx * 75,
              y: 350 + (idx % 2) * 45,
              radius: 66,
              intensity: 0.88,
              category: idx === 0 ? 'duel' : 'utility',
              frequencyText: `GRID Segment ${idx + 1} cluster`,
            }))
          : [
              {
                callout: 'Mid / Main Stack',
                x: 495,
                y: 360,
                radius: 68,
                intensity: 0.9,
                category: 'utility',
                frequencyText: 'GRID Series State tactical hotspot',
              },
              {
                callout: 'Primary Entry Choke',
                x: 530,
                y: 385,
                radius: 62,
                intensity: 0.84,
                category: 'duel',
                frequencyText: 'Opening engagement overlap',
              },
            ];

      body = {
        ...rawInput,
        map: String(mapObj?.name || rawInput.map || 'ascent'),
        opponentTeam: String(oppGridTeam.name || 'GRID Opponent'),
        opponentTag: String(oppGridTeam.name || 'OPP').slice(0, 3).toUpperCase(),
        c9TeamName: String(c9GridTeam.name || 'Cloud9 Blue'),
        c9Score: Number(c9GridTeam.score ?? 8),
        oppScore: Number(oppGridTeam.score ?? 7),
        scoreSummary: `${Number(c9GridTeam.score ?? 8)} – ${Number(oppGridTeam.score ?? 7)} (GRID Live)`,
        tournament: String(rawInput.tournament || 'GRID Esports Series State Import'),
        roundNumber: Number(gridSegments.length || 15),
        events: mappedEvents,
        players: mappedPlayers,
      };
    }

    const rawMap = String(body.map || body.mapId || 'ascent').toLowerCase();
    const mapId = rawMap === 'haven' || rawMap === 'lotus' ? rawMap : 'ascent';
    const mapName = mapId.charAt(0).toUpperCase() + mapId.slice(1);
    const opponentTeam = String(body.opponentTeam || body.opponent || 'Custom Scrim Roster');
    const opponentTag = String(body.opponentTag || opponentTeam.slice(0, 3).toUpperCase());
    const c9TeamName = String(body.c9TeamName || 'Cloud9 Blue');
    const roundNumber = Number(body.roundNumber || 13);
    const c9Side = body.c9Side === 'Attack' ? 'Attack' : 'Defense';

    const rawEvents: Record<string, unknown>[] = Array.isArray(body.events)
      ? (body.events as Record<string, unknown>[])
      : [];
    const rawPlayers: Record<string, unknown>[] = Array.isArray(body.players)
      ? (body.players as Record<string, unknown>[])
      : [];
    void isGridFormat;

    // Build heatmap zones from incoming telemetry events
    const heatmapZones =
      rawEvents.length > 0
        ? rawEvents.slice(0, 6).map((ev: Record<string, unknown>, idx: number) => ({
            id: `custom-hz-${idx}`,
            x: Math.min(840, Math.max(160, Number(ev.x ?? 480 + idx * 45))),
            y: Math.min(760, Math.max(180, Number(ev.y ?? 340 + idx * 35))),
            radius: Number(ev.radius ?? 62),
            intensity: Math.min(1, Math.max(0.35, Number(ev.intensity ?? 0.82))),
            category:
              ev.category === 'duel' || ev.category === 'lurk' ? ev.category : 'utility',
            callout: String(ev.callout || ev.zone || 'Mid Control'),
            playerIgn: ev.playerIgn ? String(ev.playerIgn) : undefined,
            frequencyText: String(ev.frequencyText || ev.note || 'Parsed telemetry hotspot'),
          }))
        : [
            {
              id: 'custom-hz-default',
              x: 520,
              y: 420,
              radius: 66,
              intensity: 0.85,
              category: 'utility',
              callout: 'Mid Contested Zone',
              frequencyText: 'Default telemetry hotspot',
            },
          ];

    // Build opponent playbooks from incoming players or generate defaults
    const playbooks =
      rawPlayers.length > 0
        ? rawPlayers.slice(0, 5).map((pl: Record<string, unknown>, idx: number) => ({
            id: `custom-pb-${idx}`,
            ign: String(pl.ign || `player_${idx + 1}`),
            agent: String(pl.agent || 'Jett'),
            role:
              pl.role === 'Initiator' || pl.role === 'Controller' || pl.role === 'Sentinel'
                ? pl.role
                : 'Duelist',
            signatureWeapon: String(pl.weapon || 'Vandal'),
            aggressionIndex: Math.min(99, Math.max(20, Number(pl.aggressionIndex ?? 72))),
            firstBloodRate: String(pl.firstBloodRate || '21.0%'),
            openingAngle: String(pl.openingAngle || 'Main Choke Contest'),
            patternSummary: String(
              pl.patternSummary || 'Parsed from custom scrim telemetry stream.'
            ),
            counterPlayRule: String(
              pl.counterPlayRule || 'Trade spacing with Initiator flash before peeking.'
            ),
            focusZone: {
              x: Number(pl.x ?? heatmapZones[0].x),
              y: Number(pl.y ?? heatmapZones[0].y),
            },
          }))
        : [
            {
              id: 'custom-pb-0',
              ign: 'scrim_op',
              agent: 'Jett',
              role: 'Duelist',
              signatureWeapon: 'Operator',
              aggressionIndex: 84,
              firstBloodRate: '24.5%',
              openingAngle: 'Mid Top / Main',
              patternSummary: 'Aggressive early pick focus detected from imported telemetry.',
              counterPlayRule: 'Smoke primary sightline at 1:35 and double-swing off flash.',
              focusZone: { x: heatmapZones[0].x, y: heatmapZones[0].y },
            },
          ];

    // Build 10 player tokens for 2D replay
    const c9Defaults = [
      { ign: 'oxy', agent: 'Jett', role: 'Duelist', weapon: 'Vandal', x: 520, y: 260 },
      { ign: 'xeppaa', agent: 'KAY/O', role: 'Initiator', weapon: 'Vandal', x: 640, y: 310 },
      { ign: 'vanity', agent: 'Omen', role: 'Controller', weapon: 'Phantom', x: 370, y: 270 },
      { ign: 'runi', agent: 'Sova', role: 'Initiator', weapon: 'Vandal', x: 740, y: 275 },
      { ign: 'moose', agent: 'Killjoy', role: 'Sentinel', weapon: 'Phantom', x: 245, y: 300 },
    ];

    const oppTokens = playbooks.map((pb, idx) => {
      const startX = 240 + idx * 125;
      const startY = 690;
      const targetX = pb.focusZone.x;
      const targetY = pb.focusZone.y;
      return {
        id: `custom-opp-${idx}`,
        team: 'opp',
        ign: pb.ign,
        agent: pb.agent,
        role: pb.role,
        weapon: pb.signatureWeapon,
        phases: {
          setup: { pos: { x: startX, y: startY }, lookingAngle: 0, alive: true, actionNote: pb.openingAngle },
          midround: {
            pos: { x: Math.round((startX + targetX) / 2), y: Math.round((startY + targetY) / 2) },
            lookingAngle: 10,
            alive: true,
            actionNote: 'Scaling toward hotspot',
          },
          exec: { pos: { x: targetX, y: targetY }, lookingAngle: 350, alive: true, actionNote: pb.patternSummary },
          postplant: {
            pos: { x: targetX + 20, y: targetY - 25 },
            lookingAngle: 330,
            alive: idx !== 1,
            actionNote: idx === 1 ? 'Traded during exec' : 'Post-plant hold',
          },
        },
      };
    });

    const c9Tokens = c9Defaults.map((c, idx) => ({
      id: `custom-c9-${idx}`,
      team: 'c9',
      ign: c.ign,
      agent: c.agent,
      role: c.role,
      weapon: c.weapon,
      phases: {
        setup: { pos: { x: c.x, y: c.y }, lookingAngle: 180, alive: true, actionNote: 'Default setup' },
        midround: { pos: { x: c.x + 15, y: c.y + 20 }, lookingAngle: 170, alive: true, actionNote: 'Gathering info' },
        exec: { pos: { x: c.x + 35, y: c.y + 15 }, lookingAngle: 160, alive: true, actionNote: 'Counter crossfire' },
        postplant: { pos: { x: c.x + 10, y: c.y + 35 }, lookingAngle: 175, alive: true, actionNote: 'Retake spacing' },
      },
    }));

    const scenario = {
      id: `custom-${Date.now()}`,
      shortLabel: `${mapName} · vs ${opponentTag} (Custom)`,
      title: `${c9TeamName} vs. ${opponentTeam}`,
      tournament: String(body.tournament || 'Imported Scrim Telemetry'),
      mapId,
      mapName,
      c9TeamName,
      opponentTeam,
      opponentTag,
      scoreSummary: String(body.scoreSummary || '6 – 6 (Live Import)'),
      overview: String(
        body.overview ||
          `Custom match telemetry parsed on ${mapName} with ${heatmapZones.length} utility/duel hotspots.`
      ),
      teamTendencies: [
        { label: 'Hotspot Count', value: `${heatmapZones.length}`, detail: 'Extracted from JSON events' },
        { label: 'Tracked Players', value: `${playbooks.length}`, detail: 'Custom opponent profiles' },
        { label: 'Primary Zone', value: heatmapZones[0].callout, detail: heatmapZones[0].frequencyText },
        { label: 'Side Context', value: c9Side, detail: `Round ${roundNumber} snapshot` },
      ],
      mapVetoPool: [
        { map: mapName, c9WinPct: 67, oppWinPct: 55, recommendation: 'PICK' },
        { map: mapId === 'haven' ? 'Ascent' : 'Haven', c9WinPct: 62, oppWinPct: 60, recommendation: 'DECIDER' },
        { map: mapId === 'lotus' ? 'Split' : 'Lotus', c9WinPct: 48, oppWinPct: 70, recommendation: 'BAN' },
        { map: 'Bind', c9WinPct: 63, oppWinPct: 51, recommendation: 'PICK 2' },
      ],
      suggestedPrompts: [
        `Counter ${opponentTag} pressure on ${heatmapZones[0].callout}`,
        `Analyze ${playbooks[0].ign} opening angle`,
        `Give a 30-sec timeout callout for Round ${roundNumber}`,
        'Assess economy risk for this round',
      ],
      rounds: [
        {
          roundNumber,
          c9Score: Number(body.c9Score ?? 6),
          oppScore: Number(body.oppScore ?? 6),
          c9Side,
          buyTypeC9: String(body.buyTypeC9 || 'Full Buy'),
          buyTypeOpp: String(body.buyTypeOpp || 'Full Buy'),
          c9BankAvg: Number(body.c9BankAvg ?? 4300),
          oppBankAvg: Number(body.oppBankAvg ?? 4100),
          headline: String(body.headline || `Round ${roundNumber} · Imported Telemetry Snapshot`),
          tacticalNote: String(body.tacticalNote || `${opponentTeam} concentrated utility around ${heatmapZones[0].callout}.`),
          players: [...c9Tokens, ...oppTokens],
          utilities: heatmapZones.slice(0, 3).map((hz: { id: string; callout: string; x: number; y: number; radius: number }, idx: number) => ({
            id: `cu-${idx}`,
            type: idx === 0 ? 'smoke' : idx === 1 ? 'recon' : 'flash',
            team: 'opp',
            ownerIgn: playbooks[idx % playbooks.length].ign,
            callout: hz.callout,
            pos: { x: hz.x, y: hz.y },
            radius: Math.round(hz.radius * 0.6),
            activePhases: ['midround', 'exec'],
          })),
          recommendedCounters: [
            {
              id: 'c-rc-1',
              callout: heatmapZones[0].callout,
              pos: { x: heatmapZones[0].x, y: Math.max(180, heatmapZones[0].y - 55) },
              instruction: playbooks[0].counterPlayRule,
              agent: 'C9 Core',
            },
          ],
        },
      ],
      heatmapZones,
      playbooks,
      jetbrainsMeta: {
        pycharmParser: 'scouting/ghostscout_parser.py',
        webstormComponent: 'src/components/ImportMatchModal.tsx',
        pythonSnippet: `# Parsed ${rawEvents.length} events & ${playbooks.length} players for ${mapName}\n# Imported via C9 GhostScout Backend Telemetry Engine`,
      },
    };

    // Persist imported scenario to workspace store
    const workspace = readWorkspace();
    writeWorkspace({
      ...workspace,
      customScenarios: [scenario, ...workspace.customScenarios.slice(0, 9)],
    });

    res.json({ scenario });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to parse match telemetry.';
    res.status(400).json({ error: message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`C9 GhostScout AI server running on http://0.0.0.0:${port}`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
