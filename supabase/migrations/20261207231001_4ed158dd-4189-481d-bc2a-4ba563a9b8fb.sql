CREATE OR REPLACE FUNCTION public.mkt_order_attribution(p_start timestamptz, p_end timestamptz, p_dimension text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public
AS $$
DECLARE v_result jsonb;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND NOT coalesce(public.is_admin_or_super(auth.uid()), false) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF p_start IS NULL OR p_end IS NULL OR p_start > p_end THEN
    RAISE EXCEPTION 'invalid period' USING ERRCODE = '22023';
  END IF;
  IF p_dimension IS NULL OR p_dimension NOT IN ('source','campaign','medium','content','term') THEN
    RAISE EXCEPTION 'invalid dimension' USING ERRCODE = '22023';
  END IF;
  IF p_dimension = 'campaign' THEN
    WITH selected AS MATERIALIZED (
      SELECT p.id, p.data_criacao, coalesce(p.valor_total,0) revenue,
        nullif(btrim(p.utm_campaign),'') label,
        regexp_replace(regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g'), '^55([0-9]{10,11})$', '\1') phone_key
      FROM public.pedidos_sabor_delivery p
      WHERE p.data_criacao BETWEEN p_start AND p_end
        AND lower(btrim(coalesce(p.status_atual,''))) NOT IN ('cancelled','canceled','cancelado','cancelada')
        AND nullif(btrim(p.utm_campaign),'') IS NOT NULL
    ), phones AS (SELECT DISTINCT s.phone_key FROM selected s WHERE s.phone_key <> ''),
    history AS (
      SELECT p.id, p.data_criacao, coalesce(p.valor_total,0) revenue,
        regexp_replace(regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g'), '^55([0-9]{10,11})$', '\1') phone_key
      FROM public.pedidos_sabor_delivery p
      WHERE p.data_criacao IS NOT NULL
        AND lower(btrim(coalesce(p.status_atual,''))) NOT IN ('cancelled','canceled','cancelado','cancelada')
    ), ranked AS (
      SELECT h.*, row_number() OVER (PARTITION BY h.phone_key ORDER BY h.data_criacao,h.id) position
      FROM history h JOIN phones ph ON ph.phone_key=h.phone_key
    ), customers AS (
      SELECT h.phone_key, max(h.id::text) FILTER (WHERE h.position=1) first_id, sum(h.revenue) lifetime
      FROM ranked h GROUP BY h.phone_key
    ), grouped AS (
      SELECT s.label, count(*) orders, sum(s.revenue) revenue,
        count(*) FILTER (WHERE c.first_id=s.id::text) new_customers,
        count(c.first_id) classified_orders,
        coalesce(sum(c.lifetime) FILTER (WHERE c.first_id=s.id::text),0) ltv_revenue
      FROM selected s LEFT JOIN customers c ON c.phone_key=s.phone_key GROUP BY s.label
    )
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'label',g.label,'orders',g.orders,'revenue',g.revenue,
      'newCustomers',g.new_customers,'classifiedOrders',g.classified_orders,
      'newCustomerPercent',CASE WHEN g.classified_orders>0 THEN g.new_customers::numeric/g.classified_orders*100 END,
      'predominantProfile',CASE WHEN g.classified_orders=0 THEN NULL WHEN g.new_customers::numeric/g.classified_orders>0.5 THEN 'Aquisição / CAC' ELSE 'Retenção / LTV' END,
      'ltvRevenue',g.ltv_revenue,'avgLtv',CASE WHEN g.new_customers>0 THEN g.ltv_revenue/g.new_customers END
    ) ORDER BY g.revenue DESC,g.label),'[]'::jsonb) INTO v_result FROM grouped g;
  ELSE
    WITH selected AS (
      SELECT CASE p_dimension
        WHEN 'source' THEN coalesce(nullif(btrim(p.utm_source),''),'(direto)')
        WHEN 'medium' THEN nullif(btrim(p.utm_medium),'')
        WHEN 'content' THEN nullif(btrim(p.utm_content),'')
        WHEN 'term' THEN nullif(btrim(p.utm_term),'') END label,
        coalesce(p.valor_total,0) revenue
      FROM public.pedidos_sabor_delivery p
      WHERE p.data_criacao BETWEEN p_start AND p_end
        AND lower(btrim(coalesce(p.status_atual,''))) NOT IN ('cancelled','canceled','cancelado','cancelada')
    ), grouped AS (
      SELECT s.label,count(*) orders,sum(s.revenue) revenue FROM selected s WHERE s.label IS NOT NULL GROUP BY s.label
    )
    SELECT coalesce(jsonb_agg(jsonb_build_object('label',g.label,'orders',g.orders,'revenue',g.revenue) ORDER BY g.revenue DESC,g.label),'[]'::jsonb)
      INTO v_result FROM grouped g;
  END IF;
  RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.mkt_order_attribution(timestamptz,timestamptz,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mkt_order_attribution(timestamptz,timestamptz,text) TO authenticated,service_role;