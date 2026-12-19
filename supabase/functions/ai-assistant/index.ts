// =============================================================================
// Nexora Admin - Edge Function: ai-assistant
// Provider-independent server-side AI proxy.
// Secrets stay strictly on the server (AI_API_KEY / AI_PROVIDER / AI_MODEL).
// Never fabricates AI responses if no API key is configured.
// =============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ChatRequestBody {
  workspaceId: string;
  conversationId: string;
  message: string;
  history?: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = (await req.json()) as ChatRequestBody;
    if (!body.workspaceId || !body.message?.trim()) {
      return new Response(JSON.stringify({ error: 'workspaceId and message are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Verify workspace membership using RLS-scoped client
    const { data: membership, error: memberError } = await supabase
      .from('workspace_members')
      .select('role, status')
      .eq('workspace_id', body.workspaceId)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .maybeSingle();

    if (memberError || !membership) {
      return new Response(JSON.stringify({ error: 'Forbidden: not an active workspace member' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const apiKey = Deno.env.get('AI_API_KEY') ?? Deno.env.get('OPENAI_API_KEY');
    const apiBaseUrl = Deno.env.get('AI_API_BASE_URL') ?? 'https://api.openai.com/v1';
    const model = Deno.env.get('AI_MODEL') ?? 'gpt-4o-mini';

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          configured: false,
          error:
            'No AI provider API key is configured on the server. Set AI_API_KEY in Supabase Edge Function secrets to enable live AI responses.',
        }),
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    const systemPrompt =
      'You are Nexora Admin AI Assistant, a concise operational assistant helping workspace teams analyze orders, customers, projects, and tasks.';

    const messages = [
      { role: 'system', content: systemPrompt },
      ...(body.history ?? []).slice(-12),
      { role: 'user', content: body.message.trim() },
    ];

    const completionResp = await fetch(`${apiBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.3,
      }),
    });

    if (!completionResp.ok) {
      const errorText = await completionResp.text();
      return new Response(
        JSON.stringify({ error: `AI provider request failed (${completionResp.status})`, details: errorText }),
        {
          status: 502,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    const completionData = await completionResp.json();
    const reply = completionData?.choices?.[0]?.message?.content ?? '';

    return new Response(
      JSON.stringify({
        configured: true,
        reply,
        model,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
