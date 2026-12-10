DO $$
DECLARE
  v_dimension text; v_data jsonb; v_orders bigint; v_revenue numeric; v_groups bigint;
  v_expected_orders bigint; v_expected_revenue numeric; v_expected_groups bigint;
  v_campaign jsonb; v_new bigint; v_classified bigint; v_ltv numeric; v_denied boolean := false;
BEGIN
  PERFORM set_config('request.jwt.claims','{"role":"authenticated"}',true);
  BEGIN
    PERFORM public.mkt_order_attribution('2026-01-01','2026-12-31 23:59:59.999+00','source');
  EXCEPTION WHEN insufficient_privilege THEN v_denied := true;
  END;
  IF NOT v_denied THEN RAISE EXCEPTION 'ordinary account must be denied'; END IF;
  PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
  FOREACH v_dimension IN ARRAY ARRAY['source','campaign','medium','content','term'] LOOP
    v_data := public.mkt_order_attribution('2026-01-01','2026-12-31 23:59:59.999+00',v_dimension);
    SELECT coalesce(sum((r->>'orders')::bigint),0),coalesce(sum((r->>'revenue')::numeric),0),count(*)
      INTO v_orders,v_revenue,v_groups FROM jsonb_array_elements(v_data) r;
    WITH raw AS (
      SELECT coalesce(p.valor_total,0) revenue,
        CASE v_dimension
          WHEN 'source' THEN coalesce(nullif(btrim(p.utm_source),''),'(direto)')
          WHEN 'campaign' THEN nullif(btrim(p.utm_campaign),'')
          WHEN 'medium' THEN nullif(btrim(p.utm_medium),'')
          WHEN 'content' THEN nullif(btrim(p.utm_content),'')
          WHEN 'term' THEN nullif(btrim(p.utm_term),'') END label
      FROM public.pedidos_sabor_delivery p
      WHERE p.data_criacao BETWEEN '2026-01-01' AND '2026-12-31 23:59:59.999+00'
        AND lower(btrim(coalesce(p.status_atual,''))) NOT IN ('cancelled','canceled','cancelado','cancelada')
    ) SELECT count(*),coalesce(sum(revenue),0),count(DISTINCT label)
      INTO v_expected_orders,v_expected_revenue,v_expected_groups FROM raw WHERE label IS NOT NULL;
    IF v_orders<>v_expected_orders OR v_revenue<>v_expected_revenue OR v_groups<>v_expected_groups THEN
      RAISE EXCEPTION 'attribution mismatch for %: orders %, expected %, groups %, expected %',v_dimension,v_orders,v_expected_orders,v_groups,v_expected_groups;
    END IF;
  END LOOP;
  v_data := public.mkt_order_attribution('2026-11-01','2026-11-30 23:59:59.999+00','campaign');
  FOR v_campaign IN SELECT value FROM jsonb_array_elements(v_data) LOOP
    WITH history AS (
      SELECT p.id,p.data_criacao,coalesce(p.valor_total,0) revenue,btrim(p.utm_campaign) campaign,
        regexp_replace(regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g'),'^55([0-9]{10,11})$','\1') phone_key
      FROM public.pedidos_sabor_delivery p WHERE p.data_criacao IS NOT NULL
        AND lower(btrim(coalesce(p.status_atual,''))) NOT IN ('cancelled','canceled','cancelado','cancelada')
    ), selected AS (
      SELECT h.*,h.phone_key<>'' AND h.id=(SELECT h2.id FROM history h2 WHERE h2.phone_key=h.phone_key ORDER BY h2.data_criacao,h2.id LIMIT 1) is_new
      FROM history h WHERE h.data_criacao BETWEEN '2026-11-01' AND '2026-11-30 23:59:59.999+00' AND h.campaign=v_campaign->>'label'
    ) SELECT count(*) FILTER (WHERE s.is_new),count(*) FILTER (WHERE s.phone_key<>''),
        coalesce(sum((SELECT sum(h.revenue) FROM history h WHERE h.phone_key=s.phone_key)) FILTER (WHERE s.is_new),0)
      INTO v_new,v_classified,v_ltv FROM selected s;
    IF v_new<>(v_campaign->>'newCustomers')::bigint OR v_classified<>(v_campaign->>'classifiedOrders')::bigint OR v_ltv<>(v_campaign->>'ltvRevenue')::numeric THEN
      RAISE EXCEPTION 'campaign historical classification or LTV mismatch';
    END IF;
  END LOOP;
END;
$$;