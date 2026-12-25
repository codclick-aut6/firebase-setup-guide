import { strictEqual, throws, rejects } from 'node:assert';
import { publicWebhookUrl, publicIpv4, deliverAnalysis } from './delivery.ts';
Deno.test('webhook exige HTTPS público sem credenciais ou IPs locais', () => {
  strictEqual(publicWebhookUrl('https://n8n.example.com/webhook/marketing').protocol, 'https:');
  for (const url of ['http://n8n.example.com', 'https://localhost/a', 'https://127.0.0.1', 'https://user:pass@n8n.example.com', 'https://a.internal', 'https://a.example.com:444', 'https://[::1]']) throws(() => publicWebhookUrl(url));
});
Deno.test('endereços privados de DNS não podem receber dados', () => {
  strictEqual(publicIpv4('8.8.8.8'), true);
  for (const ip of ['10.1.1.1', '127.0.0.1', '172.16.1.1', '192.168.1.1', '169.254.1.1', '100.64.0.1', '0.0.0.0', '::1']) strictEqual(publicIpv4(ip), false);
});
Deno.test('envio POST único preserva relatório e comunicação sem retornar dados privados', async () => {
  let calls = 0;
  const payload = { report: { current: { metrics: { orderCount: 71 } } }, instancia: 'test', apikey: 'synthetic-test' };
  await deliverAnalysis(new URL('https://n8n.example.com'), payload, (async (_url, init) => {
    calls++; strictEqual(init?.method, 'POST'); strictEqual(init?.redirect, 'error');
    strictEqual(init?.body, JSON.stringify(payload)); return new Response('accepted', { status: 202 });
  }) as typeof fetch);
  strictEqual(calls, 1);
});
Deno.test('falha no n8n não é sucesso e não causa reenvio automático', async () => {
  let calls = 0;
  await rejects(deliverAnalysis(new URL('https://n8n.example.com'), {}, (async () => {
    calls++; return new Response('rejected', { status: 500 });
  }) as typeof fetch)); strictEqual(calls, 1);
});
