import { readCustomerLtv } from './marketingAggregateRpc';
import type { BuyerProfile, BuyerSegment, JourneySegment } from './buyerClassification';
import type { AbandonedCartSummary } from './abandonedCartAggregation';

export const CUSTOMER_PAGE_SIZE = 50;
export type CustomerPageArgs = {
  p_start: string | null; p_end: string | null; p_source: string | null; p_campaign: string | null;
  p_status: string; p_search: string; p_sort: string; p_page: number; p_include_rows: boolean; p_timezone: string;
};
type Result = { data: unknown; error: { message: string } | null };
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const numeric = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const count = (v: unknown) => numeric(v) && Number.isInteger(v) && v >= 0;

export async function readCustomerPage(call: (args: CustomerPageArgs) => PromiseLike<Result>, args: CustomerPageArgs) {
  const result = await call(args);
  if (result.error) throw new Error(result.error.message);
  const data = result.data;
  if (!record(data) || !record(data.summary) || !Array.isArray(data.customers)
    || data.customers.length > (args.p_include_rows ? CUSTOMER_PAGE_SIZE : 0)
    || !['total', 'active', 'risk', 'inactive'].every(k => count((data.summary as Record<string, unknown>)[k]))
    || !numeric(data.summary.avgLtv) || !numeric(data.summary.repeatRate)
    || !Array.isArray(data.sources) || !data.sources.every(v => typeof v === 'string')
    || !Array.isArray(data.campaigns) || !data.campaigns.every(v => typeof v === 'string')) throw new Error('Resposta inválida dos clientes.');
  const parsed = await readCustomerLtv(async () => result);
  return { ...parsed, summary: data.summary as { total: number; avgLtv: number; repeatRate: number; active: number; risk: number; inactive: number },
    sources: data.sources as string[], campaigns: data.campaigns as string[] };
}

export function readAbandonedSummary(result: Result): AbandonedCartSummary {
  if (result.error) throw new Error(result.error.message);
  const data = result.data;
  if (!record(data) || !numeric(data.lostRevenue) || data.lostRevenue < 0 || !count(data.abandonedCount)
    || !numeric(data.avgAbandonedTicket) || data.avgAbandonedTicket < 0) throw new Error('Resposta inválida dos carrinhos abandonados.');
  return { lostRevenue: data.lostRevenue, abandonedCount: Number(data.abandonedCount), avgAbandonedTicket: data.avgAbandonedTicket };
}

export function readBuyerProfile(result: Result): BuyerProfile {
  if (result.error) throw new Error(result.error.message);
  const segment = (v: unknown): BuyerSegment => {
    if (!record(v) || !count(v.orders) || !numeric(v.revenue)) throw new Error('Resposta inválida do perfil do comprador.');
    return { orders: Number(v.orders), revenue: v.revenue };
  };
  const journey = (v: unknown): JourneySegment => {
    if (!record(v)) throw new Error('Jornada inválida.');
    return { ...segment(v), novos: segment(v.novos), recorrentes: segment(v.recorrentes), naoIdentificados: segment(v.naoIdentificados) };
  };
  const data = result.data;
  if (!record(data) || !record(data.customer) || !record(data.journey) || !count(data.unclassifiedOrders) || !count(data.unlinkedOrders)) throw new Error('Perfil inválido.');
  return { customer: { novos: segment(data.customer.novos), recorrentes: segment(data.customer.recorrentes) },
    journey: { primeiraVisita: journey(data.journey.primeiraVisita), retorno: journey(data.journey.retorno) },
    unclassifiedOrders: Number(data.unclassifiedOrders), unlinkedOrders: Number(data.unlinkedOrders) };
}