-- thetakeover.fun — enable public Sign up (run once in Supabase SQL Editor,
-- project "ticket" ref laxzettwuqhwejxpixvp).
-- A newly registered user may create ONLY their own profile, always as a
-- plain organiser ('admin'), never super_admin. The platform owner promotes
-- the chosen Super Admin afterwards, e.g.:
--   update public.profiles set role = 'super_admin' where username = '<username>';
-- (If that user signed up before this policy existed and has no profile row,
-- insert it first from auth.users — see the promotion block at the end of
-- supabase/platform-schema.sql, adjusting username/email.)

drop policy if exists profiles_self_insert on public.profiles;
create policy profiles_self_insert on public.profiles for insert
  with check (id = auth.uid() and role = 'admin' and status = 'active');
