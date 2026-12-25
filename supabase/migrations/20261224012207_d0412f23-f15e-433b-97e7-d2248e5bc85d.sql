ALTER TABLE public.product_events ADD COLUMN IF NOT EXISTS suggested_ids text[], ADD COLUMN IF NOT EXISTS position integer;
COMMENT ON COLUMN public.product_events.suggested_ids IS 'IDs displayed in one cart_suggestion_view event per cart opening.';
COMMENT ON COLUMN public.product_events.position IS 'One-based suggestion card position for cart_suggestion_click and cart_suggestion_add.';