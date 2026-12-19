import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { createWorkspaceCrudService } from './crudService';
import type {
  AiConversation,
  AiMessage,
  CalendarEvent,
  Customer,
  Employee,
  FileRecord,
  Note,
  NotificationItem,
  Order,
  OrderItem,
  Product,
  ProductCategory,
  Project,
  ReportRecord,
  Task,
  TaskComment,
} from '@/types/database';

export const customerService = createWorkspaceCrudService<
  Customer,
  Partial<Omit<Customer, 'id' | 'created_at' | 'updated_at'>> & { name: string; email: string }
>('customers');

export const categoryService = createWorkspaceCrudService<
  ProductCategory,
  { name: string; slug: string; description?: string | null }
>('product_categories', { orderBy: 'name', ascending: true });

export const productService = createWorkspaceCrudService<
  Product,
  Partial<Omit<Product, 'id' | 'created_at' | 'updated_at' | 'category'>> & {
    name: string;
    sku: string;
    price: number;
  }
>('products', { select: '*, category:product_categories(*)' });

export const orderService = createWorkspaceCrudService<
  Order,
  Partial<Omit<Order, 'id' | 'created_at' | 'updated_at' | 'customer' | 'items'>> & {
    order_number: string;
  }
>('orders', {
  select: '*, customer:customers(id, name, email, company), items:order_items(*)',
  orderBy: 'ordered_at',
  ascending: false,
});

export const employeeService = createWorkspaceCrudService<
  Employee,
  Partial<Omit<Employee, 'id' | 'created_at' | 'updated_at'>> & {
    full_name: string;
    email: string;
    department: string;
    job_title: string;
  }
>('employees');

export const projectService = createWorkspaceCrudService<
  Project,
  Partial<Omit<Project, 'id' | 'created_at' | 'updated_at'>> & { name: string }
>('projects');

export const taskService = createWorkspaceCrudService<
  Task,
  Partial<Omit<Task, 'id' | 'created_at' | 'updated_at' | 'project' | 'assignee'>> & {
    title: string;
  }
>('tasks', {
  select: '*, project:projects(id, name), assignee:profiles!tasks_assignee_id_fkey(id, full_name, email, avatar_url)',
});

export const eventService = createWorkspaceCrudService<
  CalendarEvent,
  Partial<Omit<CalendarEvent, 'id' | 'created_at' | 'updated_at'>> & {
    title: string;
    start_time: string;
    end_time: string;
  }
>('events', { orderBy: 'start_time', ascending: true });

export const noteService = createWorkspaceCrudService<
  Note,
  Partial<Omit<Note, 'id' | 'created_at' | 'updated_at'>> & { title: string }
>('notes', { orderBy: 'is_pinned', ascending: false });

export const reportService = createWorkspaceCrudService<
  ReportRecord,
  Omit<ReportRecord, 'id' | 'created_at'>
>('reports');

// Specialized helpers
export async function createOrderWithItems(params: {
  workspaceId: string;
  order: Partial<Order> & { order_number: string };
  items: Array<Omit<OrderItem, 'id' | 'workspace_id' | 'order_id' | 'created_at'>>;
}): Promise<Order> {
  const supabase = getSupabaseClient();
  const subtotal = params.items.reduce((sum, item) => sum + item.total_price, 0);
  const tax = params.order.tax_amount ?? 0;
  const discount = params.order.discount_amount ?? 0;
  const total = Math.max(0, subtotal + tax - discount);

  const { data: createdOrder, error: orderErr } = await supabase
    .from('orders')
    .insert({
      ...params.order,
      workspace_id: params.workspaceId,
      subtotal,
      total_amount: total,
    })
    .select('*')
    .single();

  if (orderErr) throw orderErr;

  if (params.items.length > 0) {
    const { error: itemsErr } = await supabase.from('order_items').insert(
      params.items.map((item) => ({
        ...item,
        workspace_id: params.workspaceId,
        order_id: (createdOrder as Order).id,
      })),
    );
    if (itemsErr) throw itemsErr;
  }

  return createdOrder as Order;
}

