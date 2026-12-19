import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEq = vi.fn();
const mockOrder = vi.fn();
const mockSingle = vi.fn();
const mockSelect = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();
const mockFrom = vi.fn();

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  getSupabaseClient: () => ({
    from: mockFrom,
  }),
}));

import { createWorkspaceCrudService } from '@/services/crudService';

interface DummyRecord {
  id: string;
  workspace_id: string;
  name: string;
}

describe('createWorkspaceCrudService integration', () => {
  const service = createWorkspaceCrudService<DummyRecord, { name: string }>('customers');

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists records scoped strictly to workspace_id', async () => {
    mockOrder.mockResolvedValueOnce({
      data: [{ id: '1', workspace_id: 'ws-1', name: 'Elena' }],
      error: null,
    });
    mockEq.mockReturnValue({ order: mockOrder });
    mockSelect.mockReturnValue({ eq: mockEq });
    mockFrom.mockReturnValue({ select: mockSelect });

    const rows = await service.list('ws-1');
    expect(mockFrom).toHaveBeenCalledWith('customers');
    expect(mockEq).toHaveBeenCalledWith('workspace_id', 'ws-1');
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe('Elena');
  });

  it('creates a record and returns the inserted row', async () => {
    mockSingle.mockResolvedValueOnce({
      data: { id: '2', workspace_id: 'ws-1', name: 'Marcus' },
      error: null,
    });
    mockSelect.mockReturnValue({ single: mockSingle });
    mockInsert.mockReturnValue({ select: mockSelect });
    mockFrom.mockReturnValue({ insert: mockInsert });

    const created = await service.create({ workspace_id: 'ws-1', name: 'Marcus' });
    expect(mockInsert).toHaveBeenCalledWith({ workspace_id: 'ws-1', name: 'Marcus' });
    expect(created.id).toBe('2');
  });

  it('updates and deletes records enforcing workspace_id filter', async () => {
    mockSingle.mockResolvedValueOnce({
      data: { id: '2', workspace_id: 'ws-1', name: 'Marcus Updated' },
      error: null,
    });
    mockSelect.mockReturnValue({ single: mockSingle });
    mockEq.mockReturnValue({ eq: mockEq, select: mockSelect });
    mockUpdate.mockReturnValue({ eq: mockEq });
    mockFrom.mockReturnValue({ update: mockUpdate });

    const updated = await service.update('2', 'ws-1', { name: 'Marcus Updated' });
    expect(updated.name).toBe('Marcus Updated');
    expect(mockEq).toHaveBeenCalledWith('id', '2');
    expect(mockEq).toHaveBeenCalledWith('workspace_id', 'ws-1');

    const deleteChain = { eq: vi.fn() };
    deleteChain.eq.mockReturnValueOnce(deleteChain).mockResolvedValueOnce({ error: null });
    mockDelete.mockReturnValue(deleteChain);
    mockFrom.mockReturnValue({ delete: mockDelete });

    await service.remove('2', 'ws-1');
    expect(deleteChain.eq).toHaveBeenCalledWith('id', '2');
    expect(deleteChain.eq).toHaveBeenCalledWith('workspace_id', 'ws-1');
  });
});
