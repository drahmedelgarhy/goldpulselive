import fs from 'fs';
import os from 'os';
import path from 'path';
import type { LocalAiModelConfig } from './types';
import { appendAuditLog } from './auditAndVersioning';

const LOCAL_AI_STORE_PATH = path.join(process.cwd(), 'src', 'data', 'local_ai_models_store.json');

export type LocalAiTaskKey = keyof LocalAiModelConfig['taskAssignments'];

export const ALL_LOCAL_AI_TASKS: readonly LocalAiTaskKey[] = [
  'news_discovery',
  'arabic_writing',
  'english_writing',
  'editing',
  'seo_metadata',
  'duplicate_detection',
  'translation',
  'summarization',
] as const;

export interface HostHardwareInfo {
  cpuModel: string;
  cpuCores: number;
  cpuThreads: number;
  totalRamGB: number;
  freeRamGB: number;
  usedRamGB: number;
  diskPath: string;
  diskTotalGB: number | null;
  diskFreeGB: number | null;
  platform: string;
  arch: string;
  hostname: string;
  checkedAt: string;
}

export interface RecommendedLocalModel {
  id: string;
  name: string;
  provider: 'ollama' | 'llama_cpp' | 'native_rule_engine';
  quantization: string;
  minRamGB: number;
  minDiskGB: number;
  fitsCurrentHardware: boolean;
  fitReason: string;
  status: 'available' | 'installed_offline' | 'not_installed' | 'built_in';
}

export interface LocalAiStatusSnapshot {
  hardware: HostHardwareInfo;
  ollamaOnline: boolean;
  llamaCppOnline: boolean;
  installedModels: Array<{
    id: string;
    name: string;
    provider: 'ollama' | 'llama_cpp' | 'native_rule_engine';
    status: 'available' | 'installed_offline' | 'not_installed' | 'built_in';
    quantization?: string;
    sizeBytes?: number | null;
  }>;
  recommendedModels: RecommendedLocalModel[];
  config: LocalAiModelConfig;
  allowPaidApis: false;
}

export interface LocalEditorialRunResult {
  success: boolean;
  task: LocalAiTaskKey;
  modelUsed: string;
  providerUsed: 'ollama' | 'llama_cpp' | 'native_rule_engine';
  fallbackUsed: boolean;
  latencyMs: number;
  output: string;
  executedAt: string;
  allowPaidApis: false;
  error?: string;
}

const PAID_PROVIDER_BLOCKLIST = [
  'openai',
  'gpt-',
  'gpt4',
  'gemini',
  'google_gemini',
  'anthropic',
  'claude',
  'cohere',
  'mistral-large-api',
  'perplexity',
];

function createDefaultLocalAiConfig(): LocalAiModelConfig {
  return {
    runtimePreferences: {
      ollamaEndpoint: 'http://127.0.0.1:11434',
      llamaCppEndpoint: 'http://127.0.0.1:8080',
      allowPaidApis: false,
    },
    models: [
      {
        id: 'native-editorial-composer',
        name: 'GoldPulse Live Native Editorial & NLP Helper',
        provider: 'native_rule_engine',
        quantization: 'deterministic-nlp',
        minRamGB: 0.1,
        minDiskGB: 0,
        requiresGpu: false,
        status: 'built_in',
        capabilities: [...ALL_LOCAL_AI_TASKS],
        avgLatencyMs: 2,
        lastSuccessAt: null,
        errorCount: 0,
        lastError: null,
      },
      {
        id: 'qwen2.5:1.5b',
        name: 'Qwen 2.5 1.5B Instruct (Q4_K_M)',
        provider: 'ollama',
        quantization: 'Q4_K_M',
        minRamGB: 2.0,
        minDiskGB: 1.5,
        requiresGpu: false,
        status: 'not_installed',
        capabilities: ['arabic_writing', 'english_writing', 'editing', 'seo_metadata', 'summarization'],
        avgLatencyMs: 0,
        lastSuccessAt: null,
        errorCount: 0,
        lastError: null,
      },
      {
        id: 'llama3.2:1b',
        name: 'Llama 3.2 1B Instruct (Q4_K_M)',
        provider: 'ollama',
        quantization: 'Q4_K_M',
        minRamGB: 1.8,
        minDiskGB: 1.2,
        requiresGpu: false,
        status: 'not_installed',
        capabilities: ['english_writing', 'editing', 'news_discovery', 'summarization'],
        avgLatencyMs: 0,
        lastSuccessAt: null,
        errorCount: 0,
        lastError: null,
      },
      {
        id: 'qwen2.5:3b',
        name: 'Qwen 2.5 3B Instruct (Q4_K_M)',
        provider: 'ollama',
        quantization: 'Q4_K_M',
        minRamGB: 3.5,
        minDiskGB: 2.5,
        requiresGpu: false,
        status: 'not_installed',
        capabilities: ['arabic_writing', 'english_writing', 'translation', 'summarization'],
        avgLatencyMs: 0,
        lastSuccessAt: null,
        errorCount: 0,
        lastError: null,
      },
      {
        id: 'llama-cpp-local',
        name: 'Local llama.cpp GGUF Server (Q4)',
        provider: 'llama_cpp',
        quantization: 'Q4_K_M',
        minRamGB: 2.0,
        minDiskGB: 1.5,
        requiresGpu: false,
        status: 'not_installed',
        capabilities: ['arabic_writing', 'english_writing', 'editing', 'summarization'],
        avgLatencyMs: 0,
        lastSuccessAt: null,
        errorCount: 0,
        lastError: null,
      },
    ],
    taskAssignments: {
      news_discovery: 'native-editorial-composer',
      arabic_writing: 'native-editorial-composer',
      english_writing: 'native-editorial-composer',
      editing: 'native-editorial-composer',
      seo_metadata: 'native-editorial-composer',
      duplicate_detection: 'native-editorial-composer',
      translation: 'native-editorial-composer',
      summarization: 'native-editorial-composer',
    },
  };
}

function safeWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmp = `${filePath}.tmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  try {
    fs.renameSync(tmp, filePath);
  } catch {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {
      // Ignore temp cleanup errors
    }
  }
}

function sanitizeLoopbackEndpoint(raw: string | undefined, fallback: string): string {
  const candidate = String(raw || '').trim() || fallback;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return fallback;
    if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') return fallback;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return fallback;
  }
}

function loadLocalAiConfig(): LocalAiModelConfig {
  const defaults = createDefaultLocalAiConfig();
  try {
    if (fs.existsSync(LOCAL_AI_STORE_PATH)) {
      const raw = fs.readFileSync(LOCAL_AI_STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const mergedModels = [...defaults.models];
        if (Array.isArray(parsed.models)) {
          for (const item of parsed.models) {
            if (!item || typeof item.id !== 'string') continue;
            const idx = mergedModels.findIndex((m) => m.id === item.id);
            if (idx >= 0) {
              mergedModels[idx] = { ...mergedModels[idx], ...item };
            } else {
              mergedModels.push(item);
            }
          }
        }
        // Built-in engine must always remain built_in & available offline
        const nativeIdx = mergedModels.findIndex((m) => m.id === 'native-editorial-composer');
        if (nativeIdx >= 0) {
          mergedModels[nativeIdx].status = 'built_in';
          mergedModels[nativeIdx].provider = 'native_rule_engine';
        }
        return {
          runtimePreferences: {
            ollamaEndpoint: sanitizeLoopbackEndpoint(
              parsed.runtimePreferences?.ollamaEndpoint,
              defaults.runtimePreferences.ollamaEndpoint
            ),
            llamaCppEndpoint: sanitizeLoopbackEndpoint(
              parsed.runtimePreferences?.llamaCppEndpoint,
              defaults.runtimePreferences.llamaCppEndpoint
            ),
            allowPaidApis: false,
          },
          models: mergedModels,
          taskAssignments: {
            ...defaults.taskAssignments,
            ...(parsed.taskAssignments || {}),
          },
        };
      }
    }
  } catch {
    // Return safe defaults if file does not exist or is malformed
  }
  return defaults;
}

function saveLocalAiConfig(cfg: LocalAiModelConfig): void {
  const normalized: LocalAiModelConfig = {
    ...cfg,
    runtimePreferences: {
      ollamaEndpoint: sanitizeLoopbackEndpoint(cfg.runtimePreferences?.ollamaEndpoint, 'http://127.0.0.1:11434'),
      llamaCppEndpoint: sanitizeLoopbackEndpoint(cfg.runtimePreferences?.llamaCppEndpoint, 'http://127.0.0.1:8080'),
      allowPaidApis: false,
    },
  };
  safeWriteJson(LOCAL_AI_STORE_PATH, normalized);
}

/**
 * Inspect real CPU, memory, and disk resources on the host without mocks.
 */
export function inspectHostHardware(): HostHardwareInfo {
  const cpus = os.cpus() || [];
  const totalBytes = os.totalmem();
  const freeBytes = os.freemem();
  const usedBytes = Math.max(0, totalBytes - freeBytes);

  let diskPath = 'D:/';
  let diskTotalGB: number | null = null;
  let diskFreeGB: number | null = null;

  const tryPaths = ['D:/', process.cwd(), '/'];
  for (const candidatePath of tryPaths) {
    try {
      if (typeof fs.statfsSync === 'function') {
        const stat = fs.statfsSync(candidatePath);
        if (stat && typeof stat.bsize === 'number' && typeof stat.blocks === 'number') {
          diskPath = candidatePath;
          diskTotalGB = Number(((stat.blocks * stat.bsize) / 1024 ** 3).toFixed(2));
          diskFreeGB = Number(((stat.bavail * stat.bsize) / 1024 ** 3).toFixed(2));
          break;
        }
      }
    } catch {
      // Try next fallback path
    }
  }

  return {
    cpuModel: cpus[0]?.model?.trim() || 'Unknown CPU',
    cpuCores: cpus.length,
    cpuThreads: cpus.length,
    totalRamGB: Number((totalBytes / 1024 ** 3).toFixed(2)),
    freeRamGB: Number((freeBytes / 1024 ** 3).toFixed(2)),
    usedRamGB: Number((usedBytes / 1024 ** 3).toFixed(2)),
    diskPath,
    diskTotalGB,
    diskFreeGB,
    platform: os.platform(),
    arch: os.arch(),
    hostname: os.hostname(),
    checkedAt: new Date().toISOString(),
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 1500, init?: RequestInit): Promise<{ ok: boolean; data: any; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, data: null, error: `HTTP ${res.status}` };
    }
    const data = await res.json().catch(() => null);
    return { ok: true, data };
  } catch (err: any) {
    return { ok: false, data: null, error: err?.name === 'AbortError' ? 'timeout_1500ms' : String(err?.message || 'connection_failed') };
  } finally {
    clearTimeout(timer);
  }
}

async function probeOllama(endpoint: string): Promise<{
  online: boolean;
  models: Array<{ id: string; name: string; quantization?: string; sizeBytes?: number | null }>;
}> {
  const safeBase = sanitizeLoopbackEndpoint(endpoint, 'http://127.0.0.1:11434');
  const res = await fetchJsonWithTimeout(`${safeBase}/api/tags`, 3500);
  if (!res.ok || !res.data) {
    return { online: false, models: [] };
  }
  const rawModels = Array.isArray(res.data.models) ? res.data.models : [];
  return {
    online: true,
    models: rawModels
      .filter((m: any) => m && typeof (m.name || m.model) === 'string')
      .map((m: any) => ({
        id: String(m.name || m.model),
        name: String(m.name || m.model),
        quantization: m.details?.quantization_level ? String(m.details.quantization_level) : undefined,
        sizeBytes: typeof m.size === 'number' ? m.size : null,
      })),
  };
}

async function probeLlamaCpp(endpoint: string): Promise<{
  online: boolean;
  models: Array<{ id: string; name: string }>;
}> {
  const safeBase = sanitizeLoopbackEndpoint(endpoint, 'http://127.0.0.1:8080');
  const res = await fetchJsonWithTimeout(`${safeBase}/v1/models`, 3500);
  if (!res.ok || !res.data) {
    return { online: false, models: [] };
  }
  const rawData = Array.isArray(res.data.data) ? res.data.data : [];
  return {
    online: true,
    models: rawData
      .filter((m: any) => m && typeof m.id === 'string')
      .map((m: any) => ({ id: String(m.id), name: String(m.id) })),
  };
}

/**
 * Inspect host hardware and probe local Ollama / llama.cpp runtimes without ever calling paid APIs.
 */
export async function getLocalAiStatus(): Promise<LocalAiStatusSnapshot> {
  const config = loadLocalAiConfig();
  const hardware = inspectHostHardware();

  const [ollamaProbe, llamaProbe] = await Promise.all([
    probeOllama(config.runtimePreferences.ollamaEndpoint),
    probeLlamaCpp(config.runtimePreferences.llamaCppEndpoint),
  ]);

  const ollamaIds = new Set(ollamaProbe.models.map((m) => m.id));
  const llamaIds = new Set(llamaProbe.models.map((m) => m.id));

  // Refresh known model statuses accurately based on live runtime probes
  config.models = config.models.map((model) => {
    if (model.id === 'native-editorial-composer' || model.provider === 'native_rule_engine') {
      return { ...model, status: 'built_in' };
    }
    if (model.provider === 'ollama') {
      return {
        ...model,
        status: ollamaProbe.online && ollamaIds.has(model.id) ? 'available' : 'not_installed',
      };
    }
    if (model.provider === 'llama_cpp') {
      const onlineMatch = llamaProbe.online && (llamaIds.size > 0 || llamaIds.has(model.id));
      return {
        ...model,
        status: onlineMatch ? 'available' : 'not_installed',
      };
    }
    return model;
  });

  // Merge any extra installed Ollama models discovered locally
  for (const liveModel of ollamaProbe.models) {
    if (!config.models.some((m) => m.id === liveModel.id)) {
      config.models.push({
        id: liveModel.id,
        name: liveModel.name,
        provider: 'ollama',
        quantization: liveModel.quantization || 'Q4',
        minRamGB: 2.0,
        minDiskGB: 1.5,
        requiresGpu: false,
        status: 'available',
        capabilities: ['arabic_writing', 'english_writing', 'editing', 'summarization'],
        avgLatencyMs: 0,
        lastSuccessAt: null,
        errorCount: 0,
        lastError: null,
      });
    }
  }

  const installedModels: LocalAiStatusSnapshot['installedModels'] = [
    {
      id: 'native-editorial-composer',
      name: 'GoldPulse Live Native Editorial & NLP Helper',
      provider: 'native_rule_engine',
      status: 'built_in',
      quantization: 'deterministic-nlp',
      sizeBytes: 0,
    },
    ...ollamaProbe.models.map((m) => ({
      id: m.id,
      name: m.name,
      provider: 'ollama' as const,
      status: 'available' as const,
      quantization: m.quantization,
      sizeBytes: m.sizeBytes ?? null,
    })),
    ...llamaProbe.models.map((m) => ({
      id: m.id,
      name: m.name,
      provider: 'llama_cpp' as const,
      status: 'available' as const,
    })),
  ];

  const recommendedModels: RecommendedLocalModel[] = [
    {
      id: 'native-editorial-composer',
      name: 'GoldPulse Live Native Editorial & NLP Helper',
      provider: 'native_rule_engine',
      quantization: 'deterministic-nlp',
      minRamGB: 0.1,
      minDiskGB: 0,
      fitsCurrentHardware: true,
      fitReason: 'Built-in zero-dependency engine — runs reliably offline with <5ms latency.',
      status: 'built_in',
    },
    {
      id: 'qwen2.5:1.5b',
      name: 'Qwen 2.5 1.5B Instruct (Q4_K_M)',
      provider: 'ollama',
      quantization: 'Q4_K_M',
      minRamGB: 2.0,
      minDiskGB: 1.5,
      fitsCurrentHardware: hardware.totalRamGB >= 8 && (hardware.diskFreeGB === null || hardware.diskFreeGB >= 2),
      fitReason:
        hardware.freeRamGB < 2.2
          ? `Recommended lightweight Q4 model (~1.5 GB disk); note current free RAM is ${hardware.freeRamGB} GB so close heavy apps before loading in Ollama.`
          : `Fits host (${hardware.totalRamGB} GB total RAM, ${hardware.freeRamGB} GB free) comfortably on CPU.`,
      status: ollamaProbe.online && ollamaIds.has('qwen2.5:1.5b') ? 'available' : 'not_installed',
    },
    {
      id: 'llama3.2:1b',
      name: 'Llama 3.2 1B Instruct (Q4_K_M)',
      provider: 'ollama',
      quantization: 'Q4_K_M',
      minRamGB: 1.8,
      minDiskGB: 1.2,
      fitsCurrentHardware: hardware.totalRamGB >= 6 && (hardware.diskFreeGB === null || hardware.diskFreeGB >= 1.5),
      fitReason:
        hardware.freeRamGB < 2.0
          ? `Ultra-lightweight Q4 fallback (~1.2 GB); current free RAM ${hardware.freeRamGB} GB may require freeing memory before running.`
          : `Ideal fast CPU model for ${hardware.cpuCores}-thread host.`,
      status: ollamaProbe.online && ollamaIds.has('llama3.2:1b') ? 'available' : 'not_installed',
    },
  ];

  if (hardware.totalRamGB >= 12) {
    recommendedModels.push({
      id: 'qwen2.5:3b',
      name: 'Qwen 2.5 3B Instruct (Q4_K_M)',
      provider: 'ollama',
      quantization: 'Q4_K_M',
      minRamGB: 3.5,
      minDiskGB: 2.5,
      fitsCurrentHardware: hardware.freeRamGB >= 3.5,
      fitReason:
        hardware.freeRamGB >= 3.5
          ? `Fits available free RAM (${hardware.freeRamGB} GB) for richer Arabic/English drafting.`
          : `Requires ~3.5 GB free RAM (current free: ${hardware.freeRamGB} GB); use qwen2.5:1.5b or llama3.2:1b instead while RAM is constrained.`,
      status: ollamaProbe.online && ollamaIds.has('qwen2.5:3b') ? 'available' : 'not_installed',
    });
  }

  return {
    hardware,
    ollamaOnline: ollamaProbe.online,
    llamaCppOnline: llamaProbe.online,
    installedModels,
    recommendedModels,
    config,
    allowPaidApis: false,
  };
}

export function getLocalAiConfig(): LocalAiModelConfig {
  return loadLocalAiConfig();
}

export function updateLocalAiRuntimeConfig(
  patch: Partial<LocalAiModelConfig['runtimePreferences']>,
  actorEmail = 'admin@goldpulselive.com'
): LocalAiModelConfig {
  const cfg = loadLocalAiConfig();
  const prev = { ...cfg.runtimePreferences };
  cfg.runtimePreferences = {
    ollamaEndpoint: sanitizeLoopbackEndpoint(patch.ollamaEndpoint, cfg.runtimePreferences.ollamaEndpoint),
    llamaCppEndpoint: sanitizeLoopbackEndpoint(patch.llamaCppEndpoint, cfg.runtimePreferences.llamaCppEndpoint),
    allowPaidApis: false,
  };
  saveLocalAiConfig(cfg);
  try {
    appendAuditLog({
      actorId: actorEmail,
      actorEmail,
      actorRole: 'Admin',
      module: 'system_config',
      action: 'update_local_ai_runtime',
      targetId: 'local_ai_models_store',
      previousValue: prev,
      newValue: cfg.runtimePreferences,
      status: 'success',
    });
  } catch {
    // Audit logging non-fatal if store unavailable
  }
  return cfg;
}

/**
 * Assign a local/built-in model to an editorial task (strictly forbids paid external APIs).
 */
export function assignModelToTask(
  task: LocalAiTaskKey,
  modelId: string,
  actorEmail = 'admin@goldpulselive.com'
): LocalAiModelConfig {
  if (!ALL_LOCAL_AI_TASKS.includes(task)) {
    throw new Error(`Unsupported local AI task: ${task}`);
  }
  const cleanId = String(modelId || '').trim();
  if (!cleanId) {
    throw new Error('Model ID is required');
  }
  const lower = cleanId.toLowerCase();
  if (PAID_PROVIDER_BLOCKLIST.some((blocked) => lower.includes(blocked))) {
    throw new Error('Paid or external cloud AI APIs are permanently disabled (allowPaidApis: false)');
  }

  const cfg = loadLocalAiConfig();
  const prevModel = cfg.taskAssignments[task];
  if (!cfg.models.some((m) => m.id === cleanId)) {
    // Allow assigning an arbitrary local Ollama model tag cleanly
    cfg.models.push({
      id: cleanId,
      name: cleanId,
      provider: 'ollama',
      quantization: 'Q4',
      minRamGB: 2.0,
      minDiskGB: 1.5,
      requiresGpu: false,
      status: 'not_installed',
      capabilities: [task],
      avgLatencyMs: 0,
      lastSuccessAt: null,
      errorCount: 0,
      lastError: null,
    });
  }

  cfg.taskAssignments[task] = cleanId;
  saveLocalAiConfig(cfg);

  try {
    appendAuditLog({
      actorId: actorEmail,
      actorEmail,
      actorRole: 'Admin',
      module: 'system_config',
      action: 'assign_local_ai_model',
      targetId: task,
      previousValue: prevModel,
      newValue: cleanId,
      status: 'success',
    });
  } catch {
    // Non-fatal
  }

  return cfg;
}

export const ALLOWED_ARABIC_PROSE_TICKERS = new Set<string>([
  'XAU/USD',
  'XAG/USD',
  'XAU',
  'XAG',
  'USD/EGP',
  'USD/SAR',
  'USD/AED',
  'USD/JOD',
  'USD/KWD',
  'USD/QAR',
  'USD/BHD',
  'USD/OMR',
  'EUR/USD',
  'GBP/USD',
  'USD',
  'EGP',
  'SAR',
  'AED',
  'JOD',
  'KWD',
  'QAR',
  'BHD',
  'OMR',
  'EUR',
  'GBP',
  'CHF',
  'JPY',
  'CAD',
  'AUD',
  'TRY',
  'FOMC',
  'ECB',
  'LBMA',
  'COMEX',
  'WGC',
  'IMF',
  'CBE',
  'SAMA',
  'BIS',
  'BOE',
  'BOJ',
  'PBOC',
  'DXY',
  'CPI',
  'PCE',
  'GDP',
  'ETF',
  'DCA',
  '24K',
  '22K',
  '21K',
  '18K',
  '14K',
  '999',
  '925',
  'GoldPulse Live',
  'UTC',
]);

/**
 * Truncate text cleanly on whole-word boundaries without ever slicing mid-word.
 */
export function truncateOnWordBoundary(text: string, maxChars: number, suffix = ''): string {
  const cleanSuffix = String(suffix || '');
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  const limit = Math.max(10, Math.floor(maxChars));
  if (!clean) return cleanSuffix.trim();

  const budget = Math.max(6, limit - cleanSuffix.length);
  if (clean.length <= budget) {
    return `${clean}${cleanSuffix}`;
  }

  const windowStr = clean.slice(0, budget + 1);
  let cutIdx = windowStr.lastIndexOf(' ');
  if (cutIdx <= 0) {
    cutIdx = budget;
  }
  const head = windowStr
    .slice(0, cutIdx)
    .replace(/[\s،,؛;:.!\-—/|]+$/u, '')
    .trim();
  return `${head}${cleanSuffix}`;
}

/**
 * Strip raw prompt instructions, metadata labels ("Entities:", "Figures:"), and AI self-references.
 */
export function stripPromptMetadataLeaks(raw: string): string {
  return String(raw || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/\b(?:Entities|Observed Figures|Figures|Context|Prompt|Task|System Prompt|Keywords)\s*:\s*[^.\n؛]*/gi, ' ')
    .replace(/\[\s*أرقام\s+رئيسية\s*:[^\]]*\]/g, ' ')
    .replace(/(?:As an AI(?: language model)?|I am an AI|كموديل ذكاء اصطناعي|بصفتي نموذج ذكاء اصطناعي)[^.!؟\n]*[.!؟]?/gi, ' ')
    .replace(/^[#>*\-\s]+/gm, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const ENGLISH_TO_ARABIC_FINANCIAL_TERMS: Array<[RegExp, string]> = [
  [/\bFederal Reserve\b/gi, 'الاحتياطي الفيدرالي'],
  [/\bThe Fed\b/gi, 'الاحتياطي الفيدرالي'],
  [/\bEuropean Central Bank\b/gi, 'البنك المركزي الأوروبي'],
  [/\bWorld Gold Council\b/gi, 'مجلس الذهب العالمي'],
  [/\bLondon Bullion Market(?: Association)?\b/gi, 'سوق لندن للسبائك LBMA'],
  [/\bInternational Monetary Fund\b/gi, 'صندوق النقد الدولي'],
  [/\bBank of England\b/gi, 'بنك إنجلترا'],
  [/\bBank of Japan\b/gi, 'بنك اليابان'],
  [/\bPeople'?s Bank of China\b/gi, 'بنك الشعب الصيني'],
  [/\bCentral Bank of Egypt\b/gi, 'البنك المركزي المصري'],
  [/\bSaudi Central Bank\b/gi, 'البنك المركزي السعودي'],
  [/\bUS Treasury\b|\bU\.S\. Treasury\b/gi, 'الخزانة الأمريكية'],
  [/\bWorld Bank\b/gi, 'البنك الدولي'],
  [/\bbasis points\b|\bbps\b/gi, 'نقطة أساس'],
  [/\btroy ounce\b|\bounce\b/gi, 'الأونصة'],
  [/\bprecious metals\b/gi, 'المعادن الثمينة'],
  [/\bgold bullion\b|\bbullion\b/gi, 'السبائك الذهبية'],
  [/\bgold\b/gi, 'الذهب'],
  [/\bsilver\b/gi, 'الفضة'],
  [/\binflation\b/gi, 'التضخم'],
  [/\binterest rates?\b/gi, 'أسعار الفائدة'],
  [/\bcentral banks?\b/gi, 'البنوك المركزية'],
];

export function isAllowedTickerInArabic(token: string): boolean {
  const cleaned = String(token || '')
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '')
    .toUpperCase();
  if (!cleaned) return true;
  if (ALLOWED_ARABIC_PROSE_TICKERS.has(cleaned)) return true;
  if (/^(?:24|22|21|18|14)K$/.test(cleaned)) return true;
  if (/^(?:999|925)$/.test(cleaned)) return true;
  if (/^[A-Z]{3}\/[A-Z]{3}$/.test(cleaned) && ALLOWED_ARABIC_PROSE_TICKERS.has(cleaned)) return true;
  return false;
}

/**
 * Clean Arabic editorial prose so stray Latin/French/English words never leak into Arabic sentences,
 * while preserving approved financial tickers (XAU/USD, XAG/USD, USD/EGP, FOMC, ECB, LBMA, 24K, 21K, 18K, 999, 925).
 */
export function sanitizeArabicEditorialProse(raw: string): string {
  let out = stripPromptMetadataLeaks(raw)
    // Strip any stray CJK / Cyrillic / Devanagari tokens occasionally emitted by small multilingual Q4 models
    .replace(/[\u4E00-\u9FFF\u3000-\u303F\uFF00-\uFFEF\u0400-\u04FF\u0900-\u097F]+/g, ' ');
  for (const [pattern, replacement] of ENGLISH_TO_ARABIC_FINANCIAL_TERMS) {
    out = out.replace(pattern, replacement);
  }

  // Filter any remaining Latin tokens not in the approved ticker allowlist (preserving 24K/22K/21K/18K/14K)
  out = out.replace(/(?:24|22|21|18|14)[Kk]\b|[A-Za-z]+(?:\/[A-Za-z]+)*/g, (match) => {
    return isAllowedTickerInArabic(match) ? match.toUpperCase() : ' ';
  });

  return out
    .replace(/\(\s*\)/g, '')
    .replace(/\[\s*\]/g, '')
    .replace(/""|«\s*»/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+([،.؛:!؟])/g, '$1')
    .replace(/([،؛:])([^\s])/g, '$1 $2')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function inferArabicTopicPhrase(rawInput: string): string {
  const lower = rawInput.toLowerCase();
  const topics: string[] = [];
  if (/\b(gold|xau|bullion)\b|الذهب|سبائك|أونصة/.test(lower)) topics.push('تسعير الذهب الفوري XAU/USD');
  if (/\b(silver|xag)\b|الفضة/.test(lower)) topics.push('عقود الفضة XAG/USD والطلب الصناعي');
  if (/\b(fomc|federal reserve|fed|powell|rate)\b|الفيدرالي|الفائدة/.test(lower)) topics.push('مسار الفائدة لدى الاحتياطي الفيدرالي FOMC');
  if (/\b(ecb|lagarde|european central bank)\b|المركزي الأوروبي/.test(lower)) topics.push('توجيهات البنك المركزي الأوروبي ECB');
  if (/\b(inflation|cpi|pce|yield)\b|التضخم|عوائد/.test(lower)) topics.push('مؤشرات التضخم وعوائد السندات السيادية');
  if (/\b(egp|egypt|sar|saudi|aed|uae|dollar|dxy|fx)\b|الصرف|الدولار|مصر|السعودية|الإمارات/.test(lower)) {
    topics.push('تحركات أسعار الصرف والسيولة النقدية');
  }
  return topics.length > 0 ? topics.slice(0, 2).join(' و') : 'حركة المعادن النفيسة والسياسة النقدية العالمية';
}

function runNativeEditorialHelper(task: LocalAiTaskKey, promptInput: string | Record<string, any>): string {
  const rawObj = typeof promptInput === 'object' && promptInput !== null ? promptInput : null;
  const inputText =
    typeof promptInput === 'string'
      ? promptInput.trim()
      : String(rawObj?.text || rawObj?.prompt || rawObj?.title || rawObj?.content || '').trim();

  const stripped = stripPromptMetadataLeaks(inputText);
  const normalized = stripped.replace(/\s+/g, ' ').trim();
  const rawNumbers = Array.isArray(rawObj?.claims)
    ? rawObj.claims.map(String)
    : normalized.match(/(?:\$\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:USD|EGP|SAR|AED|JOD|KWD|EUR|GBP|%|نقطة أساس|جنيه|ريال|درهم|دينار|دولار))/gi) || [];
  const numbers = Array.from(
    new Set(
      rawNumbers
        .map((n: string) => n.replace(/\bbps\b|\bbasis points\b/gi, 'نقطة أساس').replace(/\s+/g, ' ').trim())
        .filter(Boolean)
    )
  ).slice(0, 6);

  switch (task) {
    case 'editing': {
      const hasArabic = /[\u0600-\u06FF]/.test(normalized);
      const cleaned = normalized
        .replace(/حصرياً?|حصري/g, '')
        .replace(/مضمون\s*100%|مؤكد\s*100%|سيرتفع\s+حتماً/g, '')
        .replace(/\s+([،.!؟])/g, '$1')
        .replace(/\s{2,}/g, ' ')
        .trim();
      return hasArabic ? sanitizeArabicEditorialProse(cleaned) : cleaned;
    }
    case 'seo_metadata': {
      const cleanTitleSource = /[\u0600-\u06FF]/.test(normalized)
        ? sanitizeArabicEditorialProse(normalized)
        : normalized;
      const seoTitle = truncateOnWordBoundary(cleanTitleSource, 62, ' | نبض الذهب مباشر');
      const baseDesc =
        cleanTitleSource.length >= 75
          ? cleanTitleSource
          : `${cleanTitleSource} — متابعة تحليلية موثقة بالبيانات الفورية من منصة نبض الذهب مباشر.`;
      const metaDescription = truncateOnWordBoundary(baseDesc, 158);
      return JSON.stringify({
        seoTitle,
        metaDescription,
        keywords: numbers.slice(0, 5),
      });
    }
    case 'summarization': {
      const arabicChars = (normalized.match(/[\u0600-\u06FF]/g) || []).length;
      const latinChars = (normalized.match(/[A-Za-z]/g) || []).length;
      if (arabicChars >= latinChars && arabicChars > 10) {
        const sentences = sanitizeArabicEditorialProse(normalized)
          .split(/(?<=[.!?؟])\s+/)
          .filter(Boolean)
          .slice(0, 2);
        return truncateOnWordBoundary(sentences.join(' '), 180);
      }
      const topicAr = inferArabicTopicPhrase(normalized);
      const numSuffix = numbers.length > 0 ? ` عند مستويات ${numbers.slice(0, 2).join(' و')}` : '';
      return sanitizeArabicEditorialProse(`ترصد الأسواق مستجدات ${topicAr}${numSuffix} وسط تقييم المستثمرين لتوازنات العرض والطلب.`);
    }
    case 'news_discovery': {
      const sentences = normalized.split(/(?<=[.!?؟])\s+/).filter(Boolean).slice(0, 2);
      return truncateOnWordBoundary(sentences.join(' '), 220);
    }
    case 'duplicate_detection': {
      const cleanTokens = normalized
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2)
        .slice(0, 25);
      return cleanTokens.join(' ');
    }
    case 'translation': {
      return sanitizeArabicEditorialProse(normalized);
    }
    case 'arabic_writing': {
      const topicAr = rawObj?.topicAr ? sanitizeArabicEditorialProse(String(rawObj.topicAr)) : inferArabicTopicPhrase(normalized);
      const arabicNumbers = numbers.map((n) => sanitizeArabicEditorialProse(n)).filter(Boolean);
      const numClause =
        arabicNumbers.length > 0
          ? ` عند المستويات المرجعية ${arabicNumbers.slice(0, 3).join(' و')}`
          : '';
      let hash = 0;
      for (let i = 0; i < normalized.length; i++) {
        hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
      }
      const variants = [
        `تُبرز القراءة التحليلية لملف ${topicAr}${numClause} حساسية التدفقات المؤسسية تجاه تغيرات العوائد السيادية ومسارات السيولة النقدية دون الجزم باتجاهات مسبقة.`,
        `يرتبط تقييم المتعاملين لتطورات ${topicAr}${numClause} بموازنة تكلفة الفرصة البديلة للاحتفاظ بالأصول الصلبة أمام تذبذب العملات الرئيسية.`,
        `تشير динамиكيات السوق المحيطة بـ ${topicAr}${numClause} إلى تركيز الصناديق والمدخرين على متابعة فروق العرض والطلب الفعلي في جلسات التداول الجارية.`.replace('динамиكيات', 'آليات'),
        `ينظر المشاركون في السوق إلى معطيات ${topicAr}${numClause} بوصفها عاملاً مؤثراً في شهية التحوط وإعادة توزيع الأوزان بين السبائك والسيولة النقدية.`,
        `تعكس التداولات المرتبطة بموضوع ${topicAr}${numClause} ترقب الأسواق للبيانات الكلية المقبلة وما تحمله من إشارات حول زخم الطلب الصناعي والادخاري.`,
        `تتقاطع مؤشرات ${topicAr}${numClause} مع حسابات التسعير الفوري في المراكز المالية الكبرى وسط التزام حذر بإدارة مخاطر التقلب اليومي.`,
        `يخضع مسار ${topicAr}${numClause} لمراجعة مستمرة من جانب غرف الأبحاث لقياس مدى انتقال الأثر السعري بين البورصات العالمية وأسواق التجزئة.`,
        `توضح المعطيات الراهنة حول ${topicAr}${numClause} توازن القوى الشرائية والبيعية مع انتظار المحفزات الاقتصادية الرسمية قبل بناء مراكز جديدة.`,
      ];
      return sanitizeArabicEditorialProse(variants[hash % variants.length]);
    }
    case 'english_writing':
    default: {
      const cleanEn = stripPromptMetadataLeaks(normalized).slice(0, 170).trim();
      const numClause = numbers.length > 0 ? ` alongside observed benchmarks (${numbers.slice(0, 4).join(', ')})` : '';
      return `Based on verified market releases${numClause}, institutional desks are evaluating ${cleanEn || 'precious metals and monetary policy developments'} relative to sovereign yield dynamics and physical bullion liquidity.`;
    }
  }
}

function updateModelTelemetry(
  cfg: LocalAiModelConfig,
  modelId: string,
  latencyMs: number,
  ok: boolean,
  errMsg?: string
): void {
  const target = cfg.models.find((m) => m.id === modelId);
  if (!target) return;
  if (ok) {
    target.avgLatencyMs =
      target.avgLatencyMs > 0 ? Math.round(target.avgLatencyMs * 0.7 + latencyMs * 0.3) : Math.max(1, latencyMs);
    target.lastSuccessAt = new Date().toISOString();
    target.lastError = null;
  } else {
    target.errorCount = (target.errorCount || 0) + 1;
    target.lastError = errMsg || 'Execution failed';
  }
  saveLocalAiConfig(cfg);
}

function sanitizeLocalModelText(raw: string, task?: LocalAiTaskKey): string {
  const base = stripPromptMetadataLeaks(raw)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (task === 'arabic_writing' || task === 'summarization' || task === 'translation') {
    return sanitizeArabicEditorialProse(base);
  }
  return base;
}

function buildOllamaEditorialPrompt(task: LocalAiTaskKey, promptStr: string): string {
  const cleanContext = stripPromptMetadataLeaks(promptStr);
  switch (task) {
    case 'arabic_writing':
      return `أنت محرر اقتصادي محترف في أسواق الذهب والفضة والسياسة النقدية بمنصة نبض الذهب مباشر. اكتب فقرة تحليلية باللغة العربية الفصحى السليمة تماماً (من جملتين إلى ثلاث جمل مترابطة بدون أي كلمات أجنبية عابرة وبدون أي رموز Markdown أو وعود ربحية)، توضح الأثر الاقتصادي للمعطيات التالية مع الالتزام الحرفي بالأرقام الواردة فقط:\n\n${cleanContext}`;
    case 'editing':
      return `حرّر النص الاقتصادي التالي بأسلوب صحفي مهني ومباشر باللغة العربية الفصحى السليمة دون تكرار الجمل ودون عبارات دعائية أو رموز Markdown:\n\n${cleanContext}`;
    case 'summarization':
      return `لخّص الحدث الاقتصادي التالي باللغة العربية الفصحى السليمة في جملة واحدة واضحة ومحددة (من 12 إلى 22 كلمة فقط) تصلح عنواناً وخلاصة خبرية دقيقة دون كلمات لاتينية عابرة أو وسوم:\n\n${cleanContext}`;
    case 'english_writing':
      return `You are a financial editor at GoldPulse Live. Write 2 concise non-repetitive neutral analytical sentences summarizing the verified update below without inventing figures or using Markdown:\n\n${cleanContext}`;
    default:
      return `Respond concisely and factually without fabricating unverified numbers or using Markdown:\n\n${cleanContext}`;
  }
}

async function sleepMs(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Execute an editorial NLP task on the assigned local model (Ollama/llama.cpp if online & installed,
 * otherwise gracefully falls back to the deterministic native editorial composer).
 */
export async function runLocalEditorialModel(
  task: LocalAiTaskKey,
  promptInput: string | Record<string, any>,
  opts?: { preferNeuralIfInstalled?: boolean; maxRetries?: number }
): Promise<LocalEditorialRunResult> {
  const startedAt = Date.now();
  const cfg = loadLocalAiConfig();
  let assignedModelId = cfg.taskAssignments[task] || 'native-editorial-composer';
  let modelMeta = cfg.models.find((m) => m.id === assignedModelId);
  const promptStr =
    typeof promptInput === 'string'
      ? promptInput
      : String(promptInput?.text || promptInput?.prompt || promptInput?.title || JSON.stringify(promptInput || {}));

  const maxRetries = Math.min(2, Math.max(0, opts?.maxRetries ?? 1));

  if (
    (assignedModelId !== 'native-editorial-composer' && modelMeta?.provider === 'ollama') ||
    opts?.preferNeuralIfInstalled
  ) {
    const probe = await probeOllama(cfg.runtimePreferences.ollamaEndpoint);
    let targetOllamaModel = assignedModelId;
    if (targetOllamaModel === 'native-editorial-composer' && opts?.preferNeuralIfInstalled && probe.online) {
      const preferred = probe.models.find((m) => m.id === 'qwen2.5:1.5b') || probe.models[0];
      if (preferred) {
        targetOllamaModel = preferred.id;
        modelMeta = cfg.models.find((m) => m.id === targetOllamaModel) || modelMeta;
      }
    }

    if (
      targetOllamaModel !== 'native-editorial-composer' &&
      probe.online &&
      probe.models.some((m) => m.id === targetOllamaModel)
    ) {
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        if (attempt > 0) {
          await sleepMs(350 * Math.pow(2, attempt - 1));
        }
        const res = await fetchJsonWithTimeout(
          `${cfg.runtimePreferences.ollamaEndpoint}/api/generate`,
          35000,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: targetOllamaModel,
              prompt: buildOllamaEditorialPrompt(task, promptStr),
              stream: false,
              options: {
                num_ctx: 2048,
                num_predict: 260,
                temperature: 0.2,
                repeat_penalty: 1.18,
                top_p: 0.9,
              },
            }),
          }
        );
        const cleanOutput =
          typeof res.data?.response === 'string' ? sanitizeLocalModelText(res.data.response, task) : '';
        // Guard against small Q4 model hallucinating unverified numeric figures not present in prompt context
        const promptDigits = new Set(
          (JSON.stringify(promptInput || '').match(/\d+(?:\.\d+)?/g) || []).map((n) => Number(n.replace(/,/g, '')))
        );
        const outputClaims = cleanOutput.match(/(?:\$\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:%|دولار|جنيه|ريال|درهم|دينار|نقطة أساس))/g) || [];
        const hasHallucinatedClaim = outputClaims.some((cl) => {
          const m = cl.match(/\d[\d,]*(?:\.\d+)?/);
          if (!m) return false;
          const v = Number(m[0].replace(/,/g, ''));
          if (v === 24 || v === 22 || v === 21 || v === 18 || v === 999 || v === 925) return false;
          for (const p of promptDigits) {
            if (Math.abs(p - v) / Math.max(1, Math.abs(p)) <= 0.02) return false;
          }
          return true;
        });

        if (res.ok && cleanOutput && cleanOutput.length >= 20 && !hasHallucinatedClaim) {
          const latencyMs = Date.now() - startedAt;
          updateModelTelemetry(cfg, targetOllamaModel, latencyMs, true);
          return {
            success: true,
            task,
            modelUsed: targetOllamaModel,
            providerUsed: 'ollama',
            fallbackUsed: false,
            latencyMs,
            output: cleanOutput,
            executedAt: new Date().toISOString(),
            allowPaidApis: false,
          };
        }
        if (attempt === maxRetries) {
          updateModelTelemetry(
            cfg,
            targetOllamaModel,
            Date.now() - startedAt,
            false,
            res.error || 'ollama_unavailable'
          );
        }
      }
    } else if (assignedModelId !== 'native-editorial-composer') {
      updateModelTelemetry(cfg, assignedModelId, Date.now() - startedAt, false, 'ollama_offline_or_model_missing');
    }
  } else if (assignedModelId !== 'native-editorial-composer' && modelMeta?.provider === 'llama_cpp') {
    const probe = await probeLlamaCpp(cfg.runtimePreferences.llamaCppEndpoint);
    if (probe.online) {
      const res = await fetchJsonWithTimeout(
        `${cfg.runtimePreferences.llamaCppEndpoint}/v1/chat/completions`,
        12000,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: assignedModelId,
            messages: [
              { role: 'system', content: 'Concise factual financial editor. Never invent numbers.' },
              { role: 'user', content: buildOllamaEditorialPrompt(task, promptStr) },
            ],
            temperature: 0.2,
          }),
        }
      );
      const reply = res.data?.choices?.[0]?.message?.content;
      const cleanReply = typeof reply === 'string' ? sanitizeLocalModelText(reply, task) : '';
      if (res.ok && cleanReply && cleanReply.length >= 20) {
        const latencyMs = Date.now() - startedAt;
        updateModelTelemetry(cfg, assignedModelId, latencyMs, true);
        return {
          success: true,
          task,
          modelUsed: assignedModelId,
          providerUsed: 'llama_cpp',
          fallbackUsed: false,
          latencyMs,
          output: cleanReply,
          executedAt: new Date().toISOString(),
          allowPaidApis: false,
        };
      }
      updateModelTelemetry(cfg, assignedModelId, Date.now() - startedAt, false, res.error || 'llama_cpp_failed');
    } else {
      updateModelTelemetry(cfg, assignedModelId, Date.now() - startedAt, false, 'llama_cpp_offline');
    }
  }

  // Deterministic built-in helper always succeeds offline at zero cost
  const output = runNativeEditorialHelper(task, promptInput);
  const latencyMs = Math.max(1, Date.now() - startedAt);
  updateModelTelemetry(cfg, 'native-editorial-composer', latencyMs, true);

  return {
    success: true,
    task,
    modelUsed: 'native-editorial-composer',
    providerUsed: 'native_rule_engine',
    fallbackUsed: assignedModelId !== 'native-editorial-composer',
    latencyMs,
    output,
    executedAt: new Date().toISOString(),
    allowPaidApis: false,
  };
}
