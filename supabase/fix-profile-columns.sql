-- thetakeover.fun — align live profiles table with the app (run once, idempotent).
-- Live table was created by an older trigger schema (full_name/is_active,
-- display_name null, no username/status), which crashed the UI after the
-- database clear. The app now tolerates it, but run this so organiser
-- creation/promotion and settings work fully.
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists status text not null default 'active';
alter table public.profiles add column if not exists email text not null default '';
alter table public.profiles add column if not exists display_name text not null default '';

-- Backfill, tolerating schemas with or without the legacy
-- full_name/is_active columns.
do $$
declare
  name_expr text := 'nullif(display_name, '''')';
  status_expr text := 'coalesce(nullif(status, ''''), ''active'')';
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'profiles'
               and column_name = 'full_name') then
    name_expr := 'coalesce(nullif(display_name, ''''), nullif(full_name, ''''))';
  end if;
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'profiles'
               and column_name = 'is_active') then
    status_expr := 'case when is_active is false then ''suspended'' else ''active'' end';
  end if;
  execute format(
    'update public.profiles set '
    || 'username = coalesce(nullif(username, ''''), split_part(coalesce(nullif(email, ''''), ''user''), ''@'', 1)), '
    || 'display_name = coalesce(%s, split_part(coalesce(nullif(email, ''''), ''user''), ''@'', 1)), '
    || 'status = %s '
    || 'where username is null or username = '''' or display_name = '''' or status is null',
    name_expr, status_expr);
end $$;

-- Seed platform settings ONLY on the typed schema (id/platform_name/...).
-- The live table is key/value (key, value, is_secret, updated_by,
-- updated_at), where the old insert failed with
-- ERROR 42703: column "id" of relation "platform_settings" does not exist
-- and rolled back the profile fixes above. On key/value the app falls
-- back to its built-in defaults, so leave that table untouched.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'platform_settings'
               and column_name = 'id')
     and exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'platform_settings'
               and column_name = 'platform_name') then
    insert into public.platform_settings (id, platform_name, maintenance, commission_percent, admin_registration_note)
    values (1, 'The Takeover', false, 0,
      'Public sign-up creates a customer account. Organiser accounts are created only by the Super Admin.')
    on conflict (id) do nothing;
  end if;
end $$;
