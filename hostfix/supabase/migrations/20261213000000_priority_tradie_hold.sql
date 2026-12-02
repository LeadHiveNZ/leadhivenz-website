-- =============================================================================
-- 3 December 2026 (DECISIONS.md, 2026-12-03): THE OWNER'S OWN TRADIE HAS NO
-- 15-MINUTE TIMER.
--
-- An offer to the tradie of an own-client pair (the owner's own tradie, first
-- choice at that property) is "held": it waits until they take it, suggest a
-- later time or pass, or the owner taps "Try the next tradie". expires_at is
-- still set (7 days out) as a last safety net, so nothing can wait for ever.
-- =============================================================================

alter table public.offers add column if not exists held boolean not null default false;
