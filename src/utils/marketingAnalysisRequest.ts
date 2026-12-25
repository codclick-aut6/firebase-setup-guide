import { format } from 'date-fns';
export function marketingAnalysisRequest(from: Date, to: Date, timezone: string, source: string | null, campaign: string | null, locationField: 'cidade' | 'bairro' | null, locationValue: string | null) {
  if (!from || !to || !Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from > to) throw new Error('Selecione um período válido.');
  return { p_start: format(from, 'yyyy-MM-dd'), p_end: format(to, 'yyyy-MM-dd'), p_timezone: timezone,
    p_source: source, p_campaign: campaign, p_loc_field: locationValue ? locationField : null, p_loc_value: locationValue || null };
}
