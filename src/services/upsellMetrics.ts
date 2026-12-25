export interface UpsellProduct { id: string; name: string; views: number; clicks: number; adds: number; units: number; revenue: number }
export interface UpsellPosition { position: number; clicks: number; adds: number }
export interface UpsellSummary {
  revenue: number; upsellOrders: number; totalRevenue: number; totalOrders: number;
  views: number; clicks: number; adds: number; products: UpsellProduct[]; positions: UpsellPosition[];
}
export const upsellRatio = (numerator: number, denominator: number): number | null => denominator > 0 ? numerator / denominator * 100 : null;
export function deriveUpsellMetrics(data: UpsellSummary) {
  return { revenueShare: upsellRatio(data.revenue, data.totalRevenue), orderShare: upsellRatio(data.upsellOrders, data.totalOrders),
    ticketImpact: data.upsellOrders > 0 ? data.revenue / data.upsellOrders : null,
    ctr: upsellRatio(data.clicks, data.views), addRate: upsellRatio(data.adds, data.clicks), finalRate: upsellRatio(data.upsellOrders, data.views) };
}
