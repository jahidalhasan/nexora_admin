import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type { ActivityLog } from '@/types/database';

export async function logActivity(params: {
  workspaceId: string;
  actorId?: string | null;
  actorName?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  entityName?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (!isSupabaseConfigured) return;
  try {
    const supabase = getSupabaseClient();
    await supabase.from('activity_logs').insert({
      workspace_id: params.workspaceId,
      actor_id: params.actorId ?? null,
      actor_name: params.actorName ?? null,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      entity_name: params.entityName ?? null,
      metadata: params.metadata ?? {},
    });
  } catch {
    // Non-blocking audit log write
  }
}

export async function listActivityLogs(workspaceId: string, limit = 100): Promise<ActivityLog[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('activity_logs')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as ActivityLog[];
}
