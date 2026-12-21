-- =============================================================================
-- 6 December 2026 (DECISIONS.md, 2026-12-06): a tradie can work in more than one
-- town.
--
-- Until now a tradie belonged to exactly one market, so an electrician who
-- covers Queenstown and Wānaka (an hour apart) was only ever offered Queenstown
-- jobs. A tradie keeps one HOME town (tradies.market: where their hours, their
-- payout account's country and their admin page live) and can also be switched
-- on for other towns in the same country:
--
--   tradies.also_markets   the slugs of the other towns they take jobs in
--   tradies.areas          already holds area keys; it now holds the keys of
--                          every town they work in (keys are unique across towns)
--
-- Every "who can be offered this job" rule asks "home town or one of the also
-- towns" instead of "home town" (worksIn in src/lib/tradies/service.ts).
-- =============================================================================

alter table public.tradies add column if not exists also_markets text[] not null default '{}'::text[];
create index if not exists tradies_also_markets_idx on public.tradies using gin (also_markets);

-- The tradies who ticked areas in both towns on the website's sign-up form and were brought into the app before
-- this existed (matched by their website sign-up, which no other database has). They get the Wānaka areas they
-- ticked. Anyone brought in from now on is handled by importSignup.
update public.tradies t
   set also_markets = array['wanaka'],
       areas = (select array(select distinct unnest(t.areas || ticked.areas)))
  from (values
         ('ecdcee0c-7311-4755-a2cc-49986f5418e3'::uuid, array['wanaka-town', 'albert-town', 'hawea', 'luggate', 'cardrona']),
         ('a918dd15-0fa7-4623-a0ee-1f1023c02587'::uuid, array['wanaka-town', 'albert-town', 'hawea', 'luggate', 'cardrona']),
         ('2bb13de3-3a03-46de-919f-69761070374f'::uuid, array['wanaka-town', 'albert-town', 'hawea', 'luggate', 'cardrona']),
         ('dd217f5a-45c3-44f7-ad2e-61ae4d828031'::uuid, array['cardrona'])
       ) as ticked(signup, areas)
 where t.website_signup_id = ticked.signup
   and t.market = 'queenstown'
   and t.also_markets = '{}'::text[]
   and exists (select 1 from public.markets m where m.slug = 'wanaka');
