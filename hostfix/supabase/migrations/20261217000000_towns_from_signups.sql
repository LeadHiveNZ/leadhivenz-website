-- =============================================================================
-- 7 December 2026 (DECISIONS.md, 2026-12-06, "A tradie can work in more than one
-- town"): the founder asked for every tradie's towns and areas to be set from
-- what they put on the website's sign-up form, because he cannot remember who
-- ticked what.
--
-- For each of the 13 website sign-ups so far: the towns they ticked areas in (or
-- typed, for the two who signed before the tick boxes existed) and those areas,
-- in the app's keys. A tradie already in the app (matched by website sign-up, so
-- no other database is touched) gets any town and area they are missing. Nothing
-- is ever taken away, so a change a tradie or the team made since stays.
-- Safe to run twice. Anyone brought in after this is handled by importSignup.
--
-- The notice at the end is printed in the build log ("[database] note: ..."), so
-- the result can be read without opening the database.
-- =============================================================================

do $$
declare
  q9 constant text[] := array['queenstown-central', 'frankton', 'kelvin-heights', 'jacks-point', 'lake-hayes', 'arthurs-point', 'arrowtown', 'gibbston', 'glenorchy'];
  w5 constant text[] := array['wanaka-town', 'albert-town', 'hawea', 'luggate', 'cardrona'];
  in_app integer;
  missing text;
  in_queenstown integer;
  in_wanaka integer;
begin
  if (select count(*) from public.markets where slug in ('queenstown', 'wanaka')) < 2 then
    return;
  end if;

  create temporary table signup_towns (signup uuid primary key, towns text[] not null, areas text[] not null);
  insert into signup_towns values
    ('661b491e-9e91-4533-8daa-49862e14d3a7', array['wanaka'], w5),                                  -- Voltique Electrical: typed "Lake Hāwea", no boxes then
    ('b0cb436d-1528-4fba-944f-69f7da71466e', array['queenstown', 'wanaka'], q9 || w5),              -- HighTech Electrical: typed both towns, no boxes then
    ('d22e4830-14bc-4f44-818f-b918601a0bee', array['queenstown'], array['arrowtown']),              -- Elec-Tech Electrical
    ('d469a7bc-237f-4894-9584-c092379a9712', array['queenstown'], q9),                              -- Vision Electrics
    ('ecdcee0c-7311-4755-a2cc-49986f5418e3', array['queenstown', 'wanaka'], q9 || w5),              -- CS Electrical
    ('540b7e2c-6944-4776-b0a7-cfa94ef58ec2', array['queenstown'], array_remove(q9, 'glenorchy')),   -- Service Plus Electrical
    ('dd217f5a-45c3-44f7-ad2e-61ae4d828031', array['queenstown', 'wanaka'], array_remove(q9, 'glenorchy') || array['cardrona']), -- Mark Taylor
    ('e771ac68-7f43-4c97-a7f7-7944d3fe0459', array['queenstown'], array['queenstown-central', 'frankton', 'kelvin-heights', 'jacks-point', 'lake-hayes', 'arthurs-point', 'arrowtown']), -- Remarkable Coatings
    ('0b5d6719-5c5b-424b-824b-79c9c2f677cc', array['queenstown'], array['queenstown-central', 'frankton', 'kelvin-heights', 'jacks-point', 'lake-hayes']), -- Colab Builders
    ('a918dd15-0fa7-4623-a0ee-1f1023c02587', array['queenstown', 'wanaka'], q9 || w5),              -- Scope Carpentry
    ('2d556e8e-9ca3-4c87-8200-1589addb068b', array['queenstown'], array['queenstown-central', 'frankton', 'kelvin-heights', 'jacks-point', 'lake-hayes', 'arthurs-point']), -- Ohmwards Electrical
    ('2bb13de3-3a03-46de-919f-69761070374f', array['queenstown', 'wanaka'], q9 || w5),              -- Wee-Dig Wanaka
    ('8e308c45-1899-45ec-873d-355671d36842', array['wanaka'], w5);                                  -- Clark and co cleaning

  update public.tradies t
     set also_markets = (select coalesce(array_agg(distinct town), '{}'::text[])
                           from unnest(t.also_markets || s.towns) as town
                          where town <> t.market),
         areas = (select array(select distinct unnest(t.areas || s.areas)))
    from signup_towns s
   where t.website_signup_id = s.signup;

  select count(*) into in_app from public.tradies t join signup_towns s on s.signup = t.website_signup_id;
  select coalesce(string_agg(left(s.signup::text, 8), ', '), 'none') into missing
    from signup_towns s where not exists (select 1 from public.tradies t where t.website_signup_id = s.signup);
  select count(*) into in_queenstown from public.tradies t where t.website_signup_id is not null and (t.market = 'queenstown' or 'queenstown' = any(t.also_markets));
  select count(*) into in_wanaka from public.tradies t where t.website_signup_id is not null and (t.market = 'wanaka' or 'wanaka' = any(t.also_markets));
  raise notice 'towns from sign-ups: % of 13 website tradies are in the app (not brought in yet: %); work in Queenstown: %; work in Wanaka: %', in_app, missing, in_queenstown, in_wanaka;

  drop table signup_towns;
end $$;
