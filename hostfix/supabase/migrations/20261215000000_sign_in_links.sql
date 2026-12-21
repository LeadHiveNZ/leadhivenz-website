-- Tap-to-sign-in links (DECISIONS.md, 2026-12-04). The sign-in email carries a link as well as the six-digit
-- code. The link and the code are the same one-time sign-in: using either uses up both. Only a fingerprint of the
-- link is kept. `link_next` holds where to land and, for a new owner, the sign-up details, so the link works in
-- any browser, including the one inside an email app.
alter table public.sign_in_codes add column if not exists link_hash text;
alter table public.sign_in_codes add column if not exists link_next jsonb;
create unique index if not exists sign_in_codes_link_idx on public.sign_in_codes (link_hash) where link_hash is not null;
