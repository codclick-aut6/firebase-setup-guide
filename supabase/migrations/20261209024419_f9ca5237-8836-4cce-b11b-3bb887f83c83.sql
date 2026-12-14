CREATE OR REPLACE FUNCTION public.mkt_abandoned_cart_summary(p_start timestamptz, p_end timestamptz, p_source text DEFAULT NULL, p_campaign text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public AS $$
DECLARE v_result jsonb;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' AND NOT coalesce(public.is_admin_or_super(auth.uid()),false) THEN RAISE EXCEPTION 'not allowed' USING ERRCODE='42501'; END IF;
 IF p_start IS NULL OR p_end IS NULL OR p_start>p_end THEN RAISE EXCEPTION 'invalid period' USING ERRCODE='22023'; END IF;
 WITH base AS MATERIALIZED (
  SELECT pe.*, CASE WHEN nullif(pe.session_id,'') IS NOT NULL THEN 'session:'||pe.session_id ELSE 'visitor:'||pe.visitor_id END cart_key,
   (pe.product_id='cart' OR jsonb_typeof(pe.items)='array') snapshot
  FROM public.product_events pe WHERE pe.event_type='abandoned_cart' AND pe.created_at BETWEEN p_start AND p_end
   AND (nullif(pe.session_id,'') IS NOT NULL OR nullif(pe.visitor_id,'') IS NOT NULL)
   AND (p_source IS NULL OR pe.utm_source=p_source) AND (p_campaign IS NULL OR pe.utm_campaign=p_campaign)
 ), latest AS (
  SELECT DISTINCT ON (b.cart_key) b.* FROM base b ORDER BY b.cart_key,b.created_at DESC,b.id DESC
 ), unrecovered AS (
  SELECT l.* FROM latest l WHERE NOT EXISTS (
   SELECT 1 FROM base b JOIN public.product_events purchase ON purchase.event_type='purchase'
    AND purchase.created_at>=l.created_at
    AND ((nullif(b.session_id,'') IS NOT NULL AND purchase.session_id=b.session_id)
     OR (nullif(b.visitor_id,'') IS NOT NULL AND purchase.visitor_id=b.visitor_id))
   WHERE b.cart_key=l.cart_key
  )
 ), values_by_cart AS (
  SELECT u.cart_key, CASE WHEN u.snapshot THEN greatest(coalesce(u.price,0),0) ELSE coalesce((
   SELECT sum(greatest(coalesce(lp.price,0),0)*greatest(coalesce(lp.quantity,1),0)) FROM (
    SELECT DISTINCT ON (b.product_id) b.price,b.quantity FROM base b
    WHERE b.cart_key=u.cart_key AND NOT coalesce(b.snapshot,false) AND nullif(b.product_id,'') IS NOT NULL
     AND NOT EXISTS(SELECT 1 FROM base reset WHERE reset.cart_key=b.cart_key AND reset.snapshot AND (reset.created_at,reset.id)>(b.created_at,b.id))
    ORDER BY b.product_id,b.created_at DESC,b.id DESC
   ) lp
  ),0) END cart_value FROM unrecovered u
 ), totals AS (SELECT count(*) n,coalesce(sum(v.cart_value),0) revenue FROM values_by_cart v WHERE v.cart_value>0)
 SELECT jsonb_build_object('lostRevenue',t.revenue,'abandonedCount',t.n,'avgAbandonedTicket',CASE WHEN t.n>0 THEN t.revenue/t.n ELSE 0 END) INTO v_result FROM totals t;
 RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.mkt_abandoned_cart_summary(timestamptz,timestamptz,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mkt_abandoned_cart_summary(timestamptz,timestamptz,text,text) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.mkt_buyer_profile(p_start timestamptz,p_end timestamptz,p_source text DEFAULT NULL,p_campaign text DEFAULT NULL,p_loc_field text DEFAULT NULL,p_loc_value text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public AS $$
DECLARE v_result jsonb;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' AND NOT coalesce(public.is_admin_or_super(auth.uid()),false) THEN RAISE EXCEPTION 'not allowed' USING ERRCODE='42501'; END IF;
 IF p_start IS NULL OR p_end IS NULL OR p_start>p_end THEN RAISE EXCEPTION 'invalid period' USING ERRCODE='22023'; END IF;
 WITH history AS MATERIALIZED (
  SELECT p.*,regexp_replace(regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g'),'^55([0-9]{10,11})$','\1') phone_key
  FROM public.pedidos_sabor_delivery p WHERE p.data_criacao<=p_end AND p.status_atual IS NOT NULL AND p.status_atual NOT IN ('cancelled','cancelado')
 ), first_orders AS (
  SELECT DISTINCT ON (h.phone_key) h.phone_key,h.id FROM history h WHERE h.phone_key<>'' ORDER BY h.phone_key,h.data_criacao,h.id
 ), selected AS MATERIALIZED (
  SELECT h.id,coalesce(h.valor_total,0) revenue,CASE WHEN f.id IS NULL THEN NULL WHEN f.id=h.id THEN 'novos' ELSE 'recorrentes' END kind
  FROM history h LEFT JOIN first_orders f ON f.phone_key=h.phone_key
  WHERE h.data_criacao>=p_start AND (p_source IS NULL OR h.utm_source=p_source) AND (p_campaign IS NULL OR h.utm_campaign=p_campaign)
   AND (p_loc_value IS NULL OR (p_loc_field='cidade' AND h.cidade=p_loc_value) OR (p_loc_field='bairro' AND h.bairro=p_loc_value))
 ), purchases AS MATERIALIZED (
  SELECT pe.*,ids.order_id,ids.id_count,ids.has_explicit,
   CASE WHEN ids.id_count=1 THEN 'order:'||ids.order_id ELSE 'session:'||jsonb_build_array(pe.visitor_id,pe.session_id)::text END dedup_key
  FROM public.product_events pe CROSS JOIN LATERAL (
   SELECT min(i->>'order_id') FILTER(WHERE jsonb_typeof(i->'order_id')='string' AND i->>'order_id'<>'') order_id,
    count(DISTINCT i->>'order_id') FILTER(WHERE jsonb_typeof(i->'order_id')='string' AND i->>'order_id'<>'') id_count,
    coalesce(bool_or(coalesce(i->'order_id','null'::jsonb) NOT IN ('null'::jsonb,'false'::jsonb,'0'::jsonb,'""'::jsonb)),false) has_explicit
   FROM jsonb_array_elements(CASE WHEN jsonb_typeof(pe.items)='array' THEN pe.items ELSE '[]'::jsonb END) i
  ) ids
  WHERE pe.event_type='purchase' AND pe.created_at BETWEEN p_start AND p_end
   AND (p_source IS NULL OR pe.utm_source=p_source) AND (p_campaign IS NULL OR pe.utm_campaign=p_campaign)
   AND (p_loc_value IS NULL OR p_loc_field<>'cidade' OR pe.cidade=p_loc_value)
   AND (p_loc_field IS DISTINCT FROM 'bairro' OR p_loc_value IS NULL OR ids.has_explicit)
 ), eligible AS (
  SELECT pe.*,s.id linked_id,coalesce(s.kind,'naoIdentificados') kind,
   CASE WHEN s.id IS NOT NULL THEN s.revenue ELSE coalesce(pe.price,(SELECT coalesce(sum(coalesce((i->>'price')::numeric,0)*coalesce((i->>'quantity')::numeric,1)),0) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(pe.items)='array' THEN pe.items ELSE '[]'::jsonb END) i)) END revenue,
   CASE WHEN EXISTS(SELECT 1 FROM public.product_events v WHERE v.visitor_id=pe.visitor_id AND nullif(v.session_id,'') IS NOT NULL AND v.session_id<>pe.session_id AND v.event_type IN ('visita_cardapio_nova','visita_cardapio_recorrente') AND v.created_at<pe.created_at) THEN 'retorno' ELSE 'primeiraVisita' END branch
  FROM purchases pe LEFT JOIN selected s ON s.id::text=pe.order_id AND pe.id_count=1
  WHERE nullif(pe.visitor_id,'') IS NOT NULL AND nullif(pe.session_id,'') IS NOT NULL
   AND ((pe.id_count=1 AND s.id IS NOT NULL) OR (pe.id_count=0 AND NOT pe.has_explicit AND NOT EXISTS(SELECT 1 FROM purchases linked WHERE linked.visitor_id=pe.visitor_id AND linked.session_id=pe.session_id AND linked.id_count=1)))
   AND EXISTS(SELECT 1 FROM public.product_events v WHERE v.visitor_id=pe.visitor_id AND v.session_id=pe.session_id AND v.event_type IN ('visita_cardapio_nova','visita_cardapio_recorrente') AND v.created_at<=pe.created_at)
 ), journey AS MATERIALIZED (
  SELECT DISTINCT ON (e.dedup_key) e.* FROM eligible e ORDER BY e.dedup_key,e.created_at,e.id
 ), customer_totals AS (
  SELECT k.kind,jsonb_build_object('orders',count(s.id),'revenue',coalesce(sum(s.revenue),0)) segment FROM (VALUES('novos'),('recorrentes')) k(kind) LEFT JOIN selected s ON s.kind=k.kind GROUP BY k.kind
 ), journey_totals AS (
  SELECT b.branch,jsonb_build_object('orders',count(j.id),'revenue',coalesce(sum(j.revenue),0),
   'novos',jsonb_build_object('orders',count(j.id) FILTER(WHERE j.kind='novos'),'revenue',coalesce(sum(j.revenue) FILTER(WHERE j.kind='novos'),0)),
   'recorrentes',jsonb_build_object('orders',count(j.id) FILTER(WHERE j.kind='recorrentes'),'revenue',coalesce(sum(j.revenue) FILTER(WHERE j.kind='recorrentes'),0)),
   'naoIdentificados',jsonb_build_object('orders',count(j.id) FILTER(WHERE j.kind='naoIdentificados'),'revenue',coalesce(sum(j.revenue) FILTER(WHERE j.kind='naoIdentificados'),0))) segment
  FROM (VALUES('primeiraVisita'),('retorno')) b(branch) LEFT JOIN journey j ON j.branch=b.branch GROUP BY b.branch
 )
 SELECT jsonb_build_object('customer',(SELECT jsonb_object_agg(c.kind,c.segment) FROM customer_totals c),'journey',(SELECT jsonb_object_agg(j.branch,j.segment) FROM journey_totals j),
 'unclassifiedOrders',(SELECT count(*) FROM selected s WHERE s.kind IS NULL),'unlinkedOrders',(SELECT count(*) FROM selected s WHERE NOT EXISTS(SELECT 1 FROM journey j WHERE j.linked_id=s.id))) INTO v_result;
 RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.mkt_buyer_profile(timestamptz,timestamptz,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mkt_buyer_profile(timestamptz,timestamptz,text,text,text,text) TO authenticated,service_role;

DROP FUNCTION public.mkt_customer_ltv();
CREATE FUNCTION public.mkt_customer_ltv(p_start timestamptz,p_end timestamptz,p_source text,p_campaign text,p_status text,p_search text,p_sort text,p_page integer,p_include_rows boolean,p_timezone text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public AS $$
DECLARE v_result jsonb;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' AND NOT coalesce(public.is_admin_or_super(auth.uid()),false) THEN RAISE EXCEPTION 'not allowed' USING ERRCODE='42501'; END IF;
 IF p_page IS NULL OR p_page<0 OR p_page>1000000 OR p_status NOT IN ('all','active','risk','inactive') OR p_sort NOT IN ('ltv','orders','recent','oldest') OR (p_start IS NOT NULL AND p_end IS NOT NULL AND p_start>p_end) THEN RAISE EXCEPTION 'invalid filters' USING ERRCODE='22023'; END IF;
 IF p_timezone IS NULL OR NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=p_timezone) THEN RAISE EXCEPTION 'invalid timezone' USING ERRCODE='22023'; END IF;
 WITH history AS MATERIALIZED (
  SELECT p.id,p.data_criacao,coalesce(p.valor_total,0) revenue,
   regexp_replace(regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g'),'^55([0-9]{10,11})$','\1') phone_key,
   nullif(btrim(p.nome_cliente),'') customer_name,nullif(btrim(p.user_email),'') email,
   coalesce(nullif(btrim(p.utm_source),''),'Não informada') source,coalesce(nullif(btrim(p.utm_campaign),''),'Não informada') campaign
  FROM public.pedidos_sabor_delivery p WHERE p.data_criacao<=now() AND lower(coalesce(p.status_atual,'')) NOT IN ('cancelled','cancelado')
 ), grouped AS MATERIALIZED (
  SELECT h.phone_key,coalesce((array_agg(h.customer_name ORDER BY h.data_criacao DESC,h.id DESC) FILTER(WHERE h.customer_name IS NOT NULL))[1],'Sem nome') name,
   coalesce((array_agg(h.email ORDER BY h.data_criacao DESC,h.id DESC) FILTER(WHERE h.email IS NOT NULL))[1],'') email,
   (array_agg(h.source ORDER BY h.data_criacao,h.id))[1] source,(array_agg(h.campaign ORDER BY h.data_criacao,h.id))[1] campaign,
   min(h.data_criacao) acquired_at,max(h.data_criacao) last_order_at,count(*) orders,sum(h.revenue) ltv
  FROM history h WHERE h.phone_key<>'' GROUP BY h.phone_key
 ), with_status AS (
  SELECT g.*,CASE WHEN (now() AT TIME ZONE p_timezone)::date-(g.last_order_at AT TIME ZONE p_timezone)::date<=30 THEN 'active' WHEN (now() AT TIME ZONE p_timezone)::date-(g.last_order_at AT TIME ZONE p_timezone)::date<=60 THEN 'risk' ELSE 'inactive' END status FROM grouped g
 ), filtered AS MATERIALIZED (
  SELECT g.* FROM with_status g WHERE (p_start IS NULL OR g.acquired_at>=p_start) AND (p_end IS NULL OR g.acquired_at<=p_end)
   AND (p_source IS NULL OR g.source=p_source) AND (p_campaign IS NULL OR g.campaign=p_campaign) AND (p_status='all' OR g.status=p_status)
   AND (coalesce(btrim(p_search),'')='' OR position(lower(btrim(p_search)) IN lower(g.name))>0 OR (regexp_replace(coalesce(p_search,''),'[^0-9]','','g')<>'' AND position(regexp_replace(regexp_replace(p_search,'[^0-9]','','g'),'^55([0-9]{10,11})$','\1') IN g.phone_key)>0))
 ), page_rows AS (
  SELECT g.* FROM filtered g WHERE p_include_rows ORDER BY CASE WHEN p_sort='ltv' THEN g.ltv END DESC,CASE WHEN p_sort='orders' THEN g.orders END DESC,CASE WHEN p_sort='recent' THEN g.last_order_at END DESC,CASE WHEN p_sort='oldest' THEN g.last_order_at END ASC,g.phone_key LIMIT 50 OFFSET p_page*50
 ), stats AS (
  SELECT count(*) total,coalesce(avg(g.ltv),0) avg_ltv,CASE WHEN count(*)>0 THEN count(*) FILTER(WHERE g.orders>=2)::numeric/count(*)*100 ELSE 0 END repeat_rate,
   count(*) FILTER(WHERE g.status='active') active,count(*) FILTER(WHERE g.status='risk') risk,count(*) FILTER(WHERE g.status='inactive') inactive FROM filtered g
 )
 SELECT jsonb_build_object('customers',coalesce((SELECT jsonb_agg(jsonb_build_object('phone',g.phone_key,'name',g.name,'email',g.email,'source',g.source,'campaign',g.campaign,'acquiredAt',g.acquired_at,'lastOrderAt',g.last_order_at,'orders',g.orders,'ltv',g.ltv)) FROM page_rows g),'[]'::jsonb),
  'summary',(SELECT jsonb_build_object('total',s.total,'avgLtv',s.avg_ltv,'repeatRate',s.repeat_rate,'active',s.active,'risk',s.risk,'inactive',s.inactive) FROM stats s),
  'sources',(SELECT coalesce(jsonb_agg(x.source ORDER BY x.source),'[]'::jsonb) FROM (SELECT DISTINCT g.source FROM grouped g) x),
  'campaigns',(SELECT coalesce(jsonb_agg(x.campaign ORDER BY x.campaign),'[]'::jsonb) FROM (SELECT DISTINCT g.campaign FROM grouped g) x),
  'unidentifiedOrders',(SELECT count(*) FROM history h WHERE h.phone_key='')) INTO v_result;
 RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.mkt_customer_ltv(timestamptz,timestamptz,text,text,text,text,text,integer,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mkt_customer_ltv(timestamptz,timestamptz,text,text,text,text,text,integer,boolean,text) TO authenticated,service_role;