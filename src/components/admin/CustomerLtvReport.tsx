import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { endOfDay, format, startOfDay } from "date-fns";
import { Download, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fetchCustomerLtv } from "@/services/customerLtvService";
import { SignupsMetricCard } from "@/components/admin/SignupsMetricCard";
import { invalidateQueryCache } from "@/services/queryCache";
import { CUSTOMER_PAGE_SIZE, type CustomerPageArgs } from "@/services/marketingOnDemandRpc";
import { toast } from "sonner";
import { customerLtvCsv, customerStatusLabels, type CustomerLtvFilters } from "@/services/customerLtvAggregation";

const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const percent = (value: number) => `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const phoneLabel = (phone: string) => phone.length === 11 ? phone.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3")
  : phone.length === 10 ? phone.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3") : phone;
const PAGE_SIZE = CUSTOMER_PAGE_SIZE;

export function CustomerLtvReport({ from, to }: { from?: Date; to?: Date }) {
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("all");
  const [campaign, setCampaign] = useState("all");
  const [status, setStatus] = useState<CustomerLtvFilters["status"]>("all");
  const [sort, setSort] = useState<CustomerLtvFilters["sort"]>("ltv");
  const [allHistory, setAllHistory] = useState(false);
  const [page, setPage] = useState(0);
  const [showList, setShowList] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  useEffect(() => { const timer = setTimeout(() => setDebouncedSearch(search), 350); return () => clearTimeout(timer); }, [search]);
  // Changing any filter presents the first page without an intermediate stale page.
  const filterKey = JSON.stringify([debouncedSearch, source, campaign, status, sort, allHistory, from, to]);
  const [previousFilterKey, setPreviousFilterKey] = useState(filterKey);
  if (previousFilterKey !== filterKey) { setPreviousFilterKey(filterKey); setPage(0); }
  const args: CustomerPageArgs = {
    p_start: allHistory || !from ? null : startOfDay(from).toISOString(),
    p_end: allHistory || !to ? null : endOfDay(to).toISOString(),
    p_source: source === "all" ? null : source, p_campaign: campaign === "all" ? null : campaign,
    p_status: status ?? "all", p_search: debouncedSearch, p_sort: sort ?? "ltv", p_page: page,
    p_include_rows: showList, p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
  const { data, isPending, isFetching, isError, refetch } = useQuery({ queryKey: ["customer-ltv", args], queryFn: () => fetchCustomerLtv(args), staleTime: 5 * 60_000 });
  const summary = data?.summary ?? { total: 0, avgLtv: 0, repeatRate: 0, active: 0, risk: 0, inactive: 0 };
  const sources = data?.sources ?? [];
  const campaigns = data?.campaigns ?? [];
  const visible = data?.customers ?? [];
  const pageCount = Math.max(1, Math.ceil(summary.total / PAGE_SIZE));
  const currentPage = page;
  const refresh = () => { invalidateQueryCache("customer-ltv|"); void refetch(); };
  const exportCsv = async () => {
    setExporting(true);
    try {
      // Full export is explicit; ordinary navigation never downloads the full list.
      const rows = [];
      for (let exportPage = 0; ; exportPage++) {
        const result = await fetchCustomerLtv({ ...args, p_include_rows: true, p_page: exportPage });
        rows.push(...result.customers);
        if ((exportPage + 1) * PAGE_SIZE >= result.summary.total) break;
      }
      const url = URL.createObjectURL(new Blob([customerLtvCsv(rows)], { type: "text/csv;charset=utf-8;" }));
      const link = document.createElement("a"); link.href = url;
      link.download = `clientes-ltv-${format(new Date(), "yyyy-MM-dd")}.csv`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast.error("Não foi possível exportar os clientes."); }
    finally { setExporting(false); }
  };
  const health = (count: number) => `${count} · ${percent(summary.total ? count / summary.total * 100 : 0)}`;
  const metrics = [
    { label: "LTV médio", value: money(summary.avgLtv) },
    { label: "Clientes únicos", value: String(summary.total) },
    { label: "Taxa de recompra", value: percent(summary.repeatRate) },
    { label: "Ativos · até 30 dias", value: health(summary.active) },
    { label: "Em risco · 31–60 dias", value: health(summary.risk) },
    { label: "Inativos · mais de 60 dias", value: health(summary.inactive) },
  ];
  return <section className="min-w-0 space-y-6" aria-label="Clientes e LTV">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h2 className="text-xl font-semibold">Clientes & LTV</h2>
        <p className="mt-1 text-xs text-muted-foreground">Aquisição: primeira compra no histórico disponível. LTV acumulado até hoje, incluindo compras posteriores de outras campanhas. Pedidos cancelados excluídos.</p>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={refresh} disabled={isFetching} aria-label="Atualizar clientes" title="Atualizar clientes"><RefreshCw className="h-4 w-4" /></Button>
        <Button variant="outline" onClick={exportCsv} disabled={isPending || isError || !summary.total || exporting || isFetching}><Download className="mr-2 h-4 w-4" />{exporting ? "Exportando…" : "Exportar CSV"}</Button>
      </div>
    </div>
    <div className="flex items-center gap-2"><Checkbox id="ltv-all-history" checked={allHistory} onCheckedChange={value => setAllHistory(value === true)} />
      <label htmlFor="ltv-all-history" className="text-sm">Todo o histórico de aquisição</label>
    </div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
      <SignupsMetricCard from={from} to={to} />
      {metrics.map(metric => <Card key={metric.label} className="min-w-0 bg-card text-card-foreground"><CardContent className="p-4"><p className="min-h-8 text-xs text-muted-foreground">{metric.label}</p><p className="mt-2 break-words text-lg font-semibold tabular-nums">{isPending ? "…" : isError ? "—" : metric.value}</p></CardContent></Card>)}
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Buscar cliente por nome ou telefone" placeholder="Nome ou telefone" value={search} onChange={event => setSearch(event.target.value)} className="pl-9" /></div>
      <Select value={source} onValueChange={setSource}><SelectTrigger aria-label="Origem de aquisição"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todas as origens de aquisição</SelectItem>{sources.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select>
      <Select value={campaign} onValueChange={setCampaign}><SelectTrigger aria-label="Campanha de aquisição"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todas as campanhas de aquisição</SelectItem>{campaigns.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select>
      <Select value={status} onValueChange={value => setStatus(value as CustomerLtvFilters["status"])}><SelectTrigger aria-label="Status do cliente"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos os status</SelectItem><SelectItem value="active">Ativos</SelectItem><SelectItem value="risk">Em risco</SelectItem><SelectItem value="inactive">Inativos</SelectItem></SelectContent></Select>
      <Select value={sort} onValueChange={value => setSort(value as CustomerLtvFilters["sort"])}><SelectTrigger aria-label="Ordenar clientes"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ltv">Maior LTV</SelectItem><SelectItem value="orders">Mais pedidos</SelectItem><SelectItem value="recent">Compra mais recente</SelectItem><SelectItem value="oldest">Há mais tempo sem comprar</SelectItem></SelectContent></Select>
    </div>
    {isError ? <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">Não foi possível carregar os clientes.<Button variant="outline" onClick={refresh}>Tentar novamente</Button></div> :
      !showList ? <Button variant="outline" onClick={() => { setPage(0); setShowList(true); }} disabled={isPending || !summary.total}><Search className="mr-2 h-4 w-4" />Ver lista de clientes</Button> :
      <><div className="flex justify-end"><Button variant="ghost" onClick={() => setShowList(false)}>Ocultar lista</Button></div><div className="overflow-x-auto border-y border-border"><Table className="min-w-[1100px]"><TableHeader><TableRow>
        {["Cliente / Telefone", "Origem / Campanha de aquisição", "Primeira compra", "Pedidos", "LTV acumulado", "Ticket médio", "Última compra", "Status"].map(label => <TableHead key={label}>{label}</TableHead>)}
      </TableRow></TableHeader><TableBody>
        {isPending || !visible.length ? <TableRow><TableCell colSpan={8} className="h-32 text-center text-muted-foreground">{isPending ? "Carregando clientes…" : "Nenhum cliente encontrado para estes filtros."}</TableCell></TableRow> : visible.map(row => <TableRow key={row.phone}>
          <TableCell><span className="block max-w-56 truncate font-medium" title={row.name}>{row.name}</span><span className="text-xs text-muted-foreground">{phoneLabel(row.phone)}</span></TableCell>
          <TableCell><span className="block max-w-48 truncate" title={row.source}>{row.source}</span><span className="block max-w-48 truncate text-xs text-muted-foreground" title={row.campaign}>{row.campaign}</span></TableCell>
          <TableCell className="whitespace-nowrap">{format(new Date(row.acquiredAt), "dd/MM/yyyy")}</TableCell>
          <TableCell className="tabular-nums">{row.orders}</TableCell><TableCell className="whitespace-nowrap font-semibold tabular-nums">{money(row.ltv)}</TableCell><TableCell className="whitespace-nowrap tabular-nums">{money(row.avgTicket)}</TableCell>
          <TableCell className="whitespace-nowrap">{format(new Date(row.lastOrderAt), "dd/MM/yyyy")}<span className="block text-xs text-muted-foreground">há {row.daysSinceLastOrder} dias</span></TableCell>
          <TableCell><Badge variant="outline" className={row.status === "active" ? "border-food-green text-food-green" : row.status === "inactive" ? "border-destructive text-destructive" : "border-primary text-primary"}>{customerStatusLabels[row.status]}</Badge></TableCell>
        </TableRow>)}
      </TableBody></Table></div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">{summary.total} clientes · Página {currentPage + 1} de {pageCount}</span><div className="flex gap-2"><Button variant="outline" onClick={() => setPage(currentPage - 1)} disabled={isFetching || currentPage === 0}>Anterior</Button><Button variant="outline" onClick={() => setPage(currentPage + 1)} disabled={isFetching || currentPage + 1 >= pageCount}>Próxima</Button></div></div></>}
    {!!data?.unidentifiedOrders && <p className="text-xs text-muted-foreground">{data.unidentifiedOrders} pedidos sem telefone não entram no cálculo por cliente. Origem ou campanha ausente é exibida como “Não informada”.</p>}
  </section>;
}