
----------------------------------------------------
**V.2.7.1** - codclick-aut6/firebase-setup-guide - 01/12/2026**
----------------------------------------------------
- Criada a regra de "Cupom válido a partir de x dias da última compra".
- Útil para casos onde possamos forçar uma recompra dentro de um prazo estabelecido, por exemplo no cupom concedido à quem responde à pesquisa de avaliação e tem 15 dias para usá-lo.
- O cupom pode ser combinado com "Valor Mínimo" e "1 uso por usuário"
- Cupons com essa opção exigem cliente identificado, compra anterior válida e permitem somente um uso definitivo por WhatsApp; novas compras renovam o prazo apenas antes do primeiro uso.
Registra o resgate junto com o pedido, sem depender de uma segunda chamada, e mantém o bloqueio mesmo se o cupom for recriado.
Clientes consultam apenas a própria elegibilidade; somente administradores podem visualizar o registro de resgates. O valor mínimo e as datas gerais continuam sendo respeitados.

- SQLS Necessários:

-- Adiciona o campo "validade_apos_ultima_compra_dias" na tabela "cupons" opcional para preservar cupons existentes.

ALTER TABLE public.cupons ADD COLUMN validade_apos_ultima_compra_dias integer;

CREATE TABLE public.coupon_lifetime_redemptions (
 coupon_code text NOT NULL,
 phone_key text NOT NULL,
 user_id uuid NOT NULL,
 order_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(coupon_code, phone_key)
);
GRANT SELECT ON public.coupon_lifetime_redemptions TO authenticated;
GRANT ALL ON public.coupon_lifetime_redemptions TO service_role;
ALTER TABLE public.coupon_lifetime_redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read lifetime coupon redemptions" ON public.coupon_lifetime_redemptions FOR SELECT TO authenticated USING ((SELECT public.is_admin_or_super(auth.uid())));

CREATE OR REPLACE FUNCTION public.coupon_purchase_window(p_last_purchase timestamptz, p_used boolean, p_days integer, p_now timestamptz)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT jsonb_build_object('eligible', NOT p_used AND p_last_purchase IS NOT NULL AND p_days > 0 AND p_now >= p_last_purchase AND p_now <= p_last_purchase + make_interval(days => p_days),
 'reason', CASE WHEN p_used THEN 'already_used' WHEN p_last_purchase IS NULL THEN 'no_previous_purchase' WHEN p_days IS NULL OR p_days < 1 THEN 'validation_error' WHEN p_now < p_last_purchase OR p_now > p_last_purchase + make_interval(days => p_days) THEN 'expired' ELSE 'eligible' END,
 'expires_at', p_last_purchase + make_interval(days => p_days));
