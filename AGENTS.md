# Project Architecture

- Cart suggestions use per-flow attribution passed into CartContext (including half-pizza continuation), not session flags; emit add events outside state updaters and preserve existing line origin to avoid cancellation leaks and duplicate events.

- Banner modal content and optional CTA share a legacy-compatible JSON parser and HTTP(S)/local URL validation; render links as React anchors, never HTML, to preserve plain text safely without schema changes.

- Signup cards share a period-keyed React Query cache and the admin-gated SECURITY INVOKER scalar `mkt_signups_count` RPC; count users by creation date only, independently of purchase, attribution, and LTV filters to avoid downloading user lists. Signup and coupon detail modals query at most 50 rows on demand through existing admin RLS; coupon details show the order's stored discount without adding gift costs.

- Relative purchase coupons are validated through an auth.uid()-bound SECURITY DEFINER RPC (intentional authenticated access), then consumed atomically by the order insert trigger; a private code/phone ledger preserves lifetime limits across coupon recreation and checkout must not call the legacy usage function for these coupons.

- Recovery links use a public reset-password page and a validated recovery session; signed-in password changes must remain separate because recovery does not require the current password.
- Canonical WhatsApp identity has a unique index on users; this prevents concurrent or differently formatted signups from creating ambiguous logins.
- WhatsApp authentication resolves immutable Auth IDs server-side, preserves email login for staff, and uses private expiring, single-use challenges with atomic attempt/rate limits; webhook sends the server-generated code, never validates a client-readable profile code.
- Keep browser-safe WhatsApp identity rules in `supabase/functions/_shared/whatsappIdentity.ts`, reused by the client; server dependencies and credentials stay in the separate `_shared/whatsappAuth.ts` module.

- Abandoned-cart value and average ticket share the admin-gated SECURITY INVOKER `mkt_abandoned_cart_summary` RPC; detailed cart lists remain on demand; keep the latest cart per session (visitor fallback), distinguish cart totals from legacy unit prices, and exclude later recorded purchases by session/visitor across report dates and attribution filters to avoid counting recovered carts as losses.

- Campaign investments store media spend only; campaign reports reuse `fetchSalesSummary` per campaign and main report dates for dynamic gift CMV and derive CAC/ROAS/LTV:CAC from the combined cost, avoiding frozen or double-counted gifts.

- Resolve scheduled and manual store operation in `useStoreOpen`, with shared React Query caches and an admin-only `configuracoes` override; this keeps both admin controls, public status and checkout aligned without changing weekly hours.

- Order attribution uses the admin-gated, RLS-respecting `mkt_order_attribution` scalar JSON RPC for complete UTM groups without raw-order downloads or Top-N limits; campaign classification and LTV follow the same normalized-phone/first-order rules as buyer reports. Journey totals also include legacy purchase sessions, with unidentified buyer profiles unless an exact order ID exists. Never approximate order links; apply event filters and omit unlinked legacy events for neighborhood filters.

- Marketing metrics uses top-level views with inline reports; GA4 reads share the `ga4-snapshots` query key and heatmaps accept source-specific values so external sessions and internal orders are never presented as the same measure.
- Customer LTV uses the cached, admin-gated SECURITY INVOKER scalar JSON RPC `mkt_customer_ltv` for complete filtered summaries and optional server-side pages of 50 clients; full downloads occur only on explicit export; acquisition filters select first-order cohorts without filtering later lifetime revenue, with unknown attribution left explicit instead of invented.
- Marketing's internal visits heatmap uses the admin-gated SECURITY INVOKER scalar JSON RPC `mkt_visits_heatmap` to deduplicate sessions (event ID fallback) per weekday/hour bucket in the browser timezone, returning at most 168 aggregated buckets without raw-event downloads.
- Location sales reports share one cached, completely paginated order query per header filter set; city/neighborhood rankings and product/order details derive from those same orders so drilldowns cannot bypass filters.

- Use `getOrderItemDisplayName` for customer-facing and printed item titles so half-pizza formatting stays consistent without changing stored order data.
- Dine-in (QR table) orders are stored in `pedidos_sabor_delivery` with `origem = 'salao'` and `mesa`, so kitchen, printing and reports share one order pipeline; the `mesas` table only tracks tables.
- Printed order identifiers use the first six characters of the order UUID so the comanda and delivery stub show the same short code as the app.
- Missing distance-provider configuration must return a handled availability message rather than an HTTP 500 so checkout remains usable.
- Thermal print font settings are stored together under `comanda_font_sizes`, with distinct fields for the order receipt and delivery stub, so preview, test, and live printing stay synchronized.
- A newly split layout color must fall back to the key it was separated from while that key is absent in `configuracoes` (e.g. `cor_background_cards` → `cor_background_header`), so stores configured before the split keep their current look.

- Category deep links use `?cat=<slug or id>` resolved via `src/utils/categorySlug.ts`; slugs come from the category name so admins can share readable links.

- Buyer profiles use the cached admin-gated SECURITY INVOKER `mkt_buyer_profile` aggregate RPC to avoid event/history downloads; preserve exact order links, legacy journeys and filter semantics.

- Marketing Metrics uses `marketingComparisonPeriod` and the URL comparison mode for visits, bounce, sales, conversion, sessions and funnel comparisons; default uses D-7 for single days or the preceding equal-length block, month/year modes shift both boundaries with calendar clamping, keeping queries and labels aligned.

- On-demand marketing analysis uses the admin-gated SECURITY INVOKER `mkt_ai_summary` and the JWT-validated `marketing-ai-analysis` function; send aggregate reports server-side without customer lists, use public HTTPS destinations with no redirects, and never auto-retry deliveries to avoid duplicate analyses. Upsell enrichment reuses `mkt_upsell_summary` with the pure `mkt_upsell_analysis_payload` helper in both periods, preserving dashboard formulas and complete named offers; definitions distinguish its concluded-order revenue base from sales.
- Marketing analysis performance changes belong in migrations (order date/status index and RPC timeout); log RPC failures server-side without reports or credentials, and verify upstream request limits separately because function settings cannot guarantee overriding them.
- Marketing analysis requester identity comes from the verified JWT subject, its users profile and user_roles via the caller client; prefer super-admin and suppress internal WhatsApp emails, preventing spoofed contact or privileges.

- Upsell reports share the cached, admin-gated SECURITY INVOKER `mkt_upsell_summary` RPC across overview and performance; aggregate retained suggestion lines only from delivered/completed orders, count rates per event without clamping, and use exact purchase-session/order links for neighborhood event filters. Position reports remain click/add-only until order attribution is explicitly added.
