import { describe, expect, it } from 'vitest';
import { hasMinimumRole, hasPermission } from '@/constants/permissions';

describe('RBAC permissions', () => {
  it('grants full permissions to owner and restricts viewer to read/export', () => {
    expect(hasPermission('owner', 'workspace.delete')).toBe(true);
    expect(hasPermission('admin', 'workspace.delete')).toBe(false);
    expect(hasPermission('admin', 'members.manage')).toBe(true);
    expect(hasPermission('manager', 'records.delete')).toBe(true);
    expect(hasPermission('member', 'records.write')).toBe(true);
    expect(hasPermission('member', 'records.delete')).toBe(false);
    expect(hasPermission('viewer', 'records.read')).toBe(true);
    expect(hasPermission('viewer', 'records.write')).toBe(false);
    expect(hasPermission(null, 'records.read')).toBe(false);
  });

  it('checks minimum role hierarchy accurately', () => {
    expect(hasMinimumRole('owner', 'admin')).toBe(true);
    expect(hasMinimumRole('manager', 'admin')).toBe(false);
    expect(hasMinimumRole('member', 'viewer')).toBe(true);
  });
});
