CREATE OR REPLACE FUNCTION public.coupon_order_meets_minimum(p_discounted_subtotal numeric, p_discount numeric, p_minimum numeric)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT coalesce(p_discounted_subtotal,0)+coalesce(p_discount,0)+0.005 >= coalesce(p_minimum,0); $$;
REVOKE ALL ON FUNCTION public.coupon_order_meets_minimum(numeric,numeric,numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.coupon_order_meets_minimum(numeric,numeric,numeric) TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.redeem_relative_coupon_on_order()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.cupons; u public.users; validation jsonb;
BEGIN
 IF nullif(trim(NEW.cupom_desconto),'') IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO c FROM public.cupons WHERE upper(trim(nome))=upper(trim(NEW.cupom_desconto)) AND validade_apos_ultima_compra_dias IS NOT NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN NEW; END IF;
 IF auth.uid() IS NULL OR NEW.user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Faça login para utilizar este cupom'; END IF;
 validation := public.check_relative_coupon_for_user(c.id,auth.uid(),NEW.id);
 IF NOT coalesce((validation->>'eligible')::boolean,false) THEN
  RAISE EXCEPTION '%', CASE validation->>'reason' WHEN 'already_used' THEN 'Você já utilizou este cupom. Ele só pode ser usado uma vez.' WHEN 'no_previous_purchase' THEN 'Este cupom exige uma compra anterior.' WHEN 'expired' THEN 'O prazo deste cupom após sua última compra terminou.' ELSE 'Este cupom não está disponível para este pedido.' END;
 END IF;
 IF lower(trim(coalesce(NEW.status_atual,''))) IN ('cancelado','cancelada','cancelled','canceled') THEN RAISE EXCEPTION 'Não é possível aplicar este cupom em pedido cancelado'; END IF;
 IF NOT public.coupon_order_meets_minimum(NEW.subtotal,NEW.desconto,c.valor_minimo_pedido) THEN RAISE EXCEPTION 'Valor mínimo do cupom não atingido'; END IF;
 SELECT * INTO u FROM public.users WHERE user_id=auth.uid() OR id=auth.uid() ORDER BY (user_id=auth.uid()) DESC LIMIT 1;
 INSERT INTO public.coupon_lifetime_redemptions(coupon_code,phone_key,user_id,order_id) VALUES(upper(trim(c.nome)),public.whatsapp_phone_key(u.phone),auth.uid(),NEW.id);
 INSERT INTO public.cupons_usos(cupom_id,user_id,pedido_id) VALUES(c.id,u.id,NEW.id);
 UPDATE public.cupons SET usos=coalesce(usos,0)+1, ativo=CASE WHEN limite_uso IS NOT NULL AND coalesce(usos,0)+1>=limite_uso THEN false ELSE ativo END WHERE id=c.id;
 RETURN NEW;
END;
$$;