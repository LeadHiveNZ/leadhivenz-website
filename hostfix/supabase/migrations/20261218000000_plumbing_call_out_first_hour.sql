-- =============================================================================
-- 7 December 2026 (DECISIONS.md, 2026-12-07): plumbing is no longer a fixed
-- price per job. Every plumbing job on the Queenstown and Wānaka menus is the
-- call-out and first hour on site: NZ$260 for the owner (GST included), NZ$221
-- for the plumber (85%). Time after the first hour is the plumber's fixed
-- hourly rate (NZ$170 owner / NZ$144.50 plumber, trade_rates, unchanged), in
-- quarter hours, through the existing quote; over NZ$1,000 the plumber prices
-- it their own way. Urgent, emergency and after-hours surcharges unchanged.
-- Only plumber items in these two markets; other towns and trades untouched.
-- =============================================================================

update public.menu_items
   set owner_price_cents = 26000,
       tradie_payout_cents = 22100,
       updated_at = now()
 where trade = 'plumber'
   and market in ('queenstown', 'wanaka')
   and (owner_price_cents <> 26000 or tradie_payout_cents <> 22100);
