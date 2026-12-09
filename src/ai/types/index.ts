export type UserRole = 'viewer' | 'editor' | 'publisher' | 'administrator' | 'super_admin';

export type SensitivityLevel = 'low' | 'medium' | 'high' | 'critical';

export type AgentPlanStatus =
  | 'planning'
  | 'analyzing'
  | 'awaiting_approval'
  | 'executing'
  | 'completed'
  | 'rejected'
  | 'failed'
  | 'rolled_back';

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';

export interface AgentTask {
  id: string;
  taskTitleAr: string;
  taskTitleEn: string;
  toolName: string;
  status: TaskStatus;
  parameters: Record<string, any>;
  resultPreview?: any;
  error?: string;
  sensitivity: SensitivityLevel;
  requiredRole: UserRole;
}

export interface LocalizationContent {
  ar: {
    title: string;
    summary: string;
    contentHtml?: string;
    keywords?: string[];
    seoMeta?: {
      metaTitle: string;
      metaDescription: string;
      ogTitle: string;
      ogDescription: string;
      canonicalUrl: string;
      slug: string;
      schemaJsonLd: Record<string, any>;
    };
  };
  en: {
    title: string;
    summary: string;
    contentHtml?: string;
    keywords?: string[];
    seoMeta?: {
      metaTitle: string;
      metaDescription: string;
      ogTitle: string;
      ogDescription: string;
      canonicalUrl: string;
      slug: string;
      schemaJsonLd: Record<string, any>;
    };
  };
}

export interface AgentPlan {
  id: string;
  conversationId: string;
  userPrompt: string;
  createdAt: string;
  intentSummaryAr: string;
  intentSummaryEn: string;
  providerUsed: string;
  estimatedCostUsd: number;
  tasks: AgentTask[];
  status: AgentPlanStatus;
  requiresApproval: boolean;
  approvalTarget?: string;
  localization?: LocalizationContent;
  previewResult?: PreviewResult;
}

export interface PreviewResult {
  summaryAr: string;
  affectedSections: string[];
  databaseChanges: {
    entity: string;
    action: 'CREATE' | 'UPDATE' | 'DELETE';
    details: any;
  }[];
  notificationsToBroadCast?: {
    channel: 'push' | 'email' | 'telegram' | 'in_app';
    recipient: string;
    title: string;
    body: string;
  }[];
  seoMetaPreview?: any;
}

export interface ToolDefinition {
  name: string;
  descriptionAr: string;
  descriptionEn: string;
  category: 'content' | 'pages' | 'academy' | 'signals' | 'memberships' | 'marketing' | 'system' | 'settings' | 'seo';
  sensitivity: SensitivityLevel;
  requiredRole: UserRole;
  execute: (params: any) => Promise<{ success: boolean; data?: any; message: string }>;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userEmail: string;
  userRole: UserRole;
  prompt: string;
  planId: string;
  toolsUsed: string[];
  providerUsed: string;
  costUsd: number;
  executionDurationMs: number;
  status: 'SUCCESS' | 'FAILED' | 'ROLLED_BACK';
  detailsAr: string;
}

export interface RollbackSnapshot {
  id: string;
  planId: string;
  timestamp: string;
  descriptionAr: string;
  stateData: Record<string, any>;
}

export interface ConversationTurn {
  id: string;
  timestamp: string;
  userPrompt: string;
  activeEntityId?: string;
  activeEntityType?: 'landing_page' | 'news_article' | 'academy_lesson' | 'vip_signal' | 'menu' | 'coupon' | 'general';
  planSummaryAr: string;
}

export interface MemoryContext {
  lastActiveEntity?: {
    id: string;
    type: string;
    titleAr: string;
    payload: any;
  };
  brandStyle: {
    primaryColor: string;
    themeDarkBg: string;
    toneOfVoiceAr: string;
    keyTerminologyAr: string[];
  };
  recentTurns: ConversationTurn[];
}

export interface ProviderConfig {
  id: 'gemini_flash' | 'gemini_pro' | 'deepseek_v3' | 'deepseek_r1' | 'openai_gpt4' | 'claude_35';
  name: string;
  costPer1000TokensUsd: number;
  isAvailable: boolean;
  priority: number;
}
