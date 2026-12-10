import { test } from 'node:test';
import { strictEqual, rejects, deepStrictEqual } from 'node:assert';
import { CUSTOMER_PAGE_SIZE, readCustomerPage, readAbandonedSummary, readBuyerProfile, type CustomerPageArgs } from './marketingOnDemandRpc';

const args: CustomerPageArgs = { p_start: null, p_end: null, p_source: null, p_campaign: null, p_status: 'all', p_search: '', p_sort: 'ltv', p_page: 1, p_include_rows: true, p_timezone: 'America/Sao_Paulo' };
const customer = (i: number) => ({ phone: String(i), name: 'Cliente', email: '', source: 'direto', campaign: 'Não informada', acquiredAt: '2026-01-01T00:00:00Z', lastOrderAt: '2026-12-01T00:00:00Z', orders: 2, ltv: 100 });
const payload = (size: number) => ({ customers: Array.from({ length: size }, (_, i) => customer(i)), summary: { total: 2000, avgLtv: 100, repeatRate: 100, active: 2000, risk: 0, inactive: 0 }, sources: ['direto'], campaigns: ['Não informada'], unidentifiedOrders: 0 });
test('cliente recebe exatamente 50 por página sem limitar indicadores de 2000 clientes', async () => {
  strictEqual(CUSTOMER_PAGE_SIZE, 50);
  const data = await readCustomerPage(async sent => { deepStrictEqual(sent, args); return { data: payload(50), error: null }; }, args);
  strictEqual(data.customers.length, 50); strictEqual(data.summary.total, 2000); strictEqual(data.customers[0].avgTicket, 50);
});
test('resumo sem solicitar lista não permite trafegar clientes', async () => {
  const summaryArgs = { ...args, p_include_rows: false };
  strictEqual((await readCustomerPage(async () => ({ data: payload(0), error: null }), summaryArgs)).customers.length, 0);
  await rejects(readCustomerPage(async () => ({ data: payload(1), error: null }), summaryArgs));
});
test('rejeita mais de 50 clientes e não contorna falha de autorização', async () => {
  await rejects(readCustomerPage(async () => ({ data: payload(51), error: null }), args));
  await rejects(readCustomerPage(async () => ({ data: null, error: { message: 'not allowed' } }), args), /not allowed/);
});
test('resumo de abandono contém só total, quantidade e ticket', () => {
  deepStrictEqual(readAbandonedSummary({ data: { lostRevenue: 120, abandonedCount: 2, avgAbandonedTicket: 60 }, error: null }), { lostRevenue: 120, abandonedCount: 2, avgAbandonedTicket: 60 });
});
test('perfil preserva segmentos e desconhecidos sem lista de clientes', () => {
  const empty = { orders: 0, revenue: 0 };
  const journey = { ...empty, novos: empty, recorrentes: empty, naoIdentificados: { orders: 2, revenue: 100 } };
  const data = { customer: { novos: { orders: 1, revenue: 50 }, recorrentes: empty }, journey: { primeiraVisita: journey, retorno: journey }, unclassifiedOrders: 2, unlinkedOrders: 3 };
  deepStrictEqual(readBuyerProfile({ data, error: null }), data);
});