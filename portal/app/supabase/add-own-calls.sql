-- Lets the portal's own server code fill in a call after it was added.
--
-- Calls from LeadHive's own tracking numbers arrive the moment they end. Their recording, AI summary and
-- job value follow a minute or two later, so the server has to update the row. Until now the guard below
-- stopped every update that did not come from a logged-in admin, which also stopped the server.
--
-- Nothing changes for partners: they can still only change the lead outcome, job value and note on their
-- own leads, and still cannot mark a lead as "not a lead" or "spam". The service role is the key that only
-- the Netlify functions hold; it already adds and reads rows without limits.
--
-- Run once in Supabase → SQL editor. Safe to run again. (schema.sql has the same change.)
create or replace function public.guard_partner_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() or coalesce(auth.role(), '') = 'service_role' then return new; end if;
  -- "not a lead" and "spam" are LeadHive's call, never the partner's (it would hand them a refund argument)
  if new.client_status in ('not_lead','spam') and new.client_status is distinct from old.client_status then
    raise exception 'Only LeadHive can mark a lead as not a lead or spam';
  end if;
  if (to_jsonb(new) - 'client_status' - 'job_value' - 'client_note')
     is distinct from
     (to_jsonb(old) - 'client_status' - 'job_value' - 'client_note') then
    raise exception 'Partners can only change the lead outcome, job value and note';
  end if;
  return new;
end $$;
