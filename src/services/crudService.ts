import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

export interface WorkspaceCrudService<TRow, TInsert, TUpdate> {
  list: (workspaceId: string) => Promise<TRow[]>;
  create: (payload: TInsert & { workspace_id: string }) => Promise<TRow>;
  update: (id: string, workspaceId: string, payload: TUpdate) => Promise<TRow>;
  remove: (id: string, workspaceId: string) => Promise<void>;
}

export function createWorkspaceCrudService<
  TRow,
  TInsert extends Record<string, unknown>,
  TUpdate extends Record<string, unknown> = Partial<TInsert>,
>(
  table: string,
  options?: {
    select?: string;
    orderBy?: string;
    ascending?: boolean;
  },
): WorkspaceCrudService<TRow, TInsert, TUpdate> {
  const selectClause = options?.select ?? '*';
  const orderBy = options?.orderBy ?? 'created_at';
  const ascending = options?.ascending ?? false;

  return {
    async list(workspaceId: string): Promise<TRow[]> {
      if (!isSupabaseConfigured || !workspaceId) return [];
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from(table)
        .select(selectClause)
        .eq('workspace_id', workspaceId)
        .order(orderBy, { ascending });
      if (error) throw error;
      return (data ?? []) as TRow[];
    },

    async create(payload: TInsert & { workspace_id: string }): Promise<TRow> {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from(table)
        .insert(payload)
        .select(selectClause)
        .single();
      if (error) throw error;
      return data as TRow;
    },

    async update(id: string, workspaceId: string, payload: TUpdate): Promise<TRow> {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from(table)
        .update(payload as Record<string, unknown>)
        .eq('id', id)
        .eq('workspace_id', workspaceId)
        .select(selectClause)
        .single();
      if (error) throw error;
      return data as TRow;
    },

    async remove(id: string, workspaceId: string): Promise<void> {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from(table)
        .delete()
        .eq('id', id)
        .eq('workspace_id', workspaceId);
      if (error) throw error;
    },
  };
}
