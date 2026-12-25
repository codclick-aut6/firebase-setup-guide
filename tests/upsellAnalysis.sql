-- Read-only regression checks for the JSON sent to the marketing analysis agent.
-- Run from an administrative SQL session; the normal read-query role cannot execute financial RPCs.
-- The migration runs these same 15 checks and rejects any failed or null result. Never send this fixture to n8n.
WITH fixture AS (
 SELECT public.mkt_upsell_analysis_payload('{"revenue":24.8,"upsellOrders":2,"totalRevenue":248,"totalOrders":10,"views":10,"clicks":15,"adds":6,"products":[{"id":"coca","name":"Coca Cola","views":5,"clicks":5,"adds":2,"units":2,"revenue":24.8},{"id":"fanta","name":"Fanta Laranja","views":5,"clicks":0,"adds":0,"units":0,"revenue":0}],"positions":[{"position":1,"clicks":2,"adds":3}]}'::jsonb) data
), empty AS (
 SELECT public.mkt_upsell_analysis_payload('{}'::jsonb) data
), unresolved AS (
 SELECT public.mkt_upsell_analysis_payload('{"products":[{"id":"unknown","name":"","views":1,"clicks":0,"adds":0,"units":0,"revenue":0}]}'::jsonb) data
), definitions AS (
 SELECT pg_get_functiondef('public.mkt_ai_summary(date,date,text,text,text,text,text)'::regprocedure) ai,
 pg_get_functiondef('public.mkt_upsell_summary(timestamptz,timestamptz,text,text,text,text)'::regprocedure) upsell
)
SELECT 'revenue share uses concluded-order revenue' name, (data->>'revenueSharePercent')::numeric=10 passed FROM fixture
UNION ALL SELECT 'order share uses concluded orders', (data->>'orderSharePercent')::numeric=20 FROM fixture
UNION ALL SELECT 'ticket impact matches dashboard contribution', (data->>'ticketImpact')::numeric=12.4 FROM fixture
UNION ALL SELECT 'event CTR is not clamped at 100%', (data->>'ctrPercent')::numeric=150 FROM fixture
UNION ALL SELECT 'addition rate uses clicks', (data->>'addRatePercent')::numeric=40 FROM fixture
UNION ALL SELECT 'final conversion uses views, matching dashboard', (data->>'finalConversionPercent')::numeric=20 FROM fixture
UNION ALL SELECT 'products include ID and resolved name', data->'products'->0->>'id'='coca' AND data->'products'->0->>'name'='Coca Cola' AND (data->'products'->0->>'nameResolved')::boolean FROM fixture
UNION ALL SELECT 'offers with no clicks or sales remain named', data->'products'->1->>'name'='Fanta Laranja' AND (data->>'productCount')::integer=2 AND NOT (data->>'productsTruncated')::boolean FROM fixture
UNION ALL SELECT 'product rates use individual product views and clicks', (data->'products'->0->>'ctrPercent')::numeric=100 AND (data->'products'->0->>'addRatePercent')::numeric=40 AND (data->'products'->0->>'revenueSharePercent')::numeric=100 FROM fixture
UNION ALL SELECT 'position is click/add-only and allows rates above 100%', (data->'positions'->0->>'addRatePercent')::numeric=150 AND NOT (data->'positions'->0 ? 'revenue') AND NOT (data->'positions'->0 ? 'orders') FROM fixture
UNION ALL SELECT 'zero denominators produce null, not zero', data->'ctrPercent'='null'::jsonb AND data->'addRatePercent'='null'::jsonb AND data->'finalConversionPercent'='null'::jsonb AND data->'ticketImpact'='null'::jsonb AND data->'products'='[]'::jsonb FROM empty
UNION ALL SELECT 'unknown names are explicitly unresolved', data->'products'->0->>'name'='Produto não identificado' AND NOT (data->'products'->0->>'nameResolved')::boolean FROM unresolved
UNION ALL SELECT 'current and previous receive upsell, with numeric changes', strpos(ai,'''upsell'',v_upsell')>0 AND strpos(ai,'''upsellRevenue'',v_upsell')>0 AND strpos(ai,'''upsellRates''')>0 AND strpos(ai,'''schemaVersion'',3')>0 FROM definitions
UNION ALL SELECT 'order status and historical/menu name fallback remain explicit', strpos(upsell,'IN (''delivered'',''completed'')')>0 AND strpos(upsell,'max(nullif(btrim(c.name)')>0 AND strpos(upsell,'max(nullif(btrim(m.name)')>0 FROM definitions
UNION ALL SELECT 'anonymous financial execution remains denied', NOT has_function_privilege('anon','public.mkt_ai_summary(date,date,text,text,text,text,text)','EXECUTE') AND NOT has_function_privilege('anon','public.mkt_upsell_summary(timestamptz,timestamptz,text,text,text,text)','EXECUTE');