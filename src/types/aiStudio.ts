export type AiProviderId = 'google_gemini' | 'openai' | 'claude' | 'deepseek' | 'local_ollama';

export interface AiProviderInfo {
  id: AiProviderId;
  name: string;
  nameAr: string;
  icon: string;
  descriptionAr: string;
  status: 'active' | 'available' | 'coming_soon';
  defaultModel: string;
  availableModels: { id: string; name: string; descriptionAr: string; isRecommended?: boolean }[];
  isConfigured: boolean;
}

export interface AiSafetySettings {
  hateSpeech: 'BLOCK_NONE' | 'BLOCK_LOW' | 'BLOCK_MEDIUM' | 'BLOCK_HIGH';
  harassment: 'BLOCK_NONE' | 'BLOCK_LOW' | 'BLOCK_MEDIUM' | 'BLOCK_HIGH';
  sexualContent: 'BLOCK_NONE' | 'BLOCK_LOW' | 'BLOCK_MEDIUM' | 'BLOCK_HIGH';
  dangerousContent: 'BLOCK_NONE' | 'BLOCK_LOW' | 'BLOCK_MEDIUM' | 'BLOCK_HIGH';
}

export interface AiConfig {
  activeProvider: AiProviderId | string;
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
  topP: number;
  topK: number;
  systemPrompt: string;
  safetySettings: AiSafetySettings;
  lastTestedAt?: string;
  testStatus?: 'success' | 'failed' | 'untested';
  testLatencyMs?: number;
  hasEnvKey?: boolean;
  apiKeyMasked?: string;
}

export type PromptCategory = 
  | 'financial_analysis'
  | 'news_articles'
  | 'seo_meta'
  | 'translation'
  | 'landing_pages'
  | 'social_marketing'
  | 'general';

export interface PromptVariable {
  key: string;
  labelAr: string;
  defaultValue?: string;
  placeholderAr?: string;
  type?: 'text' | 'textarea' | 'select' | 'number';
  options?: string[];
}

export interface PromptTemplate {
  id: string;
  title: string;
  titleAr: string;
  category: PromptCategory;
  descriptionAr: string;
  systemInstruction?: string;
  promptText: string;
  variables: PromptVariable[];
  isCustom?: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AiUsageLog {
  id: string;
  timestamp: string;
  user: string;
  promptName: string;
  category: string;
  provider: AiProviderId;
  providerName: string;
  model: string;
  promptText: string;
  responseTextPreview: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  responseTimeMs: number;
  status: 'success' | 'error';
  errorMessage?: string;
  estimatedCostUsd: number;
}

export interface AiGenerationRequest {
  prompt: string;
  promptName?: string;
  category?: string;
  systemInstruction?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  topK?: number;
  responseMimeType?: 'text/plain' | 'application/json';
}

export interface AiGenerationResponse {
  success: boolean;
  text: string;
  json?: any;
  usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    responseTimeMs: number;
    estimatedCostUsd: number;
  };
  provider: string;
  model: string;
  error?: string;
}
