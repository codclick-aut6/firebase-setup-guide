import { useQuery } from '@tanstack/react-query';
import { startOfDay, endOfDay } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/components/ui/table';
import { deriveUpsellMetrics, upsellRatio, type UpsellSummary } from '@/services/upsellMetrics';

interface Props { from?: Date; to?: Date; source?: string | null; campaign?: string | null; locField?: string | null; locValue?: string | null; revenueOnly?: boolean }
const money = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const percent = (n: number | null) => n === null ? '—' : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
export function UpsellReport({ from, to, source, campaign, locField, locValue, revenueOnly = false }: Props) {
  const start = from ? startOfDay(from).toISOString() : null;
  const end = from ? endOfDay(to ?? from).toISOString() : null;
  const query = useQuery({ queryKey: ['marketing-upsell', start, end, source, campaign, locField, locValue], enabled: !!start && !!end,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('mkt_upsell_summary', { p_start: start!, p_end: end!, p_source: source ?? null, p_campaign: campaign ?? null, p_loc_field: locValue ? locField : null, p_loc_value: locValue || null });
      if (error) throw error;
      return data as unknown as UpsellSummary;
    }, staleTime: 60000,
  });
  if (query.isError) return <p role="alert" className="text-sm text-destructive">Não foi possível carregar o Upsell. <button className="underline" onClick={() => query.refetch()}>Tentar novamente</button></p>;
  const data = query.data;
  const metrics = data ? deriveUpsellMetrics(data) : null;
  const cards = [
    { label: 'Receita de Upsell', value: data ? money(data.revenue) : '…', subtitle: metrics ? `${percent(metrics.revenueShare)} do faturamento concluído` : 'Carregando…' },
    { label: 'Pedidos com Upsell', value: data ? String(data.upsellOrders) : '…', subtitle: metrics ? `${percent(metrics.orderShare)} dos pedidos concluídos` : '' },
    { label: 'Impacto no Ticket Médio', value: metrics ? metrics.ticketImpact === null ? '—' : `+${money(metrics.ticketImpact)}` : '…', subtitle: 'Valor adicionado por pedido com upsell' },
    { label: 'Taxa de Cliques (CTR)', value: metrics ? percent(metrics.ctr) : '…', subtitle: data ? `${data.clicks} cliques / ${data.views} visualizações` : '' },
    { label: 'Taxa de Adição no Carrinho', value: metrics ? percent(metrics.addRate) : '…', subtitle: data ? `${data.adds} adições / ${data.clicks} cliques` : '' },
    { label: 'Taxa de Conversão Final do Upsell', value: metrics ? percent(metrics.finalRate) : '…', subtitle: data ? `${data.upsellOrders} pedidos / ${data.views} visualizações` : '' },
  ];
  const renderCard = (card: typeof cards[number]) => <Card key={card.label} className="border-0 bg-card text-card-foreground"><CardContent className="p-5"><p className="min-h-10 text-[11px] font-medium text-muted-foreground">{card.label}</p><span className="block text-lg font-bold break-words">{card.value}</span><p className="mt-1 text-xs text-muted-foreground">{card.subtitle}</p></CardContent></Card>;
  if (revenueOnly) return renderCard(cards[0]);
  return <section aria-label="Relatório de Upsell" className="space-y-6">
    <div><h2 className="text-lg font-semibold">Upsell · Sugestões do carrinho</h2><p className="mt-2 text-xs text-muted-foreground">Receita e pedidos: somente entregues ou concluídos, sem brindes ou sugestões removidas. Taxas por evento, sem limite de 100%. Não representa aumento causal do ticket.</p><p className="mt-1 text-xs text-muted-foreground">Bairro: eventos apenas com vínculo exato de sessão a um pedido; eventos sem vínculo são excluídos. Sem denominador, a taxa aparece como —.</p></div>
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">{cards.map(renderCard)}</div>
    <div><h3 className="mb-3 font-semibold">Top Produtos de Upsell</h3><Table><TableHeader><TableRow>{['Produto', 'Visualizações', 'Cliques', 'Adições', 'Unidades vendidas', 'Receita'].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{data?.products.map(p => <TableRow key={p.id}><TableCell>{p.name}</TableCell><TableCell>{p.views}</TableCell><TableCell>{p.clicks}</TableCell><TableCell>{p.adds}</TableCell><TableCell>{p.units}</TableCell><TableCell className="whitespace-nowrap">{money(p.revenue)}</TableCell></TableRow>)}{!data?.products.length && <TableRow><TableCell colSpan={6}>{query.isPending ? 'Carregando…' : 'Sem produtos de upsell no período.'}</TableCell></TableRow>}</TableBody></Table><p className="mt-2 text-xs text-muted-foreground">Visualizações por produto: vezes em que o ID apareceu na lista de sugestões exibidas. Ranking por receita.</p></div>
    <div><h3 className="mb-3 font-semibold">Desempenho por Posição</h3><Table><TableHeader><TableRow><TableHead>Posição</TableHead><TableHead>Cliques</TableHead><TableHead>Adições</TableHead><TableHead>Taxa de adição</TableHead></TableRow></TableHeader><TableBody>{data?.positions.map(p => <TableRow key={p.position}><TableCell>{p.position}º card</TableCell><TableCell>{p.clicks}</TableCell><TableCell>{p.adds}</TableCell><TableCell>{percent(upsellRatio(p.adds, p.clicks))}</TableCell></TableRow>)}{!data?.positions.length && <TableRow><TableCell colSpan={4}>{query.isPending ? 'Carregando…' : 'Sem eventos com posição no período.'}</TableCell></TableRow>}</TableBody></Table><p className="mt-2 text-xs text-muted-foreground">Sem atribuição de vendas por posição. Eventos antigos sem posição não entram nesta tabela.</p></div>
  </section>;
}
