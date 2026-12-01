-- Read-only regression tests for the actual database rule, with concrete user requirements.
WITH cases(name,last_purchase,used,days,now_at,expected,reason) AS (VALUES
 ('valid for exactly 15 days','2026-11-16 13:00:00+00'::timestamptz,false,15,'2026-12-01 13:00:00+00'::timestamptz,true,'eligible'),
 ('expired after 15 days','2026-11-16 13:00:00+00',false,15,'2026-12-01 13:00:01+00',false,'expired'),
 ('unused coupon renewed by latest purchase','2026-11-30 13:00:00+00',false,15,'2026-12-01 13:00:00+00',true,'eligible'),
 ('used once never renewed','2026-11-30 13:00:00+00',true,15,'2026-12-01 13:00:00+00',false,'already_used'),
 ('previous purchase required',NULL,false,15,'2026-12-01 13:00:00+00',false,'no_previous_purchase')
), results AS (SELECT *,public.coupon_purchase_window(last_purchase,used,days,now_at) AS actual FROM cases)
SELECT name,(actual->>'eligible')::boolean=expected AND actual->>'reason'=reason AS passed FROM results;