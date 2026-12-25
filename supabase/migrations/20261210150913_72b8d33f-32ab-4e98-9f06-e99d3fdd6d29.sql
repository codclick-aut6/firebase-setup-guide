CREATE OR REPLACE FUNCTION public.mkt_signups_count(p_start timestamptz, p_end timestamptz)
RETURNS bigint LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND NOT coalesce(public.is_admin_or_super(auth.uid()), false) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF p_start IS NULL OR p_end IS NULL OR p_start > p_end THEN
    RAISE EXCEPTION 'invalid period' USING ERRCODE = '22023';
  END IF;
  RETURN (SELECT count(*) FROM public.users u WHERE u.created_at >= p_start AND u.created_at <= p_end);
END;
$function$;
REVOKE ALL ON FUNCTION public.mkt_signups_count(timestamptz,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mkt_signups_count(timestamptz,timestamptz) TO authenticated, service_role;