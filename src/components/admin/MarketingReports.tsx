import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { FileDown, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchSalesSummary } from "@/services/salesAnalyticsService";
import { aggregateBy, aggregateItems, isValidReportOrder, locationLabel, paymentLabel, type ReportOrder } from "@/utils/salesReport";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v: number) => `${v.toFixed(1).replace(".", ",")}%`;

const fetchOrders = async (from: Date, to: Date): Promise<ReportOrder[]> => {
  const startIso = new Date(`${format(from, "yyyy-MM-dd")}T00:00:00`).toISOString();
  const endIso = new Date(`${format(to, "yyyy-MM-dd")}T23:59:59.999`).toISOString();
  const all: ReportOrder[] = [];
  for (let page = 0; ; page++) {
    const { data, error } = await supabase
      .from("pedidos_sabor_delivery")
      .select("itens, valor_total, frete, metodo_pagamento, bairro, cidade, status_atual")
      .gte("data_criacao", startIso)
      .lte("data_criacao", endIso)
      .order("data_criacao")
      .range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    all.push(...((data ?? []) as ReportOrder[]));
    if (!data || data.length < 1000) break;
  }
  return all;
};

type Scope = "all" | "10" | "20";

export default function MarketingReports({ from, to, periodLabel }: { from: Date; to: Date; periodLabel: string }) {
  const [sel, setSel] = useState({ summary: true, items: true, payments: true, locations: true });
  const [scope, setScope] = useState<Scope>("all");
  const [busy, setBusy] = useState(false);
  const s = format(from, "yyyy-MM-dd");
  const e = format(to, "yyyy-MM-dd");

  const orders = useQuery({ queryKey: ["mkt-report-orders", s, e], queryFn: () => fetchOrders(from, to) });
  const summary = useQuery({ queryKey: ["mkt-report-summary", s, e], queryFn: () => fetchSalesSummary(s, e) });
  const company = useQuery({
    queryKey: ["empresa-info-name"],
    queryFn: async () => (await supabase.from("empresa_info").select("nome").limit(1).maybeSingle()).data?.nome ?? "",
  });

  const list = orders.data ?? [];
  const allItems = aggregateItems(list);
  const items = scope === "all" ? allItems : allItems.slice(0, Number(scope));
  const payments = aggregateBy(list, (o) => paymentLabel(o.metodo_pagamento));
  const locations = aggregateBy(list, locationLabel);
  const validCount = list.filter(isValidReportOrder).length;
  const loading = orders.isLoading || summary.isLoading;
  const none = !Object.values(sel).some(Boolean);

  const generate = () => {
    setBusy(true);
    try {
      const doc = new jsPDF();
      const red: [number, number, number] = [209, 0, 31];
      doc.setFontSize(16);
      doc.text(company.data || "Relatório de vendas", 14, 18);
      doc.setFontSize(10);
      doc.text(`Período: ${format(from, "dd/MM/yyyy")} a ${format(to, "dd/MM/yyyy")} (${periodLabel})`, 14, 25);
      doc.text(`Gerado em ${format(new Date(), "dd/MM/yyyy HH:mm")}`, 14, 30);
      let y = 38;
      const section = (title: string, head: string[], body: (string | number)[][], foot?: (string | number)[]) => {
        if (y > 260) { doc.addPage(); y = 18; }
        doc.setFontSize(12);
        doc.text(title, 14, y);
        autoTable(doc, {
          startY: y + 3, head: [head], body, foot: foot ? [foot] : undefined,
          headStyles: { fillColor: red }, footStyles: { fillColor: [5, 2, 0] }, styles: { fontSize: 8 },
          showFoot: "lastPage",
        });
        y = (doc as any).lastAutoTable.finalY + 10;
      };
      if (sel.summary && summary.data) {
        const d = summary.data;
        const margin = d.totalRevenue - d.totalCost;
        section("Resumo geral de vendas", ["Indicador", "Valor"], [
          ["Pedidos válidos", d.orderCount],
          ["Faturamento bruto", brl(d.totalRevenue)],
          ["Ticket médio", brl(d.orderCount ? d.totalRevenue / d.orderCount : 0)],
          ["Frete total", brl(d.totalFreight)],
          ["Descontos (incl. brindes)", brl(d.totalDiscount)],
          ["Itens por pedido", d.itemsPerOrder.toFixed(1).replace(".", ",")],
          ["CMV produtos", brl(d.totalProductCost)],
          ["Custo de brindes", brl(d.totalGiftCost)],
          ["Margem bruta", `${brl(margin)} (${pct(d.totalRevenue ? (margin / d.totalRevenue) * 100 : 0)})`],
        ]);
      }
      if (sel.items) {
        section(scope === "all" ? "Itens vendidos (todos)" : `Itens vendidos (Top ${scope})`,
          ["Categoria", "Item", "Qtd.", "Valor total", "% fat."],
          items.map((r) => [r.category, r.name, r.quantity, brl(r.revenue), pct(r.share)]),
          ["", "Total", items.reduce((a, r) => a + r.quantity, 0), brl(items.reduce((a, r) => a + r.revenue, 0)), ""]);
      }
      if (sel.payments) {
        section("Vendas por forma de pagamento", ["Forma", "Pedidos", "Valor total", "% fat."],
          payments.map((r) => [r.label, r.orders, brl(r.revenue), pct(r.share)]),
          ["Total", validCount, brl(payments.reduce((a, r) => a + r.revenue, 0)), "100%"]);
      }
      if (sel.locations) {
        section("Vendas por bairro e cidade", ["Bairro · Cidade", "Pedidos", "Valor total", "Frete", "% fat."],
          locations.map((r) => [r.label, r.orders, brl(r.revenue), brl(r.freight), pct(r.share)]),
          ["Total", validCount, brl(locations.reduce((a, r) => a + r.revenue, 0)), brl(locations.reduce((a, r) => a + r.freight, 0)), "100%"]);
      }
      doc.save(`relatorio-${s}-a-${e}.pdf`);
    } catch (err) {
      console.error(err);
      toast.error("Não foi possível gerar o PDF.");
    } finally {
      setBusy(false);
    }
  };

  const opt = (key: keyof typeof sel, label: string, desc: string) => (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4">
      <Checkbox checked={sel[key]} onCheckedChange={(v) => setSel((p) => ({ ...p, [key]: !!v }))} aria-label={label} />
      <div className="flex-1">
        <div className="font-medium">{label}</div>
        <p className="text-xs text-muted-foreground">{desc}</p>
        {key === "items" && sel.items && (
          <div className="mt-3 max-w-xs" onClick={(ev) => ev.preventDefault()}>
            <Select value={scope} onValueChange={(v) => setScope(v as Scope)}>
              <SelectTrigger aria-label="Escopo dos itens"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os itens vendidos</SelectItem>
                <SelectItem value="10">Top 10 mais vendidos</SelectItem>
                <SelectItem value="20">Top 20 mais vendidos</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
    </label>
  );

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Relatórios</h2>
        <p className="text-xs text-muted-foreground">
          Marque os relatórios e exporte em PDF. Usa o período selecionado acima ({format(from, "dd/MM/yyyy")} a {format(to, "dd/MM/yyyy")}).
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {opt("summary", "Resumo geral de vendas", "Faturamento, pedidos, ticket médio, frete, descontos, CMV e margem.")}
        {opt("items", "Itens vendidos", "Cada item com quantidade, valor total e participação no faturamento.")}
        {opt("payments", "Vendas por forma de pagamento", "Pedidos e valores por Pix, cartão, dinheiro etc.")}
        {opt("locations", "Vendas por bairro e cidade", "Pedidos, faturamento e frete por localidade.")}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={generate} disabled={loading || busy || none || orders.isError}>
          {loading || busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
          Gerar PDF
        </Button>
        <span className="text-xs text-muted-foreground">
          {orders.isError ? "Erro ao carregar pedidos." : loading ? "Carregando dados…" : `${validCount} pedidos · ${allItems.length} itens diferentes no período`}
        </span>
      </div>
    </section>
  );
}
