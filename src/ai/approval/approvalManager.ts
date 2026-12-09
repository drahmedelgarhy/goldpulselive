import { AgentPlan } from '../types';

export class ApprovalManager {
  private pendingApprovals: Map<string, AgentPlan> = new Map();

  public registerPendingApproval(plan: AgentPlan): void {
    this.pendingApprovals.set(plan.id, plan);
  }

  public getPendingApprovals(): AgentPlan[] {
    return Array.from(this.pendingApprovals.values());
  }

  public approvePlan(planId: string): AgentPlan | null {
    const plan = this.pendingApprovals.get(planId);
    if (plan) {
      plan.status = 'executing';
      plan.requiresApproval = false;
      this.pendingApprovals.delete(planId);
      return plan;
    }
    return null;
  }

  public rejectPlan(planId: string, reasonAr: string = 'تم الرفض بواسطة المشرف'): AgentPlan | null {
    const plan = this.pendingApprovals.get(planId);
    if (plan) {
      plan.status = 'rejected';
      this.pendingApprovals.delete(planId);
      return plan;
    }
    return null;
  }
}

export const approvalManager = new ApprovalManager();
