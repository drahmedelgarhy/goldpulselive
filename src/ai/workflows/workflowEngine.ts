import { AgentPlan, UserRole } from '../types';
import { aiPlanner } from '../planner/aiPlanner';
import { toolRegistry } from '../tools/toolRegistry';
import { permissionManager } from '../permissions/permissionManager';
import { providerRouter } from '../providers/providerRouter';
import { previewManager } from '../preview/previewManager';
import { memoryManager } from '../memory/memoryManager';
import { auditLogger } from '../audit/auditLogger';
import { rollbackManager } from '../rollback/rollbackManager';
import { localizationEngine } from '../localization/localizationEngine';

export class WorkflowEngine {
  public async processAndExecute(
    userPrompt: string,
    userRole: UserRole = 'administrator',
    userEmail: string = 'admin@goldpulselive.com',
    forcePublish: boolean = false
  ): Promise<AgentPlan> {
    const startTime = Date.now();

    // 1. Intent Detection & Planning
    const planDesign = aiPlanner.planTasks(userPrompt);

    // 2. Provider Router
    const provider = providerRouter.selectSmartProvider(userPrompt, 'low');

    // 3. Permission Checks & Sensitivity Assessment
    let hasHighSensitivity = false;
    for (const task of planDesign.tasks) {
      const toolDef = toolRegistry.getTool(task.toolName);
      if (toolDef) {
        task.sensitivity = toolDef.sensitivity;
        task.requiredRole = toolDef.requiredRole;

        const permCheck = permissionManager.validateAction(userRole, task.requiredRole, task.sensitivity);
        if (!permCheck.allowed) {
          task.status = 'failed';
          task.error = permCheck.reasonAr;
        }
      }
      if (task.sensitivity === 'high' || task.sensitivity === 'critical') {
        hasHighSensitivity = true;
      }
    }

    const requiresApproval = !forcePublish && hasHighSensitivity;

    // 4. Generate Previews & Localizations
    const preview = previewManager.generatePreview(userPrompt, planDesign.tasks);
    const localization = localizationEngine.generateDualLanguageContent(userPrompt);

    // 5. Create Rollback Snapshot before executing mutations
    const snapshot = rollbackManager.createSnapshot(
      'plan_' + Date.now(),
      `حالة حية قبل تنفيذ أمر: (${userPrompt})`
    );

    // 6. Execute Tasks via Tool Registry
    const executedTools: string[] = [];

    for (const task of planDesign.tasks) {
      if (task.status === 'failed') continue;

      const tool = toolRegistry.getTool(task.toolName);
      if (tool) {
        task.status = 'in_progress';
        try {
          const result = await tool.execute(task.parameters);
          if (result.success) {
            task.status = 'completed';
            task.resultPreview = result.data || result.message;
            executedTools.push(tool.name);

            // Update memory with last active item
            if (result.data && result.data.id) {
              memoryManager.setLastActiveEntity(
                result.data.id,
                tool.category,
                result.data.titleAr || userPrompt,
                result.data
              );
            }
          } else {
            task.status = 'failed';
            task.error = result.message;
          }
        } catch (err: any) {
          task.status = 'failed';
          task.error = err.message || 'خطأ غير متوقع أثناء التنفيذ';
        }
      } else {
        task.status = 'failed';
        task.error = `الأداة (${task.toolName}) غير متوفرة بالسجل`;
      }
    }

    const durationMs = Date.now() - startTime;

    const finalPlan: AgentPlan = {
      id: 'plan_' + Date.now(),
      conversationId: 'conv_' + Date.now(),
      userPrompt,
      createdAt: new Date().toISOString(),
      intentSummaryAr: planDesign.intentSummaryAr,
      intentSummaryEn: planDesign.intentSummaryEn,
      providerUsed: provider.name,
      estimatedCostUsd: provider.costPer1000TokensUsd,
      tasks: planDesign.tasks,
      status: requiresApproval ? 'awaiting_approval' : 'completed',
      requiresApproval,
      localization,
      previewResult: preview
    };

    // 7. Record Turn & Audit Log
    memoryManager.recordConversationTurn({
      id: 'turn_' + Date.now(),
      timestamp: new Date().toISOString(),
      userPrompt,
      activeEntityId: memoryManager.getLastActiveEntity()?.id,
      activeEntityType: memoryManager.getLastActiveEntity()?.type as any,
      planSummaryAr: planDesign.intentSummaryAr
    });

    auditLogger.recordLog({
      userEmail,
      userRole,
      prompt: userPrompt,
      planId: finalPlan.id,
      toolsUsed: executedTools,
      providerUsed: provider.name,
      costUsd: provider.costPer1000TokensUsd,
      executionDurationMs: durationMs,
      status: finalPlan.tasks.some(t => t.status === 'failed') ? 'FAILED' : 'SUCCESS',
      detailsAr: `تم تنفيذ الخطة بنجاح برقم (${finalPlan.id}) وعدد (${executedTools.length}) أدوات.`
    });

    return finalPlan;
  }
}

export const workflowEngine = new WorkflowEngine();
