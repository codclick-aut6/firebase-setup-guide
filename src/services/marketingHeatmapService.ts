import { supabase } from "@/integrations/supabase/client";
import { readVisitsHeatmap } from "./marketingAggregateRpc";

export async function fetchMenuVisitsHeatmap(start: string, end: string) {
  const startISO = new Date(`${start}T00:00:00`).toISOString();
  const endISO = new Date(`${end}T23:59:59.999`).toISOString();
  return readVisitsHeatmap(args => supabase.rpc("mkt_visits_heatmap", args), {
    p_start: startISO, p_end: endISO, p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
}