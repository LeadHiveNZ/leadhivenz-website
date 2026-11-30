-- =============================================================================
-- 1 December 2026 (DECISIONS.md, 2026-12-01): TRADIES WHO SIGNED UP ON THE
-- WEBSITE COME INTO THE APP.
--
-- The public sign-up form (hostfix.co.nz/tradies/join) is a separate system.
-- A tradie brought across from it remembers which sign-up they came from, so
-- pressing the button twice never makes two of them (src/lib/tradies/website.ts).
-- =============================================================================

alter table public.tradies add column if not exists website_signup_id uuid unique;
