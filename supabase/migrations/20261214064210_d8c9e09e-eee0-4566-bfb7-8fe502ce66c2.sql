DO $fix$
DECLARE v_definition text;
BEGIN
 SELECT pg_get_functiondef('public.mkt_ai_summary(date,date,text,text,text,text,text)'::regprocedure) INTO v_definition;
 v_definition := replace(v_definition,'public.mkt_visit_metrics(v_start,v_end,p_source,p_campaign,v_city)','public.mkt_visit_metrics(v_start,v_end,p_source,p_campaign,v_city,NULL::text)');
 v_definition := replace(v_definition,'public.mkt_unique_sessions(v_start,v_end,p_source,p_campaign,v_city)','public.mkt_unique_sessions(v_start,v_end,p_source,p_campaign,v_city,NULL::text)');
 EXECUTE v_definition;
END $fix$;
DO $tests$
DECLARE v_report jsonb; v_sales jsonb; v_claims text; v_denied boolean;
BEGIN
 v_claims := current_setting('request.jwt.claims',true);
 PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
 v_report := public.mkt_ai_summary('2026-12-12','2026-12-12');
 ASSERT v_report->>'comparisonRule'='D-7';
 ASSERT v_report->'previous'->>'from'='2026-12-05';
 ASSERT v_report->'previous'->>'to'='2026-12-05';
 v_report := public.mkt_ai_summary('2026-12-07','2026-12-13');
 ASSERT v_report->>'comparisonRule'='previous_equal_length';
 ASSERT v_report->'previous'->>'from'='2026-11-30';
 ASSERT v_report->'previous'->>'to'='2026-12-06';
 v_report := public.mkt_ai_summary('2026-11-01','2026-11-30');
 v_sales := public.mkt_sales_summary('2026-11-01 00:00:00-03','2026-11-30 23:59:59.999999-03');
 ASSERT v_report->'current'->'metrics'->'orderCount'=v_sales->'orderCount';
 ASSERT v_report->'current'->'metrics'->'totalRevenue'=v_sales->'totalRevenue';
 ASSERT (v_report->'current'->'metrics'->>'newSignups')::bigint=public.mkt_signups_count('2026-11-01 00:00:00-03','2026-11-30 23:59:59.999999-03');
 ASSERT jsonb_array_length(v_report->'current'->'topProducts')<=5;
 ASSERT jsonb_array_length(v_report->'current'->'topSources')<=10;
 ASSERT jsonb_array_length(v_report->'current'->'topCampaigns')<=10;
 ASSERT NOT (v_report->'current' ? 'customers');
 ASSERT (v_report->'current'->'metrics'->>'totalItems')::numeric>0;
 ASSERT (v_report->'current'->'metrics'->>'grossProfit')::numeric=(v_sales->>'totalRevenue')::numeric-(v_report->'current'->'metrics'->>'totalCost')::numeric;
 v_report := public.mkt_ai_summary('2090-01-01','2090-01-01');
 ASSERT (v_report->'current'->'metrics'->>'orderCount')::numeric=0;
 ASSERT v_report->'changes'->'orderCount'->'percent'='null'::jsonb;
 v_report := public.mkt_ai_summary('2026-11-01','2026-11-30','America/Sao_Paulo',null,null,'bairro','Centro');
 ASSERT v_report->'current'->'metrics'->'sessions'='null'::jsonb;
 ASSERT v_report->'current'->'abandonedCarts'='null'::jsonb;
 v_denied:=false;
 BEGIN PERFORM public.mkt_ai_summary('2026-12-13','2026-12-12'); EXCEPTION WHEN invalid_parameter_value THEN v_denied:=true; END;
 ASSERT v_denied;
 PERFORM set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000001"}',true);
 v_denied:=false;
 BEGIN PERFORM public.mkt_ai_summary('2026-12-12','2026-12-12'); EXCEPTION WHEN insufficient_privilege THEN v_denied:=true; END;
 ASSERT v_denied;
 ASSERT NOT has_function_privilege('anon','public.mkt_ai_summary(date,date,text,text,text,text,text)','EXECUTE');
 ASSERT has_function_privilege('authenticated','public.mkt_ai_summary(date,date,text,text,text,text,text)','EXECUTE');
 PERFORM set_config('request.jwt.claims',coalesce(v_claims,''),true);
END $tests$;