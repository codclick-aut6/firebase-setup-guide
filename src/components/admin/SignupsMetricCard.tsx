import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Info } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { readSignupsCount, signupPeriod } from "@/services/signupsCount";
import { fetchSignupDetails, MARKETING_DETAILS_PAGE_SIZE } from "@/services/marketingDetailsService";

const dateLabel = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : format(date, "dd/MM/yyyy HH:mm");
};

export function SignupsMetricCard({ from, to }: { from?: Date; to?: Date }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const period = signupPeriod(from, to);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["marketing-signups", period],
    queryFn: () => {
      if (!period) throw new Error("Selecione um período.");
      return readSignupsCount(() => supabase.rpc("mkt_signups_count", period));
    },
    enabled: !!period,
    staleTime: 5 * 60_000,
  });
  const details = useQuery({
    queryKey: ["marketing-signup-details", period, page],
    queryFn: () => {
      if (!period) throw new Error("Selecione um período.");
      return fetchSignupDetails(period, page);
    },
    enabled: open && !!period,
    staleTime: 60_000,
  });
  useEffect(() => { setPage(0); }, [period?.p_start, period?.p_end, open]);

  const total = details.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / MARKETING_DETAILS_PAGE_SIZE));
  const periodLabel = from ? `${format(from, "dd/MM/yyyy")} a ${format(to ?? from, "dd/MM/yyyy")}` : "";

  return <>
    <Card
      className="relative min-w-0 cursor-pointer border-0 bg-card text-card-foreground transition-all hover:ring-2 hover:ring-primary/50"
      aria-label="Novos Cadastros"
      aria-haspopup="dialog"
      role="button"
      tabIndex={0}
      onClick={() => { if (period) setOpen(true); }}
      onKeyDown={event => {
        if (event.currentTarget === event.target && (event.key === "Enter" || event.key === " ") && period) {
          event.preventDefault();
          setOpen(true);
        }
      }}
    >
      <Info className="pointer-events-none absolute bottom-1.5 right-1.5 h-3 w-3 text-muted-foreground/60" aria-hidden="true" />
      <CardContent className="flex h-full flex-col justify-between p-5">
        <p className="text-sm font-medium text-muted-foreground">Novos Cadastros</p>
        <p className="mt-2 break-words text-2xl font-semibold tabular-nums">{isError ? "—" : isPending || !period ? "…" : data.toLocaleString("pt-BR")}</p>
        <p className="mt-2 text-xs text-muted-foreground">Cadastros no período selecionado</p>
        {isError && <Button variant="ghost" size="sm" className="mt-2 self-start" onClick={event => { event.stopPropagation(); void refetch(); }}>Tentar novamente</Button>}
      </CardContent>
    </Card>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-3xl flex-col overflow-hidden">
        <DialogHeader className="shrink-0">
          <DialogTitle className="pr-6">Novos Cadastros</DialogTitle>
          <DialogDescription>{periodLabel} · Cadastros ordenados do mais recente ao mais antigo.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {details.isError ? <div role="alert" className="flex flex-wrap items-center gap-3 py-8 text-sm text-destructive">
            <p>Não foi possível carregar os cadastros.</p>
            <Button variant="outline" size="sm" onClick={() => void details.refetch()}>Tentar novamente</Button>
          </div> : <Table>
            <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>WhatsApp / e-mail</TableHead><TableHead>Data/hora do cadastro</TableHead></TableRow></TableHeader>
            <TableBody>
              {details.isPending ? <TableRow><TableCell colSpan={3} className="h-36 text-center text-muted-foreground">Carregando cadastros…</TableCell></TableRow>
                : !details.data?.rows.length ? <TableRow><TableCell colSpan={3} className="h-36 text-center text-muted-foreground">Nenhum cadastro encontrado neste período.</TableCell></TableRow>
                  : details.data.rows.map(row => <TableRow key={row.id}>
                    <TableCell className="min-w-40 font-medium">{row.name}</TableCell>
                    <TableCell className="min-w-48 break-words">{row.contact}</TableCell>
                    <TableCell className="min-w-44 whitespace-nowrap">{dateLabel(row.createdAt)}</TableCell>
                  </TableRow>)}
            </TableBody>
          </Table>}
        </div>
        {!details.isError && <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-sm">
          <span className="text-muted-foreground">{total.toLocaleString("pt-BR")} cadastros · Página {page + 1} de {pageCount}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(value => value - 1)} disabled={details.isFetching || page === 0}>Anterior</Button>
            <Button variant="outline" size="sm" onClick={() => setPage(value => value + 1)} disabled={details.isFetching || page + 1 >= pageCount}>Próxima</Button>
          </div>
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}
