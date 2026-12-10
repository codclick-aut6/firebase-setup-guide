CREATE OR REPLACE FUNCTION public.check_relative_coupon_for_user(p_coupon_id uuid, p_user_id uuid, p_exclude_order uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  c public.cupons;
  u public.users;
  v_last_purchase timestamptz;
  v_used boolean;
  v_phone text;
  v_result jsonb;
BEGIN
  SELECT * INTO c FROM public.cupons WHERE id = p_coupon_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'unavailable');
  END IF;

  IF c.validade_apos_ultima_compra_dias IS NULL THEN
    RETURN jsonb_build_object('eligible', true, 'reason', 'eligible');
  END IF;

  IF p_user_id IS NULL THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'login_required');
  END IF;

  SELECT * INTO u FROM public.users WHERE user_id = p_user_id OR id = p_user_id ORDER BY (user_id = p_user_id) DESC LIMIT 1;
  IF NOT FOUND OR nullif(public.whatsapp_phone_key(u.phone), '') IS NULL THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'validation_error');
  END IF;

  v_phone := public.whatsapp_phone_key(u.phone);

  SELECT
    EXISTS(
      SELECT 1 FROM public.coupon_lifetime_redemptions r
      WHERE r.coupon_code = upper(trim(c.nome))
        AND (r.phone_key = v_phone OR r.user_id = p_user_id)
    )
    OR EXISTS(
      SELECT 1 FROM public.cupons_usos r
      JOIN public.users ru ON ru.id = r.user_id
      JOIN public.cupons rc ON rc.id = r.cupom_id
      WHERE upper(trim(rc.nome)) = upper(trim(c.nome))
        AND (r.user_id = u.id OR public.whatsapp_phone_key(ru.phone) = v_phone)
    )
    OR EXISTS(
      SELECT 1 FROM public.pedidos_sabor_delivery p
      WHERE p.id IS DISTINCT FROM p_exclude_order
        AND upper(trim(p.cupom_desconto)) = upper(trim(c.nome))
        AND (p.user_id = p_user_id OR public.whatsapp_phone_key(p.telefone_cliente) = v_phone)
    )
  INTO v_used;

  SELECT max(coalesce(p.data_criacao, p.criado_em)) INTO v_last_purchase
  FROM public.pedidos_sabor_delivery p
  WHERE p.id IS DISTINCT FROM p_exclude_order
    AND coalesce(p.valor_total, 0) > 0
    AND lower(trim(coalesce(p.status_atual, ''))) NOT IN ('cancelado','cancelada','cancelled','canceled')
    AND (
      p.user_id = p_user_id
      OR (u.firebase_id IS NOT NULL AND p.firebase_id = u.firebase_id)
      OR public.whatsapp_phone_key(p.telefone_cliente) = v_phone
    );

  v_result := public.coupon_purchase_window(v_last_purchase, v_used, c.validade_apos_ultima_compra_dias, now());

  IF NOT coalesce(c.ativo, false)
     OR (now() AT TIME ZONE 'America/Sao_Paulo')::date NOT BETWEEN c.data_inicio AND c.data_fim THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'unavailable');
  END IF;

  IF c.limite_uso IS NOT NULL AND coalesce(c.usos, 0) >= c.limite_uso THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'unavailable');
  END IF;

  RETURN v_result;
END;
$function$;