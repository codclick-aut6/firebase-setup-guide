SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claims','{"role":"service_role"}',true);
DO $tests$
DECLARE v_expected bigint; v_actual bigint; v_first timestamptz;
BEGIN
  SELECT count(*) INTO v_expected FROM public.users WHERE created_at BETWEEN '2026-12-01T00:00:00-03:00' AND '2026-12-10T23:59:59.999-03:00';
  v_actual := public.mkt_signups_count('2026-12-01T00:00:00-03:00','2026-12-10T23:59:59.999-03:00');
  ASSERT v_actual=v_expected, 'December signup totals differ';
  SELECT min(created_at) INTO v_first FROM public.users;
  IF v_first IS NOT NULL THEN
    SELECT count(*) INTO v_expected FROM public.users WHERE created_at=v_first;
    ASSERT public.mkt_signups_count(v_first,v_first)=v_expected, 'Exact period boundaries must include signups';
    ASSERT public.mkt_signups_count(v_first-interval '2 days',v_first-interval '1 day')=0, 'Empty signup period must return zero';
  END IF;
  BEGIN
    PERFORM public.mkt_signups_count('2026-12-10'::timestamptz,'2026-12-01'::timestamptz);
    RAISE EXCEPTION 'Invalid period was accepted';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
  END;
  BEGIN
    PERFORM public.mkt_signups_count(NULL,now());
    RAISE EXCEPTION 'Null period was accepted';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
  END;
  ASSERT NOT has_function_privilege('anon','public.mkt_signups_count(timestamptz,timestamptz)','execute'), 'Anonymous users must not access signup count';
END;
$tests$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000001"}',true);
DO $tests$
BEGIN
  BEGIN
    PERFORM public.mkt_signups_count('2026-12-01'::timestamptz,'2026-12-10'::timestamptz);
    RAISE EXCEPTION 'Ordinary user accessed signup count';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
END;
$tests$;
RESET ROLE;