import { hasMinimumRole, hasPermission, type PermissionKey } from '@/constants/permissions';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import type { WorkspaceRole } from '@/types/database';

export function usePermissions() {
  const role = useWorkspaceStore((s) => s.activeRole);

  return {
    role,
    can: (permission: PermissionKey) => hasPermission(role, permission),
    isAtLeast: (minRole: WorkspaceRole) => hasMinimumRole(role, minRole),
    isReadOnly: role === 'viewer',
  };
}
