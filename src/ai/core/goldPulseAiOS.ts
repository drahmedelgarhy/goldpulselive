import { AgentPlan, UserRole } from '../types';
import { AI_OS_CONFIG } from '../config';
import { workflowEngine } from '../workflows/workflowEngine';
import { toolRegistry } from '../tools/toolRegistry';
import { memoryManager } from '../memory/memoryManager';
import { auditLogger } from '../audit/auditLogger';
import { rollbackManager } from '../rollback/rollbackManager';
import { providerRouter } from '../providers/providerRouter';
import { approvalManager } from '../approval/approvalManager';

export class GoldPulseAiOS {
  public readonly config = AI_OS_CONFIG;

  public async executeNaturalLanguageCommand(
    prompt: string,
    userRole: UserRole = 'administrator',
    userEmail: string = 'admin@goldpulselive.com',
    forcePublish: boolean = false
  ): Promise<AgentPlan> {
    return workflowEngine.processAndExecute(prompt, userRole, userEmail, forcePublish);
  }

  public getAvailableTools() {
    return toolRegistry.getAllTools();
  }

  public getMemoryContext() {
    return memoryManager.getMemory();
  }

  public getAuditLogs() {
    return auditLogger.getLogs();
  }

  public getSnapshots() {
    return rollbackManager.getSnapshots();
  }

  public rollbackToSnapshot(snapshotId: string) {
    return rollbackManager.rollbackToSnapshot(snapshotId);
  }

  public getProviders() {
    return providerRouter.getAvailableProviders();
  }

  public approvePlan(planId: string) {
    return approvalManager.approvePlan(planId);
  }

  public getStatusReport() {
    return {
      systemName: AI_OS_CONFIG.systemName,
      version: AI_OS_CONFIG.version,
      status: 'OPERATIONAL_READY',
      registeredToolsCount: toolRegistry.getAllTools().length,
      auditLogsCount: auditLogger.getLogs().length,
      snapshotsCount: rollbackManager.getSnapshots().length,
      availableProvidersCount: providerRouter.getAvailableProviders().length
    };
  }
}

export const goldPulseAiOS = new GoldPulseAiOS();
