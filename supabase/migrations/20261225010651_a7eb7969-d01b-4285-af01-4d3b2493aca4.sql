CREATE OR REPLACE FUNCTION public.mkt_upsell_analysis_payload(p_summary jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path=public AS $function$
WITH summary AS (
 SELECT coalesce((p_summary->>'revenue')::numeric,0) revenue,
 coalesce((p_summary->>'upsellOrders')::numeric,0) upsell_orders,
 coalesce((p_summary->>'totalRevenue')::numeric,0) total_revenue,
 coalesce((p_summary->>'totalOrders')::numeric,0) total_orders,
 coalesce((p_summary->>'views')::numeric,0) views,
 coalesce((p_summary->>'clicks')::numeric,0) clicks,
 coalesce((p_summary->>'adds')::numeric,0) adds
), products AS (
 SELECT p.value || jsonb_build_object(
 'name',coalesce(nullif(btrim(p.value->>'name'),''),'Produto não identificado'),
 'nameResolved',coalesce(nullif(btrim(p.value->>'name'),'') IS NOT NULL AND p.value->>'name' <> p.value->>'id' AND p.value->>'name' <> 'Produto não identificado',false),
 'ctrPercent',(p.value->>'clicks')::numeric/nullif((p.value->>'views')::numeric,0)*100,
 'addRatePercent',(p.value->>'adds')::numeric/nullif((p.value->>'clicks')::numeric,0)*100,
 'revenueSharePercent',(p.value->>'revenue')::numeric/nullif(s.revenue,0)*100
 ) value,p.ordinality
 FROM summary s CROSS JOIN LATERAL jsonb_array_elements(coalesce(p_summary->'products','[]'::jsonb)) WITH ORDINALITY p(value,ordinality)
), positions AS (
 SELECT p.value || jsonb_build_object('addRatePercent',(p.value->>'adds')::numeric/nullif((p.value->>'clicks')::numeric,0)*100) value,p.ordinality
 FROM jsonb_array_elements(coalesce(p_summary->'positions','[]'::jsonb)) WITH ORDINALITY p(value,ordinality)
)
SELECT coalesce(p_summary,'{}'::jsonb) || jsonb_build_object(
 'revenue',revenue,'upsellOrders',upsell_orders,'totalRevenue',total_revenue,'totalOrders',total_orders,
 'views',views,'clicks',clicks,'adds',adds,
 'revenueSharePercent',revenue/nullif(total_revenue,0)*100,
 'orderSharePercent',upsell_orders/nullif(total_orders,0)*100,
 'ticketImpact',revenue/nullif(upsell_orders,0),
 'ctrPercent',clicks/nullif(views,0)*100,
 'addRatePercent',adds/nullif(clicks,0)*100,
 'finalConversionPercent',upsell_orders/nullif(views,0)*100,
 'products',coalesce((SELECT jsonb_agg(value ORDER BY ordinality) FROM products),'[]'::jsonb),
 'positions',coalesce((SELECT jsonb_agg(value ORDER BY ordinality) FROM positions),'[]'::jsonb),
 'orderStatuses',jsonb_build_array('delivered','completed'),'rateBasis','event',
 'productCount',jsonb_array_length(coalesce(p_summary->'products','[]'::jsonb)),
 'productsTruncated',false
) FROM summary;
$function$;
REVOKE ALL ON FUNCTION public.mkt_upsell_analysis_payload(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mkt_upsell_analysis_payload(jsonb) TO authenticated,service_role;
COMMENT ON FUNCTION public.mkt_upsell_analysis_payload(jsonb) IS 'Pure enrichment of supplied aggregate upsell data; formulas match marketing dashboard; contains no customer data or database reads.';

DO $migration$
DECLARE definition text; old_definition text;
BEGIN
 SELECT pg_get_functiondef('public.mkt_upsell_summary(timestamptz,timestamptz,text,text,text,text)'::regprocedure) INTO definition;
 old_definition:=definition;
 definition:=replace(definition,'IF NOT public.is_admin_or_super(auth.uid()) THEN',
 'IF auth.role() IS DISTINCT FROM ''service_role'' AND NOT coalesce(public.is_admin_or_super(auth.uid()),false) THEN');
 IF definition=old_definition THEN RAISE EXCEPTION 'upsell authorization anchor not found'; END IF;
 definition:=replace(definition,'coalesce(i->>''name'',''Produto'') name','nullif(btrim(coalesce(i->>''name'',i->>''nome'')),'''') name');
 definition:=replace(definition,'coalesce(max(c.name),max(m.name),product_id) name',
 'coalesce(max(nullif(btrim(c.name),'''')),max(nullif(btrim(m.name),'''')),''Produto não identificado'') name');
 EXECUTE definition;

 SELECT pg_get_functiondef('public.mkt_ai_summary(date,date,text,text,text,text,text)'::regprocedure) INTO definition;
 old_definition:=definition;
 definition:=replace(definition,'v_changes jsonb :=','v_upsell jsonb; v_changes jsonb :=');
 definition:=replace(definition,'v_sales := public.mkt_sales_summary(v_start,v_end,p_source,p_campaign,p_loc_field,p_loc_value);',
 'v_sales := public.mkt_sales_summary(v_start,v_end,p_source,p_campaign,p_loc_field,p_loc_value);
  v_upsell := public.mkt_upsell_analysis_payload(public.mkt_upsell_summary(v_start,v_end,p_source,p_campaign,p_loc_field,p_loc_value));');
 definition:=replace(definition,'WITH selected AS MATERIALIZED (',
 'v_metrics := v_metrics || jsonb_build_object(
   ''upsellRevenue'',v_upsell->''revenue'', ''upsellOrders'',v_upsell->''upsellOrders'',
   ''upsellRevenueSharePercent'',v_upsell->''revenueSharePercent'', ''upsellOrderSharePercent'',v_upsell->''orderSharePercent'',
   ''upsellTicketImpact'',v_upsell->''ticketImpact'', ''upsellViews'',v_upsell->''views'',
   ''upsellClicks'',v_upsell->''clicks'', ''upsellAdds'',v_upsell->''adds'',
   ''upsellCtrPercent'',v_upsell->''ctrPercent'', ''upsellAddRatePercent'',v_upsell->''addRatePercent'',
   ''upsellFinalConversionPercent'',v_upsell->''finalConversionPercent'');
  WITH selected AS MATERIALIZED (');
 definition:=replace(definition,'''metrics'',v_metrics,''funnel''','''metrics'',v_metrics,''upsell'',v_upsell,''funnel''');
 definition:=replace(definition,'''schemaVersion'',2','''schemaVersion'',3');
 definition:=replace(definition,'''locationCoverage'',',
 '''upsellOrders'',''Somente pedidos delivered/completed; receita usa subtotal dos itens source=cart_suggestion mantidos no pedido, sem brindes ou itens removidos. O faturamento-base do Upsell usa esses mesmos status, enquanto Vendas inclui não cancelados. Não somar receita de upsell ao faturamento: ela já está incluída.'',
   ''upsellRates'',''CTR = clicks/views*100; adição = adds/clicks*100; conversão final = upsellOrders/views*100. views conta eventos de exposição do conjunto de sugestões; por produto conta presença em suggested_ids. Taxas são por evento, não sessões, podem superar 100% e não comprovam vínculo individual entre visualização e compra.'',
   ''upsellTicketImpact'',''Receita de upsell / pedidos com upsell: contribuição média dos itens sugeridos nesses pedidos, não diferença entre tickets com e sem upsell nem efeito causal.'',
   ''upsellProducts'',''Lista completa, sem truncamento, incluindo ofertas sem vendas. id e name identificam produtos; nameResolved=false indica nome não recuperado, sem inventar identificação. units e revenue são vendas concluídas, não adições ao carrinho.'',
   ''upsellPositions'',''Somente position, clicks, adds e addRatePercent. Não atribuir receita, pedidos ou conversão final por posição.'',
   ''upsellLocation'',''Eventos filtrados por bairro exigem vínculo exato de sessão com pedido; eventos sem vínculo ficam fora. Os filtros de período, origem e campanha são compartilhados com a análise.'',
   ''upsellChanges'',''Chaves upsell em metrics/changes comparam períodos na mesma regra. Para taxas, delta representa pontos percentuais; percent é variação relativa. Base anterior zero ou indisponível produz null.'',
   ''locationCoverage'',');
 IF definition=old_definition OR strpos(definition,'''upsell'',v_upsell')=0 OR strpos(definition,'v_upsell := public.mkt_upsell_analysis_payload')=0 OR strpos(definition,'''schemaVersion'',3')=0 THEN
 RAISE EXCEPTION 'AI summary integration anchors not found'; END IF;
 EXECUTE definition;
END $migration$;
GRANT EXECUTE ON FUNCTION public.mkt_upsell_summary(timestamptz,timestamptz,text,text,text,text) TO service_role;

DO $tests$
DECLARE payload jsonb; report jsonb; claims text; denied boolean:=false;
BEGIN
 payload:=public.mkt_upsell_analysis_payload('{"revenue":24.8,"upsellOrders":2,"totalRevenue":248,"totalOrders":10,"views":10,"clicks":15,"adds":6,"products":[{"id":"coca","name":"Coca Cola","views":5,"clicks":5,"adds":2,"units":2,"revenue":24.8}],"positions":[{"position":1,"clicks":2,"adds":3}]}'::jsonb);
 ASSERT (payload->>'revenueSharePercent')::numeric=10;
 ASSERT (payload->>'orderSharePercent')::numeric=20;
 ASSERT (payload->>'ticketImpact')::numeric=12.4;
 ASSERT (payload->>'ctrPercent')::numeric=150;
 ASSERT (payload->>'addRatePercent')::numeric=40;
 ASSERT (payload->>'finalConversionPercent')::numeric=20;
 ASSERT payload->'products'->0->>'name'='Coca Cola';
 ASSERT (payload->'products'->0->>'nameResolved')::boolean;
 ASSERT (payload->'products'->0->>'ctrPercent')::numeric=100;
 ASSERT (payload->'products'->0->>'addRatePercent')::numeric=40;
 ASSERT (payload->'positions'->0->>'addRatePercent')::numeric=150;
 ASSERT NOT (payload->'positions'->0 ? 'revenue');
 payload:=public.mkt_upsell_analysis_payload('{}'::jsonb);
 ASSERT payload->'ctrPercent'='null'::jsonb;
 ASSERT payload->'finalConversionPercent'='null'::jsonb;
 ASSERT payload->'ticketImpact'='null'::jsonb;
 ASSERT payload->'products'='[]'::jsonb;
 claims:=current_setting('request.jwt.claims',true);
 PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
 report:=public.mkt_ai_summary('2026-12-24','2026-12-24');
 ASSERT report->>'schemaVersion'='3';
 ASSERT report->'current' ? 'upsell';
 ASSERT report->'previous' ? 'upsell';
 ASSERT report->'changes' ? 'upsellRevenue';
 ASSERT report->'current'->'metrics'->'upsellRevenue'=report->'current'->'upsell'->'revenue';
 ASSERT report->'current'->'upsell'->'orderStatuses'='["delivered","completed"]'::jsonb;
 ASSERT report->'definitions' ? 'upsellRates';
 ASSERT NOT has_function_privilege('anon','public.mkt_ai_summary(date,date,text,text,text,text,text)','EXECUTE');
 ASSERT NOT has_function_privilege('anon','public.mkt_upsell_analysis_payload(jsonb)','EXECUTE');
 PERFORM set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000001"}',true);
 BEGIN PERFORM public.mkt_upsell_summary(now(),now()); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 ASSERT denied;
 PERFORM set_config('request.jwt.claims',coalesce(claims,''),true);
END $tests$;