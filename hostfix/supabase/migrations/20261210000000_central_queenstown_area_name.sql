-- =============================================================================
-- 30 November 2026 (DECISIONS.md, 2026-11-30, second entry): the area called
-- "Queenstown central" becomes "Central Queenstown, Fernhill & Sunshine Bay".
--
-- "Queenstown Central" is the name of the shopping centre at Five Mile, in
-- Frankton, so the old name pointed locals at the wrong place, and an owner in
-- Fernhill could not see where their suburb belonged. The key stays
-- "queenstown-central", so every property and tradie already in that area is
-- untouched. A suburb typed as "Queenstown Central" no longer picks an area by
-- itself (it could mean either place): the owner chooses.
--
-- Only a database still holding the old name is changed. The areas keep their order.
-- =============================================================================

update public.markets m
   set areas = (
     select jsonb_agg(
              case when item.value ->> 'key' = 'queenstown-central'
                   then '{"key": "queenstown-central", "name": "Central Queenstown, Fernhill & Sunshine Bay", "suburbs": ["Queenstown", "Central Queenstown", "Queenstown CBD", "Fernhill", "Sunshine Bay", "Queenstown Hill"]}'::jsonb
                   else item.value
              end
              order by item.ordinality)
       from jsonb_array_elements(m.areas) with ordinality as item(value, ordinality)
   )
 where m.slug = 'queenstown'
   and m.areas @> '[{"key": "queenstown-central", "name": "Queenstown central"}]'::jsonb;
