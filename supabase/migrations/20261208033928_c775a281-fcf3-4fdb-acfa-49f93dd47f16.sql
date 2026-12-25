DO $$
DECLARE
  v_ltv jsonb; v_heatmap jsonb; v_expected jsonb; v_count bigint; v_revenue numeric; v_customers bigint; v_unknown bigint;
BEGIN
  PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
  v_ltv := public.mkt_customer_ltv();
  WITH history AS (
    SELECT coalesce(p.valor_total,0) revenue,
      regexp_replace(regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g'), '^55([0-9]{10,11})$', '\1') phone_key
    FROM public.pedidos_sabor_delivery p
    WHERE p.data_criacao <= now() AND lower(coalesce(p.status_atual,'')) NOT IN ('cancelled','cancelado')
  )
  SELECT count(*) FILTER (WHERE phone_key<>''), coalesce(sum(revenue) FILTER (WHERE phone_key<>''),0),
    count(DISTINCT phone_key) FILTER (WHERE phone_key<>''),count(*) FILTER (WHERE phone_key='')
    INTO v_count,v_revenue,v_customers,v_unknown FROM history;
  ASSERT jsonb_array_length(v_ltv->'customers')=v_customers, 'LTV customer count mismatch';
  ASSERT (v_ltv->>'unidentifiedOrders')::bigint=v_unknown, 'Unidentified order count mismatch';
  ASSERT (SELECT coalesce(sum((r->>'orders')::bigint),0) FROM jsonb_array_elements(v_ltv->'customers') r)=v_count, 'LTV order count mismatch';
  ASSERT (SELECT coalesce(sum((r->>'ltv')::numeric),0) FROM jsonb_array_elements(v_ltv->'customers') r)=v_revenue, 'LTV revenue mismatch';
  ASSERT NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_ltv->'customers') r
    CROSS JOIN LATERAL (
      SELECT p.utm_source,p.utm_campaign,p.data_criacao FROM public.pedidos_sabor_delivery p
      WHERE regexp_replace(regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g'), '^55([0-9]{10,11})$', '\1')=r->>'phone'
        AND p.data_criacao<=now() AND lower(coalesce(p.status_atual,'')) NOT IN ('cancelled','cancelado')
      ORDER BY p.data_criacao,p.id LIMIT 1
    ) f
    WHERE r->>'source' IS DISTINCT FROM coalesce(nullif(btrim(f.utm_source),''),'Não informada')
       OR r->>'campaign' IS DISTINCT FROM coalesce(nullif(btrim(f.utm_campaign),''),'Não informada')
       OR (r->>'acquiredAt')::timestamptz IS DISTINCT FROM f.data_criacao
  ), 'First-order acquisition mismatch';
  v_heatmap := public.mkt_visits_heatmap('2026-11-01T03:00:00Z','2026-12-01T02:59:59.999Z','America/Sao_Paulo');
  WITH buckets AS (
    SELECT extract(dow FROM pe.created_at AT TIME ZONE 'America/Sao_Paulo')::integer d,
      extract(hour FROM pe.created_at AT TIME ZONE 'America/Sao_Paulo')::integer h,
      count(DISTINCT coalesce(pe.session_id,pe.id::text)) n
    FROM public.product_events pe
    WHERE pe.created_at BETWEEN '2026-11-01T03:00:00Z' AND '2026-12-01T02:59:59.999Z'
      AND pe.event_type IN ('visita_cardapio_nova','visita_cardapio_recorrente') GROUP BY 1,2
  ) SELECT coalesce(jsonb_agg(jsonb_build_object('dayOfWeek',d,'hour',h,'value',n) ORDER BY d,h),'[]'::jsonb) INTO v_expected FROM buckets;
  ASSERT v_heatmap=v_expected, 'Unique-session heatmap mismatch';
  ASSERT jsonb_array_length(v_heatmap)<=168, 'Heatmap exceeds 168 buckets';
  ASSERT NOT has_function_privilege('anon','public.mkt_customer_ltv()','EXECUTE'), 'Anonymous LTV access';
  ASSERT NOT has_function_privilege('anon','public.mkt_visits_heatmap(timestamptz,timestamptz,text)','EXECUTE'), 'Anonymous heatmap access';
  PERFORM set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000000"}',true);
  BEGIN
    PERFORM public.mkt_customer_ltv();
    RAISE EXCEPTION 'Common user unexpectedly accessed LTV';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.mkt_visits_heatmap('2026-11-01T03:00:00Z','2026-12-01T02:59:59.999Z');
    RAISE EXCEPTION 'Common user unexpectedly accessed heatmap';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claims','{}',true);
END;
$$;