$$;
REVOKE ALL ON FUNCTION public.coupon_purchase_window(timestamptz,boolean,integer,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.coupon_purchase_window(timestamptz,boolean,integer,timestamptz) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.check_relative_coupon_for_user(p_coupon_id uuid, p_user_id uuid, p_exclude_order uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.cupons; u public.users; last_purchase timestamptz; used boolean; phone text; result jsonb;
BEGIN
 SELECT * INTO c FROM public.cupons WHERE id=p_coupon_id;
 IF NOT FOUND THEN RETURN jsonb_build_object('eligible',false,'reason','unavailable'); END IF;
 IF c.validade_apos_ultima_compra_dias IS NULL THEN RETURN jsonb_build_object('eligible',true,'reason','eligible'); END IF;
 IF p_user_id IS NULL THEN RETURN jsonb_build_object('eligible',false,'reason','login_required'); END IF;
 SELECT * INTO u FROM public.users WHERE user_id=p_user_id OR id=p_user_id ORDER BY (user_id=p_user_id) DESC LIMIT 1;
 IF NOT FOUND OR nullif(public.whatsapp_phone_key(u.phone),'') IS NULL THEN RETURN jsonb_build_object('eligible',false,'reason','validation_error'); END IF;
 phone := public.whatsapp_phone_key(u.phone);
 SELECT EXISTS(SELECT 1 FROM public.coupon_lifetime_redemptions r WHERE r.coupon_code=upper(trim(c.nome)) AND r.phone_key=phone)
 OR EXISTS(SELECT 1 FROM public.cupons_usos r JOIN public.users ru ON ru.id=r.user_id JOIN public.cupons rc ON rc.id=r.cupom_id WHERE upper(trim(rc.nome))=upper(trim(c.nome)) AND (r.user_id=u.id OR public.whatsapp_phone_key(ru.phone)=phone))
 OR EXISTS(SELECT 1 FROM public.pedidos_sabor_delivery p WHERE p.id IS DISTINCT FROM p_exclude_order AND upper(trim(p.cupom_desconto))=upper(trim(c.nome)) AND (p.user_id=p_user_id OR public.whatsapp_phone_key(p.telefone_cliente)=phone)) INTO used;
 SELECT max(coalesce(p.data_criacao,p.criado_em)) INTO last_purchase FROM public.pedidos_sabor_delivery p
 WHERE p.id IS DISTINCT FROM p_exclude_order AND coalesce(p.valor_total,0)>0 AND lower(trim(coalesce(p.status_atual,''))) NOT IN ('cancelado','cancelada','cancelled','canceled')
 AND (p.user_id=p_user_id OR (u.firebase_id IS NOT NULL AND p.firebase_id=u.firebase_id) OR public.whatsapp_phone_key(p.telefone_cliente)=phone);
 result := public.coupon_purchase_window(last_purchase,used,c.validade_apos_ultima_compra_dias,now());
 IF NOT coalesce(c.ativo,false) OR (now() AT TIME ZONE 'America/Sao_Paulo')::date NOT BETWEEN c.data_inicio AND c.data_fim THEN RETURN jsonb_build_object('eligible',false,'reason','unavailable'); END IF;
 IF c.limite_uso IS NOT NULL AND coalesce(c.usos,0)>=c.limite_uso THEN RETURN jsonb_build_object('eligible',false,'reason','unavailable'); END IF;
 RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.check_relative_coupon_for_user(uuid,uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_relative_coupon_for_user(uuid,uuid,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.validate_relative_coupon(p_coupon_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT public.check_relative_coupon_for_user(p_coupon_id, auth.uid());
$$;
REVOKE ALL ON FUNCTION public.validate_relative_coupon(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_relative_coupon(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.validate_relative_coupon_settings()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.validade_apos_ultima_compra_dias IS NOT NULL THEN
  IF NEW.validade_apos_ultima_compra_dias < 1 OR NEW.validade_apos_ultima_compra_dias > 3650 THEN RAISE EXCEPTION 'Informe uma validade de 1 a 3650 dias'; END IF;
  IF NEW.primeira_compra_apenas THEN RAISE EXCEPTION 'Cupom por última compra não pode ser de primeira compra'; END IF;
  NEW.usos_por_usuario := 1;
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER relative_coupon_settings BEFORE INSERT OR UPDATE ON public.cupons FOR EACH ROW EXECUTE FUNCTION public.validate_relative_coupon_settings();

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
 IF coalesce(NEW.subtotal,0)+coalesce(NEW.desconto,0)+0.005 < coalesce(c.valor_minimo_pedido,0) THEN RAISE EXCEPTION 'Valor mínimo do cupom não atingido'; END IF;
 SELECT * INTO u FROM public.users WHERE user_id=auth.uid() OR id=auth.uid() ORDER BY (user_id=auth.uid()) DESC LIMIT 1;
 INSERT INTO public.coupon_lifetime_redemptions(coupon_code,phone_key,user_id,order_id) VALUES(upper(trim(c.nome)),public.whatsapp_phone_key(u.phone),auth.uid(),NEW.id);
 INSERT INTO public.cupons_usos(cupom_id,user_id,pedido_id) VALUES(c.id,u.id,NEW.id);
 UPDATE public.cupons SET usos=coalesce(usos,0)+1, ativo=CASE WHEN limite_uso IS NOT NULL AND coalesce(usos,0)+1>=limite_uso THEN false ELSE ativo END WHERE id=c.id;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.redeem_relative_coupon_on_order() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER redeem_relative_coupon AFTER INSERT ON public.pedidos_sabor_delivery FOR EACH ROW EXECUTE FUNCTION public.redeem_relative_coupon_on_order();


-- Reforça o bloqueio por conta e permite testar pela API apenas o cálculo de datas, sem acesso a dados de clientes.

GRANT EXECUTE ON FUNCTION public.coupon_purchase_window(timestamptz,boolean,integer,timestamptz) TO anon;
CREATE OR REPLACE FUNCTION public.check_relative_coupon_for_user(p_coupon_id uuid, p_user_id uuid, p_exclude_order uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.cupons; u public.users; last_purchase timestamptz; used boolean; phone text; result jsonb;
BEGIN
 SELECT * INTO c FROM public.cupons WHERE id=p_coupon_id;
 IF NOT FOUND THEN RETURN jsonb_build_object('eligible',false,'reason','unavailable'); END IF;
 IF c.validade_apos_ultima_compra_dias IS NULL THEN RETURN jsonb_build_object('eligible',true,'reason','eligible'); END IF;
 IF p_user_id IS NULL THEN RETURN jsonb_build_object('eligible',false,'reason','login_required'); END IF;
 SELECT * INTO u FROM public.users WHERE user_id=p_user_id OR id=p_user_id ORDER BY (user_id=p_user_id) DESC LIMIT 1;
 IF NOT FOUND OR nullif(public.whatsapp_phone_key(u.phone),'') IS NULL THEN RETURN jsonb_build_object('eligible',false,'reason','validation_error'); END IF;
 phone := public.whatsapp_phone_key(u.phone);
 SELECT EXISTS(SELECT 1 FROM public.coupon_lifetime_redemptions r WHERE r.coupon_code=upper(trim(c.nome)) AND (r.phone_key=phone OR r.user_id=p_user_id))
 OR EXISTS(SELECT 1 FROM public.cupons_usos r JOIN public.users ru ON ru.id=r.user_id JOIN public.cupons rc ON rc.id=r.cupom_id WHERE upper(trim(rc.nome))=upper(trim(c.nome)) AND (r.user_id=u.id OR public.whatsapp_phone_key(ru.phone)=phone))
 OR EXISTS(SELECT 1 FROM public.pedidos_sabor_delivery p WHERE p.id IS DISTINCT FROM p_exclude_order AND upper(trim(p.cupom_desconto))=upper(trim(c.nome)) AND (p.user_id=p_user_id OR public.whatsapp_phone_key(p.telefone_cliente)=phone)) INTO used;
 SELECT max(coalesce(p.data_criacao,p.criado_em)) INTO last_purchase FROM public.pedidos_sabor_delivery p
 WHERE p.id IS DISTINCT FROM p_exclude_order AND coalesce(p.valor_total,0)>0 AND lower(trim(coalesce(p.status_atual,''))) NOT IN ('cancelado','cancelada','cancelled','canceled')
 AND (p.user_id=p_user_id OR (u.firebase_id IS NOT NULL AND p.firebase_id=u.firebase_id) OR public.whatsapp_phone_key(p.telefone_cliente)=phone);
 result := public.coupon_purchase_window(last_purchase,used,c.validade_apos_ultima_compra_dias,now());
 IF NOT coalesce(c.ativo,false) OR (now() AT TIME ZONE 'America/Sao_Paulo')::date NOT BETWEEN c.data_inicio AND c.data_fim THEN RETURN jsonb_build_object('eligible',false,'reason','unavailable'); END IF;
 IF c.limite_uso IS NOT NULL AND coalesce(c.usos,0)>=c.limite_uso THEN RETURN jsonb_build_object('eligible',false,'reason','unavailable'); END IF;
 RETURN result;
END;
$$;


