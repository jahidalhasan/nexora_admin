import type { WorkspaceRole } from '@/types/database';

export type PermissionKey =
  | 'workspace.manage'
  | 'workspace.delete'
  | 'members.manage'
  | 'records.read'
  | 'records.write'
  | 'records.delete'
  | 'employees.write'
  | 'employees.delete'
  | 'files.write'
  | 'files.delete'
  | 'reports.export'
  | 'ai.use';

export const ROLE_LEVEL: Record<WorkspaceRole, number> = {
  owner: 100,
  admin: 80,
  manager: 60,
  member: 40,
  viewer: 20,
};

export const ROLE_PERMISSIONS: Record<WorkspaceRole, readonly PermissionKey[]> = {
  owner: [
    'workspace.manage',
    'workspace.delete',
    'members.manage',
    'records.read',
    'records.write',
    'records.delete',
    'employees.write',
    'employees.delete',
    'files.write',
    'files.delete',
    'reports.export',
    'ai.use',
  ],
  admin: [
    'workspace.manage',
    'members.manage',
    'records.read',
    'records.write',
    'records.delete',
    'employees.write',
    'employees.delete',
    'files.write',
    'files.delete',
    'reports.export',
    'ai.use',
  ],
  manager: [
    'records.read',
    'records.write',
    'records.delete',
    'employees.write',
    'files.write',
    'files.delete',
    'reports.export',
    'ai.use',
  ],
  member: [
    'records.read',
    'records.write',
    'files.write',
    'reports.export',
    'ai.use',
  ],
  viewer: ['records.read', 'reports.export'],
};

export function hasPermission(role: WorkspaceRole | null | undefined, permission: PermissionKey): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function hasMinimumRole(role: WorkspaceRole | null | undefined, minRole: WorkspaceRole): boolean {
  if (!role) return false;
  return ROLE_LEVEL[role] >= ROLE_LEVEL[minRole];
}
