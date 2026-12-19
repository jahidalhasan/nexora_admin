import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Bot, Loader2, MessageSquarePlus, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { getErrorMessage } from '@/lib/errors';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  createAiConversation,
  listAiConversations,
  listAiMessages,
  sendAiPrompt,
} from '@/services/domainServices';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

const SUGGESTED_PROMPTS = [
  'Summarize key KPIs I should monitor weekly in an admin operations dashboard.',
  'Draft an executive update email for our Q4 platform project.',
  'Suggest 5 inventory management rules to prevent stockouts.',
];

export function AiAssistantPage() {
  const workspaceId = useWorkspaceStore((s) => s.activeWorkspaceId) ?? '';
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [sending, setSending] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);

  const conversationsQ = useQuery({
    queryKey: ['ai-conversations', workspaceId, user?.id],
    queryFn: () => listAiConversations(workspaceId, user?.id ?? ''),
    enabled: Boolean(workspaceId && user?.id && isSupabaseConfigured),
  });

  const selectedConvId = activeConvId ?? conversationsQ.data?.[0]?.id ?? null;

  const messagesQ = useQuery({
    queryKey: ['ai-messages', selectedConvId],
    queryFn: () => listAiMessages(selectedConvId ?? ''),
    enabled: Boolean(selectedConvId && isSupabaseConfigured),
  });

  const handleNewConversation = async () => {
    if (!workspaceId || !user || !isSupabaseConfigured) {
      toast.error('Connect Supabase and sign in to create AI conversations.');
      return;
    }
    const conv = await createAiConversation({
      workspaceId,
      userId: user.id,
      title: `Session ${new Date().toLocaleTimeString()}`,
    });
    setActiveConvId(conv.id);
    await queryClient.invalidateQueries({ queryKey: ['ai-conversations', workspaceId, user.id] });
  };

  const handleSend = async (textOverride?: string) => {
    const content = (textOverride ?? prompt).trim();
    if (!content) return;

    if (!isSupabaseConfigured || !workspaceId || !user) {
      setConfigError(
        'Supabase and a server-side AI provider secret (AI_API_KEY in Edge Function secrets) are required to run live AI completions.',
      );
      return;
    }

    setSending(true);
    setConfigError(null);
    try {
      let convId = selectedConvId;
      if (!convId) {
        const created = await createAiConversation({
          workspaceId,
          userId: user.id,
          title: content.slice(0, 48),
        });
        convId = created.id;
        setActiveConvId(convId);
        await queryClient.invalidateQueries({ queryKey: ['ai-conversations', workspaceId, user.id] });
      }

      const history = (messagesQ.data ?? []).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setPrompt('');
      const response = await sendAiPrompt({
        workspaceId,
        conversationId: convId,
        message: content,
        history,
      });

      await queryClient.invalidateQueries({ queryKey: ['ai-messages', convId] });

      if (!response.configured) {
        setConfigError(
          response.error ??
            'No AI provider key is configured on the server. Set AI_API_KEY in Supabase Edge Function secrets.',
        );
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to send message'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Assistant"
        description="Provider-independent operational copilot backed by a secure Supabase Edge Function."
        actions={
          <Button
            variant="outline"
            onClick={handleNewConversation}
            leftIcon={<MessageSquarePlus className="h-4 w-4" />}
          >
            New Chat
          </Button>
        }
      />

      <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 px-4 py-3 text-xs text-text-secondary flex items-start gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0 text-indigo-500 mt-0.5" />
        <div>
          <strong className="text-text-primary">Server-Side AI Architecture:</strong> API keys are never stored or exposed in browser code. Deploy{' '}
          <code className="rounded bg-bg-muted px-1 py-0.5 font-mono">supabase/functions/ai-assistant</code> and set{' '}
          <code className="rounded bg-bg-muted px-1 py-0.5 font-mono">AI_API_KEY</code> in Supabase secrets to enable live completions.
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Conversation Sidebar */}
        <Card className="lg:col-span-4 xl:col-span-3 p-3 space-y-2 h-[540px] flex flex-col">
          <p className="px-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
            Conversation History
          </p>
          <div className="flex-1 overflow-y-auto space-y-1">
            {(conversationsQ.data ?? []).length === 0 ? (
              <p className="px-2 py-4 text-xs text-text-muted">No conversations yet.</p>
            ) : (
              (conversationsQ.data ?? []).map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveConvId(conv.id)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-xs font-medium truncate cursor-pointer transition-colors ${
                    conv.id === selectedConvId
                      ? 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-300'
                      : 'text-text-secondary hover:bg-bg-muted'
                  }`}
                >
                  {conv.title}
                </button>
              ))
            )}
          </div>
        </Card>

        {/* Chat Window */}
        <Card className="lg:col-span-8 xl:col-span-9 flex flex-col h-[540px] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {(messagesQ.data ?? []).length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center space-y-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  <Bot className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-text-primary">Nexora AI Copilot</h3>
                  <p className="mt-1 max-w-md text-xs text-text-muted">
                    Ask operational questions or pick a suggested prompt below.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 max-w-xl">
                  {SUGGESTED_PROMPTS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => handleSend(sp)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-muted/40 px-3 py-2 text-xs text-text-secondary hover:border-indigo-500/40 hover:text-text-primary cursor-pointer text-left"
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                      <span>{sp}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              (messagesQ.data ?? []).map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-indigo-600 text-white'
                        : 'border border-border-subtle bg-bg-muted/60 text-text-primary'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-text-muted">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                <span>Waiting for server AI response...</span>
              </div>
            )}

            {configError && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                <strong>AI Provider Not Configured:</strong> {configError}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-border-subtle p-3 bg-bg-surface"
          >
            <div className="flex-1">
              <Input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask Nexora AI Assistant..."
                disabled={sending}
              />
            </div>
            <Button type="submit" loading={sending} leftIcon={<Send className="h-4 w-4" />}>
              Send
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
