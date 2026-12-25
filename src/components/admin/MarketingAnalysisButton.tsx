import { useMutation } from '@tanstack/react-query';
import { Sparkles, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { marketingAnalysisRequest } from '@/utils/marketingAnalysisRequest';

export function MarketingAnalysisButton({ from, to, source, campaign, locationField, locationValue }: {
  from?: Date; to?: Date; source: string | null; campaign: string | null;
  locationField: 'cidade' | 'bairro' | null; locationValue: string | null;
}) {
  const mutation = useMutation({
    mutationFn: async () => {
      const body = marketingAnalysisRequest(from!, to || from!, Intl.DateTimeFormat().resolvedOptions().timeZone, source, campaign, locationField, locationValue);
      const { data, error } = await supabase.functions.invoke('marketing-ai-analysis', { body });
      if (error) {
        let message = 'Não foi possível enviar. Confira o webhook em Configurações.';
        if (error.context instanceof Response) {
          try { const failure = await error.context.json(); if (typeof failure.error === 'string') message = failure.error; } catch { /* retain safe message */ }
        }
        throw new Error(message);
      }
      if (data?.sent !== true) throw new Error('O recebimento não foi confirmado pelo sistema.');
    },
    retry: false,
    onSuccess: () => toast({ title: 'Dados enviados para análise', description: 'Recebimento confirmado pelo sistema. O resultado da análise será enviada para o seu WhatsApp.' }),
    onError: (error: Error) => toast({ title: 'Não foi possível enviar', description: error.message, variant: 'destructive' }),
  });
  return <Button disabled={!from || mutation.isPending} onClick={() => mutation.mutate()} aria-busy={mutation.isPending}>
    {mutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
    {mutation.isPending ? 'Enviando análise...' : 'Analisar Métricas'}
  </Button>;
}
