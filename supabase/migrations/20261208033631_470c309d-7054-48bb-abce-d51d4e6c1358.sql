CREATE OR REPLACE FUNCTION public.mkt_customer_ltv()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public
AS $$
DECLARE v_result jsonb;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND NOT coalesce(public.is_admin_or_super(auth.uid()), false) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  WITH history AS MATERIALIZED (
    SELECT p.id, p.data_criacao, coalesce(p.valor_total,0) revenue,
      regexp_replace(regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g'), '^55([0-9]{10,11})$', '\1') phone_key,
      nullif(btrim(p.nome_cliente),'') customer_name, nullif(btrim(p.user_email),'') email,
      coalesce(nullif(btrim(p.utm_source),''),'Não informada') source,
      coalesce(nullif(btrim(p.utm_campaign),''),'Não informada') campaign
    FROM public.pedidos_sabor_delivery p
    WHERE p.data_criacao <= now()
      AND lower(coalesce(p.status_atual,'')) NOT IN ('cancelled','cancelado')
  ), grouped AS (
    SELECT h.phone_key,
      coalesce((array_agg(h.customer_name ORDER BY h.data_criacao DESC,h.id DESC) FILTER (WHERE h.customer_name IS NOT NULL))[1],'Sem nome') name,
      coalesce((array_agg(h.email ORDER BY h.data_criacao DESC,h.id DESC) FILTER (WHERE h.email IS NOT NULL))[1],'') email,
      (array_agg(h.source ORDER BY h.data_criacao,h.id))[1] source,
      (array_agg(h.campaign ORDER BY h.data_criacao,h.id))[1] campaign,
      min(h.data_criacao) acquired_at, max(h.data_criacao) last_order_at,
      count(*) orders, sum(h.revenue) ltv
    FROM history h WHERE h.phone_key <> '' GROUP BY h.phone_key
  )
  SELECT jsonb_build_object('customers',coalesce((SELECT jsonb_agg(jsonb_build_object(
    'phone',g.phone_key,'name',g.name,'email',g.email,'source',g.source,'campaign',g.campaign,
    'acquiredAt',g.acquired_at,'lastOrderAt',g.last_order_at,'orders',g.orders,'ltv',g.ltv
  ) ORDER BY g.acquired_at,g.phone_key) FROM grouped g),'[]'::jsonb),
    'unidentifiedOrders',(SELECT count(*) FROM history h WHERE h.phone_key='')) INTO v_result;
  RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.mkt_customer_ltv() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mkt_customer_ltv() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mkt_visits_heatmap(p_start timestamptz, p_end timestamptz, p_timezone text DEFAULT 'America/Sao_Paulo')
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public
AS $$
DECLARE v_result jsonb;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND NOT coalesce(public.is_admin_or_super(auth.uid()), false) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF p_start IS NULL OR p_end IS NULL OR p_start > p_end THEN
    RAISE EXCEPTION 'invalid period' USING ERRCODE = '22023';
  END IF;
  IF p_timezone IS NULL OR NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=p_timezone) THEN
    RAISE EXCEPTION 'invalid timezone' USING ERRCODE = '22023';
  END IF;
  WITH grouped AS (
    SELECT extract(dow FROM pe.created_at AT TIME ZONE p_timezone)::integer day_of_week,
      extract(hour FROM pe.created_at AT TIME ZONE p_timezone)::integer hour_bucket,
      count(DISTINCT coalesce(pe.session_id,pe.id::text)) value
    FROM public.product_events pe
    WHERE pe.created_at BETWEEN p_start AND p_end
      AND pe.event_type IN ('visita_cardapio_nova','visita_cardapio_recorrente')
    GROUP BY 1,2
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('dayOfWeek',g.day_of_week,'hour',g.hour_bucket,'value',g.value)
    ORDER BY g.day_of_week,g.hour_bucket),'[]'::jsonb) INTO v_result FROM grouped g;
  RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.mkt_visits_heatmap(timestamptz,timestamptz,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mkt_visits_heatmap(timestamptz,timestamptz,text) TO authenticated, service_role;