import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { readSignupsCount, signupPeriod } from "@/services/signupsCount";

export function SignupsMetricCard({ from, to }: { from?: Date; to?: Date }) {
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

  return <Card className="min-w-0 border-0 bg-card text-card-foreground" aria-label="Novos Cadastros">
    <CardContent className="flex h-full flex-col justify-between p-5">
      <p className="text-sm font-medium text-muted-foreground">Novos Cadastros</p>
      <p className="mt-2 break-words text-2xl font-semibold tabular-nums">{isError ? "—" : isPending || !period ? "…" : data.toLocaleString("pt-BR")}</p>
      <p className="mt-2 text-xs text-muted-foreground">Cadastros no período selecionado</p>
      {isError && <Button variant="ghost" size="sm" className="mt-2 self-start" onClick={() => void refetch()}>Tentar novamente</Button>}
    </CardContent>
  </Card>;
}