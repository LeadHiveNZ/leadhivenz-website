-- =============================================================================
-- 30 November 2026 (DECISIONS.md, 2026-11-30, fifth entry): EVERYTHING IS FREE.
--
-- The add-a-property screen offered "Portfolio: for 10 or more properties, from
-- NZ$600 a month" beside the free membership. The founder never wanted a
-- retainer offered: it is hidden from every owner screen from today
-- (PORTFOLIO_OFFERED in src/lib/markets/display.ts).
--
-- This puts right any account that picked it in the meantime. A Portfolio that
-- was chosen but never started (status 'setup': no card, no payment) is closed,
-- and its properties go onto the town's free membership, exactly as if the owner
-- had picked the free one. A Portfolio that is being paid for is left alone:
-- none can exist before a town is live.
-- =============================================================================

update public.properties p
   set portfolio_id = null,
       tier_id = coalesce(
         (select t.id from public.membership_tiers t
           where t.market = p.market and t.active and t.billing_basis = 'per_property'
           order by t.price_cents, t.sort limit 1),
         p.tier_id)
 where p.portfolio_id in (select id from public.portfolios where status = 'setup');

update public.portfolios
   set status = 'cancelled', cancelled_at = now()
 where status = 'setup';
