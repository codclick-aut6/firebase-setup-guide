-- Preserve the existing shared financial calculation while fixing nullable gift classification.
DO $fix$ DECLARE v_definition text; BEGIN
 SELECT pg_get_functiondef('public.mkt_sales_summary(timestamptz,timestamptz,text,text,text,text)'::regprocedure) INTO v_definition;
 v_definition := replace(v_definition, 'OR i->>''category'' = ''brinde''', 'OR COALESCE(i->>''category'', '''') = ''brinde''');
 EXECUTE v_definition;
END $fix$;

CREATE OR REPLACE FUNCTION public.mkt_ai_summary(p_start date, p_end date, p_timezone text DEFAULT 'America/Sao_Paulo', p_source text DEFAULT NULL, p_campaign text DEFAULT NULL, p_loc_field text DEFAULT NULL, p_loc_value text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path TO 'public' AS $function$
DECLARE
 v_days integer; v_prev_start date; v_prev_end date; v_from date; v_to date; v_start timestamptz; v_end timestamptz;
 v_sales jsonb; v_visits jsonb; v_bounce jsonb; v_funnel jsonb; v_buyer jsonb; v_abandoned jsonb;
 v_sessions numeric; v_duration numeric; v_signups bigint; v_orders numeric; v_revenue numeric; v_cost numeric; v_freight numeric;
 v_metrics jsonb; v_current jsonb; v_previous jsonb; v_products jsonb; v_payments jsonb; v_sources jsonb; v_campaigns jsonb;
 v_changes jsonb := '{}'::jsonb; v_key text; v_now numeric; v_before numeric; v_index integer; v_city text;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' AND NOT coalesce(public.is_admin_or_super(auth.uid()),false) THEN RAISE EXCEPTION 'not allowed' USING ERRCODE='42501'; END IF;
 IF p_start IS NULL OR p_end IS NULL OR p_start>p_end THEN RAISE EXCEPTION 'invalid period' USING ERRCODE='22023'; END IF;
 IF p_timezone IS NULL OR NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=p_timezone) THEN RAISE EXCEPTION 'invalid timezone' USING ERRCODE='22023'; END IF;
 IF p_loc_value IS NOT NULL AND (p_loc_field IS NULL OR p_loc_field NOT IN ('cidade','bairro')) THEN RAISE EXCEPTION 'invalid location' USING ERRCODE='22023'; END IF;
 v_days := p_end-p_start+1;
 v_prev_end := p_start - CASE WHEN v_days=1 THEN 7 ELSE 1 END;
 v_prev_start := v_prev_end-v_days+1;
 v_city := CASE WHEN p_loc_field='cidade' THEN p_loc_value END;
 FOR v_index IN 1..2 LOOP
  v_from := CASE WHEN v_index=1 THEN p_start ELSE v_prev_start END;
  v_to := CASE WHEN v_index=1 THEN p_end ELSE v_prev_end END;
  v_start := v_from::timestamp AT TIME ZONE p_timezone;
  v_end := ((v_to+1)::timestamp AT TIME ZONE p_timezone) - interval '1 microsecond';
  v_sales := public.mkt_sales_summary(v_start,v_end,p_source,p_campaign,p_loc_field,p_loc_value);
  v_buyer := public.mkt_buyer_profile(v_start,v_end,p_source,p_campaign,p_loc_field,p_loc_value);
  v_signups := public.mkt_signups_count(v_start,v_end);
  v_visits := NULL; v_bounce := NULL; v_funnel := NULL; v_sessions := NULL; v_duration := NULL;
  IF p_loc_field IS DISTINCT FROM 'bairro' OR p_loc_value IS NULL THEN
   SELECT to_jsonb(t) INTO v_visits FROM public.mkt_visit_metrics(v_start,v_end,p_source,p_campaign,v_city) t;
   SELECT to_jsonb(t) INTO v_bounce FROM public.mkt_bounce_rate(v_start,v_end,p_source,p_campaign,v_city) t;
   v_sessions := public.mkt_unique_sessions(v_start,v_end,p_source,p_campaign,v_city);
   v_duration := public.mkt_avg_visit_duration(v_start,v_end,p_source,p_campaign,v_city);
   v_funnel := public.mkt_funnel_overview(v_start,v_end,p_source,p_campaign,v_city)->'stages';
  END IF;
  v_abandoned := CASE WHEN p_loc_value IS NULL THEN public.mkt_abandoned_cart_summary(v_start,v_end,p_source,p_campaign) ELSE NULL END;
  v_orders := coalesce((v_sales->>'orderCount')::numeric,0); v_revenue := coalesce((v_sales->>'totalRevenue')::numeric,0);
  v_freight := coalesce((v_sales->>'totalFreight')::numeric,0);
  v_cost := coalesce((v_sales->>'totalProductCost')::numeric,0)+coalesce((v_sales->>'totalGiftCost')::numeric,0)+v_freight;
  v_metrics := v_sales || jsonb_build_object(
   'avgTicket',CASE WHEN v_orders>0 THEN v_revenue/v_orders ELSE 0 END,
   'itemsPerOrder',CASE WHEN v_orders>0 THEN (v_sales->>'totalItems')::numeric/v_orders ELSE 0 END,
   'totalCost',v_cost,'grossProfit',v_revenue-v_cost,'grossMarginPercent',CASE WHEN v_revenue>0 THEN (v_revenue-v_cost)/v_revenue*100 ELSE NULL END,
   'newSignups',v_signups,'sessions',v_sessions,'visits',(v_visits->>'total_visits')::numeric,
   'uniqueVisitors',(v_visits->>'unique_visitors')::numeric,'newVisitors',(v_visits->>'new_visitors')::numeric,'returningVisitors',(v_visits->>'returning_visitors')::numeric,
   'conversionPercent',CASE WHEN v_sessions>0 THEN v_orders/v_sessions*100 ELSE NULL END,
   'bouncePercent',CASE WHEN (v_bounce->>'total_sessions')::numeric>0 THEN (v_bounce->>'bounced_sessions')::numeric/(v_bounce->>'total_sessions')::numeric*100 ELSE NULL END,
   'avgVisitSeconds',v_duration,
   'cartAbandonmentPercent',CASE WHEN (v_funnel->>'add_to_cart')::numeric>0 THEN greatest(0,(v_funnel->>'add_to_cart')::numeric-(v_funnel->>'begin_checkout')::numeric)/(v_funnel->>'add_to_cart')::numeric*100 ELSE NULL END
  );
  WITH selected AS MATERIALIZED (
   SELECT p.metodo_pagamento,p.valor_total,p.itens,p.utm_source,p.utm_campaign FROM public.pedidos_sabor_delivery p
   WHERE p.data_criacao BETWEEN v_start AND v_end AND p.status_atual IS DISTINCT FROM 'cancelled' AND coalesce(p.valor_total,0)>0
    AND (p_source IS NULL OR p.utm_source=p_source) AND (p_campaign IS NULL OR p.utm_campaign=p_campaign)
    AND (p_loc_value IS NULL OR (p_loc_field='cidade' AND p.cidade=p_loc_value) OR (p_loc_field='bairro' AND p.bairro=p_loc_value))
  ), products AS (
   SELECT coalesce(nullif(i->>'menuItemId',''),nullif(i->>'id',''),i->>'name',i->>'nome','Não identificado') product_id,
    max(coalesce(i->>'name',i->>'nome','Não identificado')) name,max(coalesce(i->>'category','Não informada')) category,
    sum(coalesce(nullif(i->>'quantity','')::numeric,nullif(i->>'quantidade','')::numeric,1)) quantity
   FROM selected s CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(s.itens)='array' THEN s.itens ELSE '[]'::jsonb END) i
   WHERE NOT (coalesce((i->>'isGift')::boolean,false) OR coalesce(i->>'menuItemId','') LIKE 'gift-%' OR coalesce(i->>'category','')='brinde') GROUP BY 1
  ), payments AS (
   SELECT coalesce(nullif(btrim(s.metodo_pagamento),''),'Não informada') method,count(*) orders,sum(s.valor_total) revenue FROM selected s GROUP BY 1
  ), sources AS (
   SELECT coalesce(nullif(btrim(s.utm_source),''),'(direto)') label,count(*) orders,sum(s.valor_total) revenue FROM selected s GROUP BY 1
  ), campaigns AS (
   SELECT coalesce(nullif(btrim(s.utm_campaign),''),'(sem campanha)') label,count(*) orders,sum(s.valor_total) revenue FROM selected s GROUP BY 1
  )
  SELECT
   (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.quantity DESC,x.product_id),'[]'::jsonb) FROM (SELECT * FROM products ORDER BY quantity DESC,product_id LIMIT 5) x),
   (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.orders DESC,x.method),'[]'::jsonb) FROM payments x),
   (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.revenue DESC,x.label),'[]'::jsonb) FROM (SELECT * FROM sources ORDER BY revenue DESC,label LIMIT 10) x),
   (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.revenue DESC,x.label),'[]'::jsonb) FROM (SELECT * FROM campaigns ORDER BY revenue DESC,label LIMIT 10) x)
  INTO v_products,v_payments,v_sources,v_campaigns;
  IF v_index=1 THEN
   v_current := jsonb_build_object('from',v_from,'to',v_to,'metrics',v_metrics,'funnel',v_funnel,'buyers',v_buyer,'abandonedCarts',v_abandoned,'topProducts',v_products,'payments',v_payments,'topSources',v_sources,'topCampaigns',v_campaigns);
  ELSE
   v_previous := jsonb_build_object('from',v_from,'to',v_to,'metrics',v_metrics,'funnel',v_funnel,'buyers',v_buyer,'abandonedCarts',v_abandoned,'topProducts',v_products,'payments',v_payments,'topSources',v_sources,'topCampaigns',v_campaigns);
  END IF;
 END LOOP;
 FOR v_key IN SELECT jsonb_object_keys(v_current->'metrics') LOOP
  v_now := (v_current->'metrics'->>v_key)::numeric; v_before := (v_previous->'metrics'->>v_key)::numeric;
  v_changes := v_changes || jsonb_build_object(v_key,jsonb_build_object('delta',v_now-v_before,'percent',CASE WHEN v_before<>0 THEN (v_now-v_before)/abs(v_before)*100 ELSE NULL END));
 END LOOP;
 RETURN jsonb_build_object('schemaVersion',1,'currency','BRL','timezone',p_timezone,'comparisonRule',CASE WHEN v_days=1 THEN 'D-7' ELSE 'previous_equal_length' END,
  'filters',jsonb_build_object('source',p_source,'campaign',p_campaign,'locationField',p_loc_field,'locationValue',p_loc_value),
  'current',v_current,'previous',v_previous,'changes',v_changes,
  'definitions',jsonb_build_object('newSignups','Contas criadas no período, sem filtros de atribuição ou localização','totalDiscount','Descontos mais custo dos brindes; não subtrair novamente do faturamento','grossProfit','Receita menos CMV de produtos, brindes e frete; não é lucro líquido e não inclui mídia ou despesas fixas','conversionPercent','Pedidos registrados / sessões internas, não conversões GA4','null','Sem base de comparação ou métrica indisponível; não interpretar como zero','rankings','Top 5 produtos por quantidade; Top 10 origens e campanhas por receita; não são listas completas','locationCoverage','Tráfego e funil indisponíveis para bairro; abandono monetário indisponível para qualquer localização'));
END $function$;
REVOKE ALL ON FUNCTION public.mkt_ai_summary(date,date,text,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mkt_ai_summary(date,date,text,text,text,text,text) TO authenticated,service_role;