-- Failure alerts (DECISIONS.md, 2026-12-15). When a key step in the app fails (a page or button crashes, the timer,
-- a Stripe event, a sign-in email, a charge), Joe gets an email straight away. One row per kind of failure, so the
-- same problem emails at most once an hour; the next email says how many more times it happened in between.
create table if not exists public.failure_alerts (
  key           text primary key,
  last_sent_at  timestamptz not null,
  -- How many more times it happened since the last email.
  held_back     integer not null default 0,
  last_error    text
);

alter table public.failure_alerts enable row level security;
