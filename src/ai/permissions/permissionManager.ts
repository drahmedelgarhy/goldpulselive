import { UserRole, SensitivityLevel } from '../types';

export class PermissionManager {
  private roleHierarchy: Record<UserRole, number> = {
    viewer: 1,
    editor: 2,
    publisher: 3,
    administrator: 4,
    super_admin: 5
  };

  private sensitivityRequirements: Record<SensitivityLevel, UserRole> = {
    low: 'editor',
    medium: 'publisher',
    high: 'administrator',
    critical: 'super_admin'
  };

  // Check if current user role meets or exceeds required role
  public hasPermission(userRole: UserRole, requiredRole: UserRole): boolean {
    const userLevel = this.roleHierarchy[userRole] || 1;
    const requiredLevel = this.roleHierarchy[requiredRole] || 1;
    return userLevel >= requiredLevel;
  }

  // Check if operation sensitivity requires approval
  public isApprovalRequired(sensitivity: SensitivityLevel, userRole: UserRole): boolean {
    const requiredRole = this.sensitivityRequirements[sensitivity];
    return !this.hasPermission(userRole, requiredRole) || sensitivity === 'critical' || sensitivity === 'high';
  }

  // Validate action execution
  public validateAction(userRole: UserRole, requiredRole: UserRole, sensitivity: SensitivityLevel): { allowed: boolean; reasonAr: string } {
    if (!this.hasPermission(userRole, requiredRole)) {
      return {
        allowed: false,
        reasonAr: `غير مسموح بهذا الإجراء. الصلاحية المطلوبة هي (${requiredRole}) بينما صلاحيتك الحالية هي (${userRole}).`
      };
    }
    return { allowed: true, reasonAr: 'تم اجتياز فحص الصلاحيات والأمان بنجاح' };
  }
}

export const permissionManager = new PermissionManager();
