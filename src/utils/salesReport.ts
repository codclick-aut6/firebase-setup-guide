import { isGiftItem } from "@/services/salesAnalyticsService";
import { getOrderItemDisplayName } from "@/utils/orderItemDisplay";

export interface ReportOrder {
  itens: unknown;
  valor_total: number | null;
  frete: number | null;
  metodo_pagamento: string | null;
  bairro: string | null;
  cidade: string | null;
  status_atual?: string | null;
}

export interface ItemRow { name: string; category: string; quantity: number; revenue: number; share: number }
export interface GroupRow { label: string; orders: number; revenue: number; freight: number; share: number }

export const isValidReportOrder = (o: ReportOrder) =>
  o.status_atual !== "cancelled" && Number(o.valor_total ?? 0) > 0;

export const aggregateItems = (orders: ReportOrder[]): ItemRow[] => {
  const map = new Map<string, { name: string; category: string; quantity: number; revenue: number }>();
  orders.filter(isValidReportOrder).forEach((o) => {
    if (!Array.isArray(o.itens)) return;
    (o.itens as any[]).forEach((item) => {
      if (isGiftItem(item)) return;
      const name = getOrderItemDisplayName(item) || item.nome || "Sem nome";
      const category = item.category || item.categoria || "Outros";
      const qty = Number(item.quantity ?? item.quantidade ?? 1) || 1;
      const revenue = item.subtotal != null ? Number(item.subtotal) : Number(item.price ?? item.preco ?? 0) * qty;
      const key = `${category}|${name}`;
      const cur = map.get(key) ?? { name, category, quantity: 0, revenue: 0 };
      cur.quantity += qty;
      cur.revenue += revenue;
      map.set(key, cur);
    });
  });
  const rows = [...map.values()];
  const total = rows.reduce((s, r) => s + r.revenue, 0);
  return rows
    .map((r) => ({ ...r, share: total > 0 ? (r.revenue / total) * 100 : 0 }))
    .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity);
};

const PAYMENT_LABELS: Record<string, string> = {
  pix: "Pix", cash: "Dinheiro", dinheiro: "Dinheiro", card: "Cartão", credit: "Cartão de Crédito",
  credito: "Cartão de Crédito", debit: "Cartão de Débito", debito: "Cartão de Débito", stripe: "Cartão (online)", payroll_discount: "Desconto em folha",
};
export const paymentLabel = (m: string | null) => (m ? PAYMENT_LABELS[m.toLowerCase()] ?? m : "Não informado");

export const aggregateBy = (orders: ReportOrder[], keyOf: (o: ReportOrder) => string): GroupRow[] => {
  const map = new Map<string, GroupRow>();
  const valid = orders.filter(isValidReportOrder);
  valid.forEach((o) => {
    const label = keyOf(o);
    const cur = map.get(label) ?? { label, orders: 0, revenue: 0, freight: 0, share: 0 };
    cur.orders += 1;
    cur.revenue += Number(o.valor_total ?? 0);
    cur.freight += Number(o.frete ?? 0);
    map.set(label, cur);
  });
  const total = valid.reduce((s, o) => s + Number(o.valor_total ?? 0), 0);
  return [...map.values()]
    .map((r) => ({ ...r, share: total > 0 ? (r.revenue / total) * 100 : 0 }))
    .sort((a, b) => b.revenue - a.revenue);
};

export const locationLabel = (o: ReportOrder) => {
  const b = o.bairro?.trim();
  const c = o.cidade?.trim();
  if (!b && !c) return "Não informado / Salão";
  return [b, c].filter(Boolean).join(" · ");
};
