import { RollbackSnapshot } from '../types';
import { adminService } from '../../services/adminService';

const SNAPSHOTS_KEY = 'goldpulse_ai_os_rollback_snapshots';

export class RollbackManager {
  private snapshots: RollbackSnapshot[] = [];

  constructor() {
    this.loadSnapshots();
  }

  private loadSnapshots() {
    try {
      const saved = localStorage.getItem(SNAPSHOTS_KEY);
      if (saved) {
        this.snapshots = JSON.parse(saved);
      }
    } catch (e) {
      console.warn('⚠️ [RollbackManager] Failed to load snapshots:', e);
    }
  }

  private saveSnapshots() {
    try {
      localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(this.snapshots.slice(0, 30)));
    } catch (e) {
      console.error('❌ [RollbackManager] Failed to persist snapshots:', e);
    }
  }

  // Create state snapshot before executing mutation plan
  public createSnapshot(planId: string, descriptionAr: string): RollbackSnapshot {
    const snapshot: RollbackSnapshot = {
      id: 'snap_' + Date.now(),
      planId,
      timestamp: new Date().toISOString(),
      descriptionAr,
      stateData: {
        sections: adminService.getDraftHomepageSections(),
        menus: adminService.getDraftMenus()
      }
    };

    this.snapshots.unshift(snapshot);
    this.saveSnapshots();
    return snapshot;
  }

  public getSnapshots(): RollbackSnapshot[] {
    return this.snapshots;
  }

  // Rollback state back to specific snapshot
  public rollbackToSnapshot(snapshotId: string): { success: boolean; message: string } {
    const target = this.snapshots.find(s => s.id === snapshotId);
    if (!target) {
      return { success: false, message: 'لم يتم العثور على النسخة الاحتياطية المطلوبة' };
    }

    try {
      if (target.stateData.sections) {
        adminService.saveHomepageSections(target.stateData.sections, true);
      }
      if (target.stateData.menus) {
        adminService.saveMenus(target.stateData.menus);
      }

      return {
        success: true,
        message: `تم التراجع بنجاح إلى حالة النظام بتاريخ (${new Date(target?.timestamp || Date.now()).toLocaleString('ar-EG')}) - ${target.descriptionAr}`
      };
    } catch (err: any) {
      return {
        success: false,
        message: 'فشل التراجع عن التغييرات: ' + err.message
      };
    }
  }
}

export const rollbackManager = new RollbackManager();
