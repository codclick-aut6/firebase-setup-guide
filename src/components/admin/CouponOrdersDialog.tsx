import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  fetchCouponOrderDetails,
  MARKETING_DETAILS_PAGE_SIZE,
  type CouponOrderDetailsFilters,
} from "@/services/marketingDetailsService";

const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dateLabel = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : format(date, "dd/MM/yyyy HH:mm");
};

interface CouponOrdersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: CouponOrderDetailsFilters | null;
}

export function CouponOrdersDialog({ open, onOpenChange, filters }: CouponOrdersDialogProps) {
  const [page, setPage] = useState(0);
  const filterKey = JSON.stringify(filters);
  useEffect(() => { setPage(0); }, [filterKey, open]);

  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ["marketing-coupon-order-details", filterKey, page],
    queryFn: () => {
      if (!filters) throw new Error("Selecione um período.");
      return fetchCouponOrderDetails(filters, page);
    },
    enabled: open && !!filters,
    staleTime: 60_000,
  });

  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / MARKETING_DETAILS_PAGE_SIZE));
  const period = filters
    ? `${format(new Date(`${filters.startDate}T12:00:00`), "dd/MM/yyyy")} a ${format(new Date(`${filters.endDate}T12:00:00`), "dd/MM/yyyy")}`
    : "";

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-6xl flex-col overflow-hidden">
      <DialogHeader className="shrink-0">
        <DialogTitle className="pr-6">Pedidos com cupons</DialogTitle>
        <DialogDescription>{period} · Desconto registrado em cada pedido, sem incluir custo de brindes.</DialogDescription>
      </DialogHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {isError ? <div role="alert" className="flex flex-wrap items-center gap-3 py-8 text-sm text-destructive">
          <p>Não foi possível carregar os pedidos com cupom.</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>Tentar novamente</Button>
        </div> : <Table>
          <TableHeader><TableRow>
            <TableHead>Nome</TableHead>
            <TableHead>WhatsApp</TableHead>
            <TableHead>Pedido</TableHead>
            <TableHead>Data/hora</TableHead>
            <TableHead>Cupom</TableHead>
            <TableHead className="text-right">Desconto</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {isPending ? <TableRow><TableCell colSpan={6} className="h-36 text-center text-muted-foreground">Carregando pedidos…</TableCell></TableRow>
              : !data?.rows.length ? <TableRow><TableCell colSpan={6} className="h-36 text-center text-muted-foreground">Nenhum pedido com cupom encontrado neste período e filtros.</TableCell></TableRow>
                : data.rows.map(row => <TableRow key={row.id}>
                  <TableCell className="min-w-40 font-medium">{row.customer}</TableCell>
                  <TableCell className="min-w-36 whitespace-nowrap">{row.whatsapp}</TableCell>
                  <TableCell className="whitespace-nowrap">#{row.code}</TableCell>
                  <TableCell className="min-w-40 whitespace-nowrap">{dateLabel(row.createdAt)}</TableCell>
                  <TableCell className="min-w-28 font-medium uppercase">{row.coupon}</TableCell>
                  <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">{money(row.discount)}</TableCell>
                </TableRow>)}
          </TableBody>
        </Table>}
      </div>
      {!isError && <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-sm">
        <span className="text-muted-foreground">{total.toLocaleString("pt-BR")} pedidos · Página {page + 1} de {pageCount}</span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage(value => value - 1)} disabled={isFetching || page === 0}>Anterior</Button>
          <Button variant="outline" size="sm" onClick={() => setPage(value => value + 1)} disabled={isFetching || page + 1 >= pageCount}>Próxima</Button>
        </div>
      </div>}
    </DialogContent>
  </Dialog>;
}
