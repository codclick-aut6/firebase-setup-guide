CREATE OR REPLACE FUNCTION public.mkt_ai_summary(p_start date, p_end date, p_timezone text DEFAULT 'America/Sao_Paulo', p_source text DEFAULT NULL, p_campaign text DEFAULT NULL, p_loc_field text DEFAULT NULL, p_loc_value text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path TO 'public' AS $function$
DECLARE
 v_days integer; v_prev_start date; v_prev_end date; v_from date; v_to date; v_start timestamptz; v_end timestamptz;
 v_sales jsonb; v_visits jsonb; v_bounce jsonb; v_funnel jsonb; v_buyer jsonb; v_abandoned jsonb;
 v_sessions numeric; v_duration numeric; v_signups bigint; v_orders numeric; v_revenue numeric; v_cost numeric; v_freight numeric;
 v_metrics jsonb; v_current jsonb; v_previous jsonb; v_products jsonb; v_payments jsonb; v_sources jsonb; v_campaigns jsonb;
 v_categories jsonb; v_fulfillment jsonb; v_neighborhoods jsonb; v_retention jsonb;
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
   SELECT to_jsonb(t) INTO v_visits FROM public.mkt_visit_metrics(v_start,v_end,p_source,p_campaign,v_city,NULL::text) t;
   SELECT to_jsonb(t) INTO v_bounce FROM public.mkt_bounce_rate(v_start,v_end,p_source,p_campaign,v_city) t;
   v_sessions := public.mkt_unique_sessions(v_start,v_end,p_source,p_campaign,v_city,NULL::text);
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
   SELECT p.id,p.data_criacao,p.valor_total,p.itens,p.frete,p.bairro,
    coalesce(nullif(btrim(p.metodo_pagamento),''),'Não informada') method,
    coalesce(nullif(btrim(p.utm_source),''),'(direto)') source_label,
    coalesce(nullif(btrim(p.utm_campaign),''),'(sem campanha)') campaign_label,
    regexp_replace(regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g'),'^55([0-9]{10,11})$','\1') phone_key,
    CASE
     WHEN lower(btrim(coalesce(p.origem,'')))='salao' OR nullif(btrim(coalesce(p.mesa,'')),'') IS NOT NULL THEN 'dineIn'
     WHEN translate(lower(btrim(coalesce(p.bairro,''))),'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc')='retirada no balcao' THEN 'pickup'
     ELSE 'delivery'
    END fulfillment_key
   FROM public.pedidos_sabor_delivery p
   WHERE p.data_criacao BETWEEN v_start AND v_end AND p.status_atual IS DISTINCT FROM 'cancelled' AND coalesce(p.valor_total,0)>0
    AND (p_source IS NULL OR p.utm_source=p_source) AND (p_campaign IS NULL OR p.utm_campaign=p_campaign)
    AND (p_loc_value IS NULL OR (p_loc_field='cidade' AND p.cidade=p_loc_value) OR (p_loc_field='bairro' AND p.bairro=p_loc_value))
  ), item_rows AS (
   SELECT s.id order_id,s.campaign_label,
    coalesce(nullif(i->>'menuItemId',''),nullif(i->>'id',''),i->>'name',i->>'nome','Não identificado') product_id,
    coalesce(i->>'name',i->>'nome','Não identificado') name,
    coalesce(nullif(btrim(i->>'category'),''),'Não informada') category,
    coalesce(nullif(i->>'quantity','')::numeric,nullif(i->>'quantidade','')::numeric,1) quantity,
    CASE WHEN nullif(i->>'subtotal','') IS NOT NULL THEN (i->>'subtotal')::numeric
     ELSE coalesce(nullif(i->>'price','')::numeric,nullif(i->>'preco','')::numeric,0)*coalesce(nullif(i->>'quantity','')::numeric,nullif(i->>'quantidade','')::numeric,1) END revenue,
    (coalesce((i->>'isGift')::boolean,false) OR coalesce(i->>'menuItemId','') LIKE 'gift-%' OR coalesce(i->>'category','')='brinde') is_gift,
    regexp_replace(coalesce(i->>'giftProductId',i->>'menuItemId',i->>'id',''),'^gift-','') item_id,
    coalesce(i->'selectedSize'->>'id',i->'combination'->'size'->>'id') size_id,
    lower(trim(coalesce(i->'selectedSize'->>'name',i->'combination'->'size'->>'name',i->'combination'->>'tamanho'))) size_name,
    nullif(i->'selectedSize'->>'cost','')::numeric stored_size_cost
   FROM selected s CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(s.itens)='array' THEN s.itens ELSE '[]'::jsonb END) i
  ), priced_items AS (
   SELECT ir.*,coalesce(
    nullif(ir.stored_size_cost,0),
    (SELECT nullif(nullif(sz->>'cost','')::numeric,0) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(m.pizza_sizes)='array' THEN m.pizza_sizes ELSE '[]'::jsonb END) sz
     WHERE (ir.size_id IS NOT NULL AND sz->>'id'=ir.size_id) OR (ir.size_name IS NOT NULL AND lower(trim(sz->>'name'))=ir.size_name) LIMIT 1),
    m.cost,0) unit_cost
   FROM item_rows ir LEFT JOIN public.menu_items m ON m.id::text=ir.item_id AND ir.item_id<>''
  ), products AS (
   SELECT product_id,max(name) name,max(category) category,sum(quantity) quantity
   FROM priced_items WHERE NOT is_gift GROUP BY product_id
  ), category_groups AS (
   SELECT category,sum(quantity) quantity,sum(revenue) revenue,count(DISTINCT order_id) orders
   FROM priced_items WHERE NOT is_gift GROUP BY category
  ), category_total AS (
   SELECT sum(revenue) revenue FROM category_groups
  ), payments AS (
   SELECT method,count(*) orders,sum(valor_total) revenue FROM selected GROUP BY method
  ), sources AS (
   SELECT source_label label,count(*) orders,sum(valor_total) revenue FROM selected GROUP BY source_label
  ), fulfillment_stats AS (
   SELECT
    count(*) FILTER (WHERE fulfillment_key='delivery') delivery_orders,
    coalesce(sum(valor_total) FILTER (WHERE fulfillment_key='delivery'),0) delivery_revenue,
    coalesce(sum(coalesce(frete,0)) FILTER (WHERE fulfillment_key='delivery'),0) delivery_freight,
    count(*) FILTER (WHERE fulfillment_key='pickup') pickup_orders,
    coalesce(sum(valor_total) FILTER (WHERE fulfillment_key='pickup'),0) pickup_revenue,
    coalesce(sum(coalesce(frete,0)) FILTER (WHERE fulfillment_key='pickup'),0) pickup_freight,
    count(*) FILTER (WHERE fulfillment_key='dineIn') dine_in_orders,
    coalesce(sum(valor_total) FILTER (WHERE fulfillment_key='dineIn'),0) dine_in_revenue,
    coalesce(sum(coalesce(frete,0)) FILTER (WHERE fulfillment_key='dineIn'),0) dine_in_freight
   FROM selected
  ), neighborhood_groups AS (
   SELECT lower(btrim(bairro)) neighborhood_key,max(btrim(bairro)) label,count(*) orders,sum(valor_total) revenue,sum(coalesce(frete,0)) freight
   FROM selected WHERE fulfillment_key='delivery' AND nullif(btrim(coalesce(bairro,'')),'') IS NOT NULL GROUP BY lower(btrim(bairro))
  ), phones AS (
   SELECT DISTINCT phone_key FROM selected WHERE phone_key<>''
  ), history AS (
   SELECT p.id,p.data_criacao,coalesce(p.valor_total,0) revenue,
    regexp_replace(regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g'),'^55([0-9]{10,11})$','\1') phone_key
   FROM public.pedidos_sabor_delivery p JOIN phones ph ON ph.phone_key=regexp_replace(regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g'),'^55([0-9]{10,11})$','\1')
   WHERE p.data_criacao IS NOT NULL AND p.status_atual IS DISTINCT FROM 'cancelled' AND coalesce(p.valor_total,0)>0
  ), ranked AS (
   SELECT h.*,row_number() OVER (PARTITION BY h.phone_key ORDER BY h.data_criacao,h.id) position FROM history h
  ), customers AS (
   SELECT h.phone_key,max(h.id::text) FILTER (WHERE h.position=1) first_id,sum(h.revenue) lifetime FROM ranked h GROUP BY h.phone_key
  ), campaign_stats AS (
   SELECT s.campaign_label label,count(*) orders,sum(s.valor_total) revenue,
    count(*) FILTER (WHERE c.first_id=s.id::text) new_customers,count(c.first_id) classified_orders,
    coalesce(sum(c.lifetime) FILTER (WHERE c.first_id=s.id::text),0) ltv_revenue
   FROM selected s LEFT JOIN customers c ON c.phone_key=s.phone_key GROUP BY s.campaign_label
  ), media_costs AS (
   SELECT ci.utm_campaign label,sum(ci.valor_investido) media_cost FROM public.campanhas_investimentos ci
   WHERE ci.data_inicio<=v_to AND ci.data_fim>=v_from AND (p_campaign IS NULL OR ci.utm_campaign=p_campaign) GROUP BY ci.utm_campaign
  ), gift_costs AS (
   SELECT pi.campaign_label label,sum(pi.quantity*pi.unit_cost) gift_cost FROM priced_items pi WHERE pi.is_gift GROUP BY pi.campaign_label
  ), campaign_enriched AS (
   SELECT cs.*,coalesce(mc.media_cost,0) media_cost,coalesce(gc.gift_cost,0) gift_cost
   FROM campaign_stats cs LEFT JOIN media_costs mc ON mc.label=cs.label LEFT JOIN gift_costs gc ON gc.label=cs.label
  ), retention_orders AS MATERIALIZED (
   SELECT regexp_replace(regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g'),'^55([0-9]{10,11})$','\1') phone_key,p.data_criacao
   FROM public.pedidos_sabor_delivery p
   WHERE p.data_criacao>=((v_to-59)::timestamp AT TIME ZONE p_timezone) AND p.data_criacao<((v_to+1)::timestamp AT TIME ZONE p_timezone)
    AND p.status_atual IS DISTINCT FROM 'cancelled' AND coalesce(p.valor_total,0)>0
    AND (p_source IS NULL OR p.utm_source=p_source) AND (p_campaign IS NULL OR p.utm_campaign=p_campaign)
    AND (p_loc_value IS NULL OR (p_loc_field='cidade' AND p.cidade=p_loc_value) OR (p_loc_field='bairro' AND p.bairro=p_loc_value))
  ), retention_30_customers AS (
   SELECT phone_key,count(*) order_count,min(data_criacao) first_order,max(data_criacao) last_order FROM retention_orders
   WHERE data_criacao>=((v_to-29)::timestamp AT TIME ZONE p_timezone) AND phone_key<>'' GROUP BY phone_key
  ), retention_60_customers AS (
   SELECT phone_key,count(*) order_count,min(data_criacao) first_order,max(data_criacao) last_order FROM retention_orders
   WHERE phone_key<>'' GROUP BY phone_key
  ), retention_30_stats AS (
   SELECT count(*) customers,coalesce(sum(order_count),0) orders,count(*) FILTER (WHERE order_count>=2) repeat_customers,
    avg(order_count::numeric) avg_orders,
    avg(extract(epoch FROM (last_order-first_order))/86400.0/(order_count-1)) FILTER (WHERE order_count>=2) avg_interval
   FROM retention_30_customers
  ), retention_60_stats AS (
   SELECT count(*) customers,coalesce(sum(order_count),0) orders,count(*) FILTER (WHERE order_count>=2) repeat_customers,
    avg(order_count::numeric) avg_orders,
    avg(extract(epoch FROM (last_order-first_order))/86400.0/(order_count-1)) FILTER (WHERE order_count>=2) avg_interval
   FROM retention_60_customers
  )
  SELECT
   (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.quantity DESC,x.product_id),'[]'::jsonb) FROM (SELECT * FROM products ORDER BY quantity DESC,product_id LIMIT 5) x),
   (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.orders DESC,x.method),'[]'::jsonb) FROM payments x),
   (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.revenue DESC,x.label),'[]'::jsonb) FROM (SELECT * FROM sources ORDER BY revenue DESC,label LIMIT 10) x),
   (SELECT coalesce(jsonb_agg(jsonb_build_object(
      'label',x.label,'orders',x.orders,'revenue',x.revenue,
      'newCustomers',x.new_customers,'classifiedOrders',x.classified_orders,
      'newCustomerPercent',CASE WHEN x.classified_orders>0 THEN x.new_customers::numeric/x.classified_orders*100 ELSE NULL END,
      'mediaCost',x.media_cost,'giftCost',x.gift_cost,'cost',x.media_cost+x.gift_cost,
      'cac',CASE WHEN x.media_cost+x.gift_cost>0 AND x.new_customers>0 THEN (x.media_cost+x.gift_cost)/x.new_customers ELSE NULL END,
      'roas',CASE WHEN x.media_cost+x.gift_cost>0 THEN x.revenue/(x.media_cost+x.gift_cost) ELSE NULL END,
      'ltvRevenue',x.ltv_revenue,'avgLtv',CASE WHEN x.new_customers>0 THEN x.ltv_revenue/x.new_customers ELSE NULL END,
      'ltvCac',CASE WHEN x.media_cost+x.gift_cost>0 AND x.new_customers>0 AND x.ltv_revenue>0 THEN x.ltv_revenue/(x.media_cost+x.gift_cost) ELSE NULL END
     ) ORDER BY x.revenue DESC,x.label),'[]'::jsonb) FROM (SELECT * FROM campaign_enriched ORDER BY revenue DESC,label LIMIT 10) x),
   (SELECT coalesce(jsonb_agg(jsonb_build_object(
      'category',x.category,'quantity',x.quantity,'revenue',x.revenue,'orders',x.orders,
      'revenueSharePercent',CASE WHEN t.revenue>0 THEN x.revenue/t.revenue*100 ELSE NULL END,
      'orderPenetrationPercent',CASE WHEN v_orders>0 THEN x.orders/v_orders*100 ELSE NULL END,
      'itemsPerOrder',CASE WHEN v_orders>0 THEN x.quantity/v_orders ELSE NULL END
     ) ORDER BY x.revenue DESC,x.category),'[]'::jsonb) FROM category_groups x CROSS JOIN category_total t),
   (SELECT jsonb_build_object(
      'delivery',jsonb_build_object('orders',delivery_orders,'revenue',delivery_revenue,'freight',delivery_freight,'orderSharePercent',CASE WHEN v_orders>0 THEN delivery_orders/v_orders*100 ELSE NULL END),
      'pickup',jsonb_build_object('orders',pickup_orders,'revenue',pickup_revenue,'freight',pickup_freight,'orderSharePercent',CASE WHEN v_orders>0 THEN pickup_orders/v_orders*100 ELSE NULL END),
      'dineIn',jsonb_build_object('orders',dine_in_orders,'revenue',dine_in_revenue,'freight',dine_in_freight,'orderSharePercent',CASE WHEN v_orders>0 THEN dine_in_orders/v_orders*100 ELSE NULL END)
     ) FROM fulfillment_stats),
   (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.revenue DESC,x.label),'[]'::jsonb) FROM (SELECT label,orders,revenue,freight FROM neighborhood_groups ORDER BY revenue DESC,label LIMIT 5) x),
   jsonb_build_object(
    '30d',(SELECT jsonb_build_object('from',v_to-29,'to',v_to,'customers',customers,'orders',orders,'repeatCustomers',repeat_customers,
      'repeatCustomerPercent',CASE WHEN customers>0 THEN repeat_customers::numeric/customers*100 ELSE NULL END,
      'avgOrdersPerCustomer',avg_orders,'avgDaysBetweenOrders',avg_interval) FROM retention_30_stats),
    '60d',(SELECT jsonb_build_object('from',v_to-59,'to',v_to,'customers',customers,'orders',orders,'repeatCustomers',repeat_customers,
      'repeatCustomerPercent',CASE WHEN customers>0 THEN repeat_customers::numeric/customers*100 ELSE NULL END,
      'avgOrdersPerCustomer',avg_orders,'avgDaysBetweenOrders',avg_interval) FROM retention_60_stats)
   )
  INTO v_products,v_payments,v_sources,v_campaigns,v_categories,v_fulfillment,v_neighborhoods,v_retention;
  IF v_index=1 THEN
   v_current := jsonb_build_object('from',v_from,'to',v_to,'metrics',v_metrics,'funnel',v_funnel,'buyers',v_buyer,'abandonedCarts',v_abandoned,
    'topProducts',v_products,'categoryBreakdown',v_categories,'fulfillment',v_fulfillment,'topNeighborhoods',v_neighborhoods,'retention',v_retention,
    'payments',v_payments,'topSources',v_sources,'topCampaigns',v_campaigns);
  ELSE
   v_previous := jsonb_build_object('from',v_from,'to',v_to,'metrics',v_metrics,'funnel',v_funnel,'buyers',v_buyer,'abandonedCarts',v_abandoned,
    'topProducts',v_products,'categoryBreakdown',v_categories,'fulfillment',v_fulfillment,'topNeighborhoods',v_neighborhoods,'retention',v_retention,
    'payments',v_payments,'topSources',v_sources,'topCampaigns',v_campaigns);
  END IF;
 END LOOP;
 FOR v_key IN SELECT jsonb_object_keys(v_current->'metrics') LOOP
  v_now := (v_current->'metrics'->>v_key)::numeric; v_before := (v_previous->'metrics'->>v_key)::numeric;
  v_changes := v_changes || jsonb_build_object(v_key,jsonb_build_object('delta',v_now-v_before,'percent',CASE WHEN v_before<>0 THEN (v_now-v_before)/abs(v_before)*100 ELSE NULL END));
 END LOOP;
 RETURN jsonb_build_object('schemaVersion',2,'currency','BRL','timezone',p_timezone,'comparisonRule',CASE WHEN v_days=1 THEN 'D-7' ELSE 'previous_equal_length' END,
  'filters',jsonb_build_object('source',p_source,'campaign',p_campaign,'locationField',p_loc_field,'locationValue',p_loc_value),
  'current',v_current,'previous',v_previous,'changes',v_changes,
  'definitions',jsonb_build_object(
   'newSignups','Contas criadas no período, sem filtros de atribuição ou localização',
   'totalDiscount','Descontos mais custo dos brindes; não subtrair novamente do faturamento',
   'grossProfit','Receita menos CMV de produtos, brindes e frete; não é lucro líquido e não inclui mídia ou despesas fixas',
   'campaignCosts','mediaCost soma integralmente investimentos que se sobrepõem ao período, sem rateio; giftCost usa CMV dos brindes; cost reúne ambos e é a base de CAC, ROAS e LTV:CAC',
   'campaignLtv','LTV considera o histórico dos clientes cuja primeira compra válida ocorreu na campanha; telefones ausentes ficam fora da classificação',
   'categoryBreakdown','Somente itens que não são brindes; receita usa subtotal ou preço vezes quantidade; participação usa a receita dos itens, sem frete ou descontos',
   'fulfillment','Retirada é identificada pelo bairro Retirada no Balcão; salão por origem ou mesa; demais pedidos são entrega; bairros classificam somente entregas',
   'retention','Janelas terminam na data final de cada período; somente telefones normalizados; intervalo médio é a média por cliente entre primeiro e último pedido dividida pelos intervalos, somente com 2 ou mais pedidos',
   'conversionPercent','Pedidos registrados / sessões internas, não conversões GA4',
   'null','Sem base de comparação ou métrica indisponível; não interpretar como zero',
   'rankings','Top 5 produtos por quantidade e bairros por receita; Top 10 origens e campanhas por receita; categorias são completas',
   'locationCoverage','Tráfego e funil indisponíveis para bairro; abandono monetário indisponível para qualquer localização'));