export async function listTaskComments(taskId: string): Promise<TaskComment[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('task_comments')
    .select('*, author:profiles(id, full_name, avatar_url, email)')
    .eq('task_id', taskId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as TaskComment[];
}

export async function addTaskComment(params: {
  workspaceId: string;
  taskId: string;
  authorId: string;
  content: string;
}): Promise<TaskComment> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('task_comments')
    .insert({
      workspace_id: params.workspaceId,
      task_id: params.taskId,
      author_id: params.authorId,
      content: params.content,
    })
    .select('*, author:profiles(id, full_name, avatar_url, email)')
    .single();
  if (error) throw error;
  return data as TaskComment;
}

export async function listNotifications(userId: string): Promise<NotificationItem[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []) as NotificationItem[];
}

export async function markNotificationRead(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) throw error;
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  if (error) throw error;
}

export async function listFiles(workspaceId: string): Promise<FileRecord[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('files')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as FileRecord[];
}

export async function uploadWorkspaceFile(params: {
  workspaceId: string;
  file: File;
  category: string;
  uploadedBy: string;
}): Promise<FileRecord> {
  const supabase = getSupabaseClient();
  const sanitized = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${params.workspaceId}/${Date.now()}-${sanitized}`;

  const { error: uploadError } = await supabase.storage
    .from('workspace-files')
    .upload(storagePath, params.file);
  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from('files')
    .insert({
      workspace_id: params.workspaceId,
      name: params.file.name,
      storage_path: storagePath,
      bucket_id: 'workspace-files',
      mime_type: params.file.type || 'application/octet-stream',
      size_bytes: params.file.size,
      category: params.category,
      uploaded_by: params.uploadedBy,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as FileRecord;
}

export async function getFileSignedUrl(storagePath: string): Promise<string> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage
    .from('workspace-files')
    .createSignedUrl(storagePath, 300);
  if (error) throw error;
  return data.signedUrl;
}

export async function deleteWorkspaceFile(record: FileRecord): Promise<void> {
  const supabase = getSupabaseClient();
  await supabase.storage.from(record.bucket_id).remove([record.storage_path]);
  const { error } = await supabase.from('files').delete().eq('id', record.id);
  if (error) throw error;
}

export async function listAiConversations(workspaceId: string, userId: string): Promise<AiConversation[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('ai_conversations')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as AiConversation[];
}

export async function createAiConversation(params: {
  workspaceId: string;
  userId: string;
  title: string;
}): Promise<AiConversation> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('ai_conversations')
    .insert({
      workspace_id: params.workspaceId,
      user_id: params.userId,
      title: params.title,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as AiConversation;
}

export async function listAiMessages(conversationId: string): Promise<AiMessage[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('ai_messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as AiMessage[];
}

export async function sendAiPrompt(params: {
  workspaceId: string;
  conversationId: string;
  message: string;
  history: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
}): Promise<{ configured: boolean; reply?: string; error?: string; model?: string }> {
  const supabase = getSupabaseClient();
  // Persist user message first
  const { error: msgErr } = await supabase.from('ai_messages').insert({
    workspace_id: params.workspaceId,
    conversation_id: params.conversationId,
    role: 'user',
    content: params.message,
  });
  if (msgErr) throw msgErr;

  const { data, error } = await supabase.functions.invoke('ai-assistant', {
    body: params,
  });

  if (error) {
    return {
      configured: false,
      error: error.message || 'AI Edge Function is not deployed or no server AI API key is configured.',
    };
  }

  const payload = data as { configured?: boolean; reply?: string; error?: string; model?: string };
  if (payload?.configured && payload.reply) {
    await supabase.from('ai_messages').insert({
      workspace_id: params.workspaceId,
      conversation_id: params.conversationId,
      role: 'assistant',
      content: payload.reply,
      model: payload.model ?? null,
    });
    return { configured: true, reply: payload.reply, model: payload.model };
  }

  return {
    configured: false,
    error: payload?.error ?? 'No AI provider is configured on the server.',
  };
}
