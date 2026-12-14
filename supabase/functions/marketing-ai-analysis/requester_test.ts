import { deepStrictEqual, strictEqual, throws } from 'node:assert';
import { buildRequester } from './requester.ts';
import { deliverAnalysis } from './delivery.ts';

Deno.test('solicitante inclui os dados do perfil e o ID autenticado', () => {
  deepStrictEqual(buildRequester('verified-id', { name: ' Ana ', phone: '5511999999999', email: 'ana@example.com' }, ['admin']), {
    user_id: 'verified-id', nome: 'Ana', whatsapp: '5511999999999', email: 'ana@example.com', role: 'admin',
  });
});
Deno.test('super-admin tem prioridade sobre os demais papéis', () => {
  strictEqual(buildRequester('id', null, ['user', 'admin', 'super-admin']).role, 'super-admin');
});
Deno.test('sem email no perfil usa o email da sessão e campos ausentes são nulos', () => {
  deepStrictEqual(buildRequester('id', null, ['admin'], 'admin@example.com'), {
    user_id: 'id', nome: null, whatsapp: null, email: 'admin@example.com', role: 'admin',
  });
});
Deno.test('email interno do WhatsApp não é enviado como contato real', () => {
  strictEqual(buildRequester('id', { name: null, phone: null, email: '5511999999999@cliente.app' }, ['admin'], '5511999999999@cliente.app').email, null);
});
Deno.test('papel não administrativo impede criar solicitante', () => {
  throws(() => buildRequester('id', null, ['user']));
});
Deno.test('n8n recebe solicitante agrupado preservando report, sem enviar o JWT', async () => {
  const solicitante = buildRequester('id', { name: 'Ana', phone: '5511999999999', email: null }, ['admin']);
  const report = { current: { orders: 2 } };
  await deliverAnalysis(new URL('https://n8n.example.com'), { solicitante, report }, (async (_url, init) => {
    deepStrictEqual(JSON.parse(init!.body as string), { solicitante, report });
    strictEqual(new Headers(init?.headers).has('Authorization'), false);
    return new Response('ok');
  }) as typeof fetch);
});