END $function$;
REVOKE ALL ON FUNCTION public.mkt_ai_summary(date,date,text,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mkt_ai_summary(date,date,text,text,text,text,text) TO authenticated,service_role;

DO $tests$
DECLARE
 v_report jsonb; v_sales jsonb; v_campaign jsonb; v_claims text; v_denied boolean; v_checked boolean:=false;
 v_media numeric; v_cost numeric; v_revenue numeric; v_new numeric; v_avg_ltv numeric; v_share numeric;
BEGIN
 v_claims := current_setting('request.jwt.claims',true);
 PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
 v_report := public.mkt_ai_summary('2026-11-01','2026-11-30');
 ASSERT v_report->>'schemaVersion'='2';
 ASSERT v_report->'current' ? 'categoryBreakdown';
 ASSERT v_report->'current' ? 'fulfillment';
 ASSERT v_report->'current' ? 'topNeighborhoods';
 ASSERT v_report->'current' ? 'retention';
 ASSERT v_report->'previous' ? 'categoryBreakdown';
 ASSERT jsonb_array_length(v_report->'current'->'topNeighborhoods')<=5;
 ASSERT (v_report->'current'->'fulfillment'->'delivery'->>'orders')::bigint
   +(v_report->'current'->'fulfillment'->'pickup'->>'orders')::bigint
   +(v_report->'current'->'fulfillment'->'dineIn'->>'orders')::bigint
   =(v_report->'current'->'metrics'->>'orderCount')::bigint;
 IF jsonb_array_length(v_report->'current'->'categoryBreakdown')>0 THEN
  SELECT sum((x->>'quantity')::numeric),sum((x->>'revenueSharePercent')::numeric) INTO v_share,v_share
  FROM jsonb_array_elements(v_report->'current'->'categoryBreakdown') x;
  SELECT sum((x->>'quantity')::numeric) INTO v_cost FROM jsonb_array_elements(v_report->'current'->'categoryBreakdown') x;
  ASSERT v_cost=(v_report->'current'->'metrics'->>'totalItems')::numeric;
  SELECT sum((x->>'revenueSharePercent')::numeric) INTO v_share FROM jsonb_array_elements(v_report->'current'->'categoryBreakdown') x;
  ASSERT abs(v_share-100)<0.000001;
 END IF;
 ASSERT v_report->'current'->'retention'->'30d'->>'from'='2026-11-01';
 ASSERT v_report->'current'->'retention'->'30d'->>'to'='2026-11-30';
 ASSERT v_report->'current'->'retention'->'60d'->>'from'='2026-10-02';
 ASSERT (v_report->'current'->'retention'->'30d'->>'repeatCustomers')::bigint<=(v_report->'current'->'retention'->'30d'->>'customers')::bigint;
 ASSERT (v_report->'current'->'retention'->'60d'->>'repeatCustomers')::bigint<=(v_report->'current'->'retention'->'60d'->>'customers')::bigint;
 FOR v_campaign IN SELECT * FROM jsonb_array_elements(v_report->'current'->'topCampaigns') LOOP
  v_checked:=true;
  SELECT coalesce(sum(ci.valor_investido),0) INTO v_media FROM public.campanhas_investimentos ci
   WHERE ci.utm_campaign=v_campaign->>'label' AND ci.data_inicio<='2026-11-30' AND ci.data_fim>='2026-11-01';
  v_sales:=public.mkt_sales_summary('2026-11-01 00:00:00-03','2026-11-30 23:59:59.999999-03',NULL,v_campaign->>'label',NULL,NULL);
  ASSERT (v_campaign->>'mediaCost')::numeric=v_media;
  ASSERT (v_campaign->>'giftCost')::numeric=coalesce((v_sales->>'totalGiftCost')::numeric,0);
  v_cost:=v_media+coalesce((v_sales->>'totalGiftCost')::numeric,0);
  ASSERT (v_campaign->>'cost')::numeric=v_cost;
  v_revenue:=(v_campaign->>'revenue')::numeric; v_new:=(v_campaign->>'newCustomers')::numeric;
  IF v_cost=0 THEN ASSERT v_campaign->'roas'='null'::jsonb; ELSE ASSERT (v_campaign->>'roas')::numeric=v_revenue/v_cost; END IF;
  IF v_cost=0 OR v_new=0 THEN ASSERT v_campaign->'cac'='null'::jsonb; ELSE ASSERT (v_campaign->>'cac')::numeric=v_cost/v_new; END IF;
  IF v_campaign->'avgLtv'='null'::jsonb OR v_campaign->'cac'='null'::jsonb THEN
   ASSERT v_campaign->'ltvCac'='null'::jsonb;
  ELSE
   v_avg_ltv:=(v_campaign->>'avgLtv')::numeric;
   ASSERT abs((v_campaign->>'ltvCac')::numeric-v_avg_ltv/(v_campaign->>'cac')::numeric)<0.000001;
  END IF;
 END LOOP;
 ASSERT v_checked;
 v_report := public.mkt_ai_summary('2090-01-01','2090-01-01');
 ASSERT v_report->'current'->'categoryBreakdown'='[]'::jsonb;
 ASSERT v_report->'current'->'topNeighborhoods'='[]'::jsonb;
 ASSERT (v_report->'current'->'retention'->'30d'->>'customers')::bigint=0;
 ASSERT v_report->'current'->'retention'->'30d'->'avgDaysBetweenOrders'='null'::jsonb;
 ASSERT NOT (v_report->'current' ? 'customers');
 PERFORM set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000001"}',true);
 v_denied:=false;
 BEGIN PERFORM public.mkt_ai_summary('2026-12-12','2026-12-12'); EXCEPTION WHEN insufficient_privilege THEN v_denied:=true; END;
 ASSERT v_denied;
 ASSERT NOT has_function_privilege('anon','public.mkt_ai_summary(date,date,text,text,text,text,text)','EXECUTE');
 ASSERT has_function_privilege('authenticated','public.mkt_ai_summary(date,date,text,text,text,text,text)','EXECUTE');
 PERFORM set_config('request.jwt.claims',coalesce(v_claims,''),true);
END $tests$;