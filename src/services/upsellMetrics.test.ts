/// <reference types="node" />
import { describe, it } from 'node:test';
import { strictEqual } from 'node:assert';
import { deriveUpsellMetrics, upsellRatio, type UpsellSummary } from './upsellMetrics';
const data: UpsellSummary = { revenue: 24.8, upsellOrders: 2, totalRevenue: 248, totalOrders: 10, views: 10, clicks: 15, adds: 6, products: [], positions: [] };
describe('Indicadores de upsell por evento', () => {
  it('mostra receita de sugestões como percentual do faturamento', () => strictEqual(deriveUpsellMetrics(data).revenueShare, 10));
  it('conta pedidos com pelo menos uma sugestão mantida', () => strictEqual(deriveUpsellMetrics(data).orderShare, 20));
  it('calcula +12,40 por pedido com upsell', () => strictEqual(deriveUpsellMetrics(data).ticketImpact, 12.4));
  it('permite CTR acima de 100% sem deduplicar sessões', () => strictEqual(deriveUpsellMetrics(data).ctr, 150));
  it('calcula adições efetivas por clique', () => strictEqual(deriveUpsellMetrics(data).addRate, 40));
  it('conversão usa pedidos mantidos, não adições removidas', () => strictEqual(deriveUpsellMetrics(data).finalRate, 20));
  it('posição usa adições por clique sem atribuir vendas', () => strictEqual(upsellRatio(3, 2), 150));
  it('não inventa taxas quando o denominador é zero', () => strictEqual(upsellRatio(2, 0), null));
});
