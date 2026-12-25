ALTER POLICY "Admins read lifetime coupon redemptions" ON public.coupon_lifetime_redemptions USING ((SELECT public.is_admin_or_super((SELECT auth.uid()))));
ALTER FUNCTION public.check_relative_coupon_for_user(uuid,uuid,uuid) VOLATILE;
ALTER FUNCTION public.validate_relative_coupon(uuid) VOLATILE;
COMMENT ON FUNCTION public.validate_relative_coupon(uuid) IS 'Intentional authenticated SECURITY DEFINER entry point: identity comes only from auth.uid(), never a caller-supplied user/phone. Returns only eligibility and expiry of the caller. Private helper is not executable by authenticated/anon.';