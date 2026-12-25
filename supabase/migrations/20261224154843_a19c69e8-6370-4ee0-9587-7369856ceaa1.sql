CREATE OR REPLACE FUNCTION public.mkt_upsell_summary(p_start timestamptz, p_end timestamptz, p_source text DEFAULT NULL, p_campaign text DEFAULT NULL, p_loc_field text DEFAULT NULL, p_loc_value text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public AS $$
BEGIN
IF NOT public.is_admin_or_super(auth.uid()) THEN RAISE EXCEPTION 'not allowed' USING ERRCODE='42501'; END IF;
RETURN (
WITH orders AS MATERIALIZED (
 SELECT o.id,o.itens,coalesce(o.valor_total,0) revenue FROM public.pedidos_sabor_delivery o
 WHERE o.data_criacao>=p_start AND o.data_criacao<=p_end AND o.status_atual IN ('delivered','completed')
 AND (p_source IS NULL OR o.utm_source=p_source) AND (p_campaign IS NULL OR o.utm_campaign=p_campaign)
 AND (p_loc_value IS NULL OR CASE p_loc_field WHEN 'cidade' THEN o.cidade WHEN 'bairro' THEN o.bairro END=p_loc_value)
), events AS MATERIALIZED (
 SELECT e.* FROM public.product_events e WHERE e.created_at>=p_start AND e.created_at<=p_end
 AND e.event_type IN ('cart_suggestion_view','cart_suggestion_click','cart_suggestion_add')
 AND (p_source IS NULL OR e.utm_source=p_source) AND (p_campaign IS NULL OR e.utm_campaign=p_campaign)
 AND (p_loc_value IS NULL OR (p_loc_field='cidade' AND e.cidade=p_loc_value) OR (p_loc_field='bairro' AND EXISTS (
 SELECT 1 FROM public.product_events pe JOIN public.pedidos_sabor_delivery po ON po.id::text=pe_item->>'order_id'
 CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(pe.items)='array' THEN pe.items ELSE '[]'::jsonb END) pe_item
 WHERE pe.event_type='purchase' AND pe.session_id IS NOT NULL AND pe.session_id=e.session_id AND po.bairro=p_loc_value)))
), lines AS (
 SELECT o.id,coalesce(nullif(i->>'menuItemId',''),nullif(i->>'id',''),'unknown') product_id,coalesce(i->>'name','Produto') name,
 coalesce(nullif(i->>'quantity','')::numeric,1) units,
 coalesce(nullif(i->>'subtotal','')::numeric,coalesce(nullif(i->>'price','')::numeric,0)*coalesce(nullif(i->>'quantity','')::numeric,1)) revenue
 FROM orders o CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(o.itens)='array' THEN o.itens ELSE '[]'::jsonb END) i
 WHERE i->>'source'='cart_suggestion' AND coalesce(i->>'isGift','false')<>'true' AND coalesce(i->>'category','')<>'brinde' AND nullif(i->>'giftProductId','') IS NULL
), product_counts AS (
 SELECT sid product_id,1::numeric views,0::numeric clicks,0::numeric adds,0::numeric units,0::numeric revenue,NULL::text name FROM events e CROSS JOIN LATERAL unnest(e.suggested_ids) sid WHERE e.event_type='cart_suggestion_view'
 UNION ALL SELECT product_id,0,CASE WHEN event_type='cart_suggestion_click' THEN 1 ELSE 0 END,CASE WHEN event_type='cart_suggestion_add' THEN 1 ELSE 0 END,0,0,product_name FROM events WHERE event_type<>'cart_suggestion_view'
 UNION ALL SELECT product_id,0,0,0,units,revenue,name FROM lines
), products AS (SELECT product_id id,coalesce(max(name),max(m.name),product_id) name,sum(views) views,sum(clicks) clicks,sum(adds) adds,sum(units) units,sum(revenue) revenue FROM product_counts c LEFT JOIN public.menu_items m ON m.id=c.product_id GROUP BY product_id), positions AS (
 SELECT position,count(*) FILTER(WHERE event_type='cart_suggestion_click') clicks,count(*) FILTER(WHERE event_type='cart_suggestion_add') adds FROM events WHERE position>0 AND event_type<>'cart_suggestion_view' GROUP BY position
)
SELECT jsonb_build_object('revenue',coalesce((SELECT sum(revenue) FROM lines),0),'upsellOrders',(SELECT count(DISTINCT id) FROM lines),'totalRevenue',coalesce((SELECT sum(revenue) FROM orders),0),'totalOrders',(SELECT count(*) FROM orders),
 'views',(SELECT count(*) FROM events WHERE event_type='cart_suggestion_view'),'clicks',(SELECT count(*) FROM events WHERE event_type='cart_suggestion_click'),'adds',(SELECT count(*) FROM events WHERE event_type='cart_suggestion_add'),
 'products',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY revenue DESC,units DESC,clicks DESC,id) FROM products p),'[]'::jsonb),'positions',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY position) FROM positions p),'[]'::jsonb))
);
END; $$;
REVOKE ALL ON FUNCTION public.mkt_upsell_summary(timestamptz,timestamptz,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mkt_upsell_summary(timestamptz,timestamptz,text,text,text,text) TO authenticated;