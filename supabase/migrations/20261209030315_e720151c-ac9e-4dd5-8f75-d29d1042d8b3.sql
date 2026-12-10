DO $$
DECLARE v_summary jsonb; v_page jsonb; v_total integer; v_seen text[] := ARRAY[]::text[]; v_phone text; v_index integer; v_rows integer; v_avg numeric; v_profile jsonb; v_expected integer; v_abandoned jsonb; v_denied boolean;
BEGIN
 PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
 v_summary := public.mkt_customer_ltv(NULL,NULL,NULL,NULL,'all','','ltv',0,false,'America/Sao_Paulo');
 IF jsonb_array_length(v_summary->'customers')<>0 THEN RAISE EXCEPTION 'summary downloaded clients'; END IF;
 SELECT count(DISTINCT regexp_replace(regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g'),'^55([0-9]{10,11})$','\1')),coalesce(sum(coalesce(p.valor_total,0)),0) INTO v_rows,v_avg
 FROM public.pedidos_sabor_delivery p WHERE p.data_criacao<=now() AND lower(coalesce(p.status_atual,'')) NOT IN ('cancelled','cancelado') AND regexp_replace(coalesce(p.telefone_cliente,''),'[^0-9]','','g')<>'';
 v_total := (v_summary->'summary'->>'total')::integer;
 IF v_rows<>v_total THEN RAISE EXCEPTION 'customer total mismatch'; END IF;
 IF v_total>0 AND abs(v_avg/v_total-(v_summary->'summary'->>'avgLtv')::numeric)>0.00001 THEN RAISE EXCEPTION 'LTV mismatch'; END IF;
 FOR v_index IN 0..greatest(0,ceil(v_total::numeric/50)::integer-1) LOOP
  v_page := public.mkt_customer_ltv(NULL,NULL,NULL,NULL,'all','','ltv',v_index,true,'America/Sao_Paulo');
  IF jsonb_array_length(v_page->'customers')<>least(50,greatest(0,v_total-v_index*50)) THEN RAISE EXCEPTION 'page size mismatch'; END IF;
  IF v_page->'summary'<>v_summary->'summary' THEN RAISE EXCEPTION 'page altered totals'; END IF;
  FOR v_phone IN SELECT c->>'phone' FROM jsonb_array_elements(v_page->'customers') c LOOP
   IF v_phone=ANY(v_seen) THEN RAISE EXCEPTION 'duplicate client across pages'; END IF;
   v_seen:=array_append(v_seen,v_phone);
  END LOOP;
 END LOOP;
 IF cardinality(v_seen)<>v_total THEN RAISE EXCEPTION 'incomplete pagination'; END IF;
 v_page := public.mkt_customer_ltv(NULL,NULL,NULL,NULL,'all','name_that_does_not_exist_948372','ltv',0,true,'America/Sao_Paulo');
 IF (v_page->'summary'->>'total')::integer<>0 OR jsonb_array_length(v_page->'customers')<>0 THEN RAISE EXCEPTION 'search filtering failed'; END IF;
 v_profile := public.mkt_buyer_profile('2026-01-01','2026-12-10');
 SELECT count(*) INTO v_expected FROM public.pedidos_sabor_delivery p WHERE p.data_criacao BETWEEN '2026-01-01' AND '2026-12-10' AND p.status_atual IS NOT NULL AND p.status_atual NOT IN ('cancelled','cancelado');
 IF (v_profile->'customer'->'novos'->>'orders')::integer+(v_profile->'customer'->'recorrentes'->>'orders')::integer+(v_profile->>'unclassifiedOrders')::integer<>v_expected THEN RAISE EXCEPTION 'buyer profile mismatch'; END IF;
 v_abandoned := public.mkt_abandoned_cart_summary('2026-01-01','2026-12-10');
 IF abs((v_abandoned->>'lostRevenue')::numeric-(v_abandoned->>'abandonedCount')::numeric*(v_abandoned->>'avgAbandonedTicket')::numeric)>0.00001 THEN RAISE EXCEPTION 'abandoned ticket mismatch'; END IF;
 IF has_function_privilege('anon','public.mkt_buyer_profile(timestamptz,timestamptz,text,text,text,text)','EXECUTE') OR has_function_privilege('anon','public.mkt_abandoned_cart_summary(timestamptz,timestamptz,text,text)','EXECUTE') OR has_function_privilege('anon','public.mkt_customer_ltv(timestamptz,timestamptz,text,text,text,text,text,integer,boolean,text)','EXECUTE') THEN RAISE EXCEPTION 'anonymous access allowed'; END IF;
 PERFORM set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000001"}',true);
 v_denied:=false;
 BEGIN PERFORM public.mkt_buyer_profile('2026-01-01','2026-12-10'); EXCEPTION WHEN insufficient_privilege THEN v_denied:=true; END;
 IF NOT v_denied THEN RAISE EXCEPTION 'common user can read profile'; END IF;
 v_denied:=false;
 BEGIN PERFORM public.mkt_abandoned_cart_summary('2026-01-01','2026-12-10'); EXCEPTION WHEN insufficient_privilege THEN v_denied:=true; END;
 IF NOT v_denied THEN RAISE EXCEPTION 'common user can read abandonment'; END IF;
 v_denied:=false;
 BEGIN PERFORM public.mkt_customer_ltv(NULL,NULL,NULL,NULL,'all','','ltv',0,false,'America/Sao_Paulo'); EXCEPTION WHEN insufficient_privilege THEN v_denied:=true; END;
 IF NOT v_denied THEN RAISE EXCEPTION 'common user can read clients'; END IF;
END $$;