-- =============================================================================
-- 4 December 2026 (DECISIONS.md, 2026-12-04): WHO TO CALL WHEN A TRADIE
-- CANNOT GET IN.
--
-- An owner with many properties is often not the right person to ring when a
-- lockbox code is wrong: a manager, cleaner or key holder is. Each property can
-- name one. Both empty means the owner is called. The number is shown only to
-- the tradie who has the job, while it is under way, the same as the owner's.
-- =============================================================================

alter table public.properties add column if not exists site_contact_name text not null default '';
alter table public.properties add column if not exists site_contact_phone text not null default '';
