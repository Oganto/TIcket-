-- thetakeover.fun — align live profiles table with the app (run once, idempotent).
-- Live table was created by an older trigger schema (full_name/is_active,
-- display_name null, no username/status), which crashed the UI after the
-- database clear. The app now tolerates it, but run this so organiser
-- creation/promotion and settings work fully.
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists status text not null default 'active';
alter table public.profiles add column if not exists email text not null default '';
alter table public.profiles add column if not exists display_name text not null default '';
update public.profiles set
  username = coalesce(nullif(username, ''), split_part(coalesce(nullif(email, ''), 'user'), '@', 1)),
  display_name = coalesce(nullif(display_name, ''), nullif(full_name, ''), split_part(coalesce(nullif(email, ''), 'user'), '@', 1)),
  status = case when is_active is false then 'suspended' else 'active' end
where username is null or username = '' or display_name = '' or status is null;
insert into public.platform_settings (id, platform_name, maintenance, commission_percent, admin_registration_note)
values (1, 'The Takeover', false, 0,
  'Public sign-up creates a customer account. Organiser accounts are created only by the Super Admin.')
on conflict (id) do nothing;
