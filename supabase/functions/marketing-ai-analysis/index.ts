import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { publicWebhookUrl, publicIpv4, deliverAnalysis } from './delivery.ts';
import { buildRequester } from './requester.ts';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
});
const schema = z.object({
  p_start: date, p_end: date, p_timezone: z.string().min(1).max(100),
  p_source: z.string().max(500).nullable(), p_campaign: z.string().max(500).nullable(),
  p_loc_field: z.enum(['cidade', 'bairro']).nullable(), p_loc_value: z.string().max(500).nullable(),
}).strict().refine(v => v.p_start <= v.p_end, { message: 'Período inválido.' })
  .refine(v => !v.p_loc_value || !!v.p_loc_field, { message: 'Localização inválida.' });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);
  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'Entre com uma conta administrativa.' }, 401);
  try {
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authorization } }, auth: { persistSession: false },
    });
    const { data: claims, error: authError } = await client.auth.getClaims(authorization.slice(7));
    if (authError || !claims?.claims?.sub) return json({ error: 'Sessão inválida. Entre novamente.' }, 401);
    const { data: allowed, error: roleError } = await client.rpc('is_admin_or_super', { _uid: claims.claims.sub });
    if (roleError || allowed !== true) return json({ error: 'Apenas administradores podem enviar análises.' }, 403);
    let body: unknown;
    try { body = await req.json(); } catch { return json({ error: 'Dados inválidos.' }, 400); }
    const parsed = schema.safeParse(body);
    if (!parsed.success) return json({ error: 'Período ou filtros inválidos.', fields: parsed.error.flatten().fieldErrors }, 400);
    // Resolve identity from the verified session, never from browser-supplied fields.
    const userId = claims.claims.sub;
    const [profileResult, rolesResult] = await Promise.all([
      client.from('users').select('name,phone,email').eq('id', userId).maybeSingle(),
      client.from('user_roles').select('role').eq('user_id', userId),
    ]);
    if (profileResult.error || rolesResult.error) return json({ error: 'Não foi possível consultar os dados do solicitante.' }, 500);
    const roles = (rolesResult.data || []).map(row => row.role);
    if (!roles.some(role => role === 'admin' || role === 'super-admin')) return json({ error: 'Apenas administradores podem enviar análises.' }, 403);
    const solicitante = buildRequester(userId, profileResult.data, roles,
      typeof claims.claims.email === 'string' ? claims.claims.email : null);
    const { data: rows, error: configError } = await client.from('configuracoes').select('chave,valor')
      .in('chave', ['webhook_analise_ia', 'comunicacao_instancia', 'comunicacao_apikey']);
    if (configError) return json({ error: 'Não foi possível consultar as configurações.' }, 500);
    const config = new Map((rows || []).map(r => [r.chave, r.valor]));
    const configured = config.get('webhook_analise_ia');
    if (!configured) return json({ error: 'Configure o Webhook de Análise com IA em Configurações.' }, 422);
    let url: URL;
    try {
      url = publicWebhookUrl(configured);
      const addresses = await Deno.resolveDns(url.hostname, 'A');
      if (!addresses.length || !addresses.every(publicIpv4)) throw new Error('private');
    } catch { return json({ error: 'Use um webhook HTTPS público válido nas Configurações.' }, 422); }
    // Use the caller's JWT, never a service-role bypass, for financial data.
    const { data: summary, error: summaryError } = await client.rpc('mkt_ai_summary', parsed.data);
    if (summaryError || !summary) {
      // Keep diagnostics server-side; never log the report, JWT or webhook credentials.
      console.error('[marketing-ai-analysis] Erro na RPC mkt_ai_summary:', summaryError ? {
        code: summaryError.code, message: summaryError.message, hint: summaryError.hint,
      } : { message: 'A RPC retornou um resumo vazio.' });
      return json({ error: 'Não foi possível consolidar os dados. Confira o período e a RPC.' }, 400);
    }
    const { data: company, error: companyError } = await client.from('empresa_info').select('id,nome').limit(1).maybeSingle();
    if (companyError) return json({ error: 'Não foi possível consultar a empresa.' }, 500);
    const requestId = crypto.randomUUID();
    const payload = {
      event: 'marketing_analysis_requested', request_id: requestId, generated_at: new Date().toISOString(),
      empresa_id: company?.id ?? null, empresa_nome: company?.nome ?? null,
      instancia: config.get('comunicacao_instancia') ?? null, apikey: config.get('comunicacao_apikey') ?? null,
      solicitante,
      report: summary,
    };
    try { await deliverAnalysis(url, payload); }
    catch { return json({ error: 'Não foi possível confirmar o recebimento no n8n. Confira o fluxo antes de reenviar.' }, 502); }
    return json({ sent: true, request_id: requestId });
  } catch { return json({ error: 'Não foi possível enviar a análise.' }, 500); }
});
