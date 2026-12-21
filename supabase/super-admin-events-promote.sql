-- ============================================================================
-- thetakeover.fun — Super Admin events + promote-by-email (run once in
-- Supabase SQL Editor, project "ticket" ref laxzettwuqhwejxpixvp).
-- Idempotent and defensive about older live columns (full_name/is_active,
-- role 'organizer', key/value platform_settings). Safe to re-run.
--
-- Helper-function note: the live DB already had
-- is_super_admin(uid uuid default auth.uid()) / is_active_admin(uid ...).
-- Creating zero-arg overloads next to those made every is_super_admin()
-- call ambiguous (ERROR 42725). This script therefore drops BOTH
-- signatures and recreates ONE canonical signature per helper,
-- (uid uuid default auth.uid()), so is_super_admin() and
-- is_super_admin(<uuid>) both resolve to the same function. Policies
-- referencing the helpers are dropped first and recreated below.
--
-- Model:
--   * User signs up first (customer, email + password).
--   * Super Admin searches that email in Admins and presses
--     "Promote to admin" -> profiles.role='admin' + admins row created.
--   * Super Admin is also an organiser: own admins row (slug + bank),
--     creates events with admin_id = own profile id, approves orders,
--     scans tickets.
-- ============================================================================

-- ---------- columns the app expects ----------
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists email text not null default '';
alter table public.profiles add column if not exists display_name text not null default '';
alter table public.profiles add column if not exists status text not null default 'active';

alter table public.admins add column if not exists slug text;
alter table public.admins add column if not exists display_name text not null default '';
alter table public.admins add column if not exists email text not null default '';
alter table public.admins add column if not exists bio text not null default '';
alter table public.admins add column if not exists bank_name text not null default '';
alter table public.admins add column if not exists bank_account_number text not null default '';
alter table public.admins add column if not exists bank_account_name text not null default '';

-- Role check: allow customer/admin/super_admin (keep legacy 'organizer').
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('customer', 'admin', 'organizer', 'super_admin'));

-- Normalise legacy organiser role to admin.
update public.profiles set role = 'admin' where role = 'organizer';

-- Backfill email/display_name from auth where missing (helps email search).
update public.profiles p
set email = coalesce(nullif(p.email, ''), u.email, ''),
    display_name = coalesce(nullif(p.display_name, ''),
      u.raw_user_meta_data ->> 'display_name', split_part(coalesce(u.email, ''), '@', 1), '')
from auth.users u
where u.id = p.id and (p.email = '' or p.display_name = '');

create index if not exists profiles_email_lower_idx on public.profiles (lower(email));

-- Orders link to the customer account (from customer-accounts.sql; repeated
-- here so the recreated orders_own_read policy below always compiles).
alter table public.orders
  add column if not exists customer_id uuid references public.profiles (id) on delete set null;

-- ---------- helper functions: ONE canonical signature each ----------
-- Policies depend on these functions, so every policy referencing them is
-- dropped first (known names explicitly, then a sweep for any other live
-- policy that references either overload) and recreated in the RLS section
-- below. No CASCADE: an unexpected non-policy dependent should fail loudly
-- rather than be silently dropped.
drop policy if exists profiles_read on public.profiles;
drop policy if exists profiles_public_read on public.profiles;
drop policy if exists profiles_super_write on public.profiles;
drop policy if exists admins_own_write on public.admins;
drop policy if exists events_public_read on public.events;
drop policy if exists events_own_write on public.events;
drop policy if exists events_own_update on public.events;
drop policy if exists events_own_delete on public.events;
drop policy if exists categories_public_read on public.ticket_categories;
drop policy if exists categories_own_write on public.ticket_categories;
drop policy if exists orders_own_read on public.orders;
drop policy if exists orders_own_update on public.orders;
drop policy if exists orders_own_delete on public.orders;
drop policy if exists payments_own_read on public.payments;
drop policy if exists payments_own_update on public.payments;
drop policy if exists tickets_own_all on public.tickets;
drop policy if exists checkins_own_all on public.checkins;

-- Guarded: these tables may not exist on every live schema variant
-- (platform_settings is key/value live; audit_logs/storage may be absent).
do $$
begin
  if to_regclass('public.platform_settings') is not null then
    execute 'drop policy if exists settings_super_write on public.platform_settings';
  end if;
  if to_regclass('public.audit_logs') is not null then
    execute 'drop policy if exists audit_super_read on public.audit_logs';
  end if;
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists flyers_admin_write on storage.objects';
    execute 'drop policy if exists flyers_admin_update on storage.objects';
    execute 'drop policy if exists proofs_read on storage.objects';
    execute 'drop policy if exists event_covers_admin_write on storage.objects';
    execute 'drop policy if exists event_covers_admin_update on storage.objects';
  end if;
end $$;

-- Sweep: drop any remaining policy (unknown/legacy names) that references
-- either helper overload, so the DROP FUNCTIONs below cannot be blocked.
-- The canonical policy set for every app table is recreated below.
do $$
declare
  pol record;
begin
  for pol in
    select distinct n.nspname as schema_name, c.relname as table_name,
           p.polname as policy_name
    from pg_depend d
    join pg_policy p on p.oid = d.objid
    join pg_class c on c.oid = p.polrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_proc f on f.oid = d.refobjid
    join pg_namespace fn on fn.oid = f.pronamespace
    where d.classid = 'pg_policy'::regclass
      and d.refclassid = 'pg_proc'::regclass
      and fn.nspname = 'public'
      and f.proname in ('is_super_admin', 'is_active_admin')
  loop
    execute format('drop policy if exists %I on %I.%I',
                   pol.policy_name, pol.schema_name, pol.table_name);
  end loop;
end $$;

-- Drop BOTH signatures (zero-arg and uuid; the uuid drop also removes the
-- default-argument variant, which is the same identity argument list).
drop function if exists public.is_super_admin();
drop function if exists public.is_super_admin(uuid);
drop function if exists public.is_active_admin();
drop function if exists public.is_active_admin(uuid);

-- Canonical helpers (status-aware). The default makes zero-arg calls in
-- policies work, and explicit-uid calls keep working for older live code.
create function public.is_super_admin(uid uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = uid and role = 'super_admin'
      and coalesce(status, 'active') = 'active'
  );
$$;

create function public.is_active_admin(uid uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = uid and role in ('admin', 'super_admin')
      and coalesce(status, 'active') = 'active'
  );
$$;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.events enable row level security;
alter table public.ticket_categories enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
alter table public.tickets enable row level security;
alter table public.checkins enable row level security;

-- Profiles: organiser/super identity public; customer profiles visible to
-- self + Super Admin (so Super Admin can search a signed-up email).
drop policy if exists profiles_read on public.profiles;
drop policy if exists profiles_public_read on public.profiles;
create policy profiles_read on public.profiles for select
  using (role <> 'customer' or id = auth.uid() or public.is_super_admin());

-- Super Admin updates any profile (promote/demote/suspend by email search).
drop policy if exists profiles_super_write on public.profiles;
create policy profiles_super_write on public.profiles for all
  using (public.is_super_admin()) with check (public.is_super_admin());

-- Self-signup: own profile only, always customer.
drop policy if exists profiles_self_insert on public.profiles;
create policy profiles_self_insert on public.profiles for insert
  with check (id = auth.uid() and role = 'customer');

-- Admins rows: public read (organiser pages + bank details at checkout);
-- own row for organiser/super; Super Admin may insert/delete the row for a
-- user they promote/demote.
drop policy if exists admins_public_read on public.admins;
create policy admins_public_read on public.admins for select using (true);

drop policy if exists admins_own_write on public.admins;
create policy admins_own_write on public.admins for all
  using ((id = auth.uid() and public.is_active_admin()) or public.is_super_admin())
  with check ((id = auth.uid() and public.is_active_admin()) or public.is_super_admin());

-- Events/categories: owner (incl. Super Admin as owner) writes own;
-- Super Admin can also manage any event.
drop policy if exists events_public_read on public.events;
create policy events_public_read on public.events for select
  using (status = 'published' or admin_id = auth.uid() or public.is_super_admin());

drop policy if exists events_own_write on public.events;
create policy events_own_write on public.events for insert
  with check ((admin_id = auth.uid() and public.is_active_admin()) or public.is_super_admin());

drop policy if exists events_own_update on public.events;
create policy events_own_update on public.events for update
  using (admin_id = auth.uid() or public.is_super_admin())
  with check (admin_id = auth.uid() or public.is_super_admin());

drop policy if exists events_own_delete on public.events;
create policy events_own_delete on public.events for delete
  using (admin_id = auth.uid() or public.is_super_admin());

drop policy if exists categories_public_read on public.ticket_categories;
create policy categories_public_read on public.ticket_categories for select
  using (
    public.is_super_admin() or admin_id = auth.uid()
    or exists (select 1 from public.events e where e.id = event_id and e.status = 'published')
  );

drop policy if exists categories_own_write on public.ticket_categories;
create policy categories_own_write on public.ticket_categories for all
  using (admin_id = auth.uid() or public.is_super_admin())
  with check ((admin_id = auth.uid() and public.is_active_admin()) or public.is_super_admin());

-- Orders/payments/tickets/checkins: owner organiser (incl. Super Admin's
-- own events) + Super Admin platform-wide.
drop policy if exists orders_own_read on public.orders;
create policy orders_own_read on public.orders for select
  using (customer_id = auth.uid() or admin_id = auth.uid() or public.is_super_admin());

drop policy if exists orders_own_update on public.orders;
create policy orders_own_update on public.orders for update
  using (admin_id = auth.uid() or public.is_super_admin())
  with check (admin_id = auth.uid() or public.is_super_admin());

drop policy if exists orders_own_delete on public.orders;
create policy orders_own_delete on public.orders for delete
  using (admin_id = auth.uid() or public.is_super_admin());

drop policy if exists payments_own_read on public.payments;
create policy payments_own_read on public.payments for select
  using (
    admin_id = auth.uid() or public.is_super_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
  );

drop policy if exists payments_own_update on public.payments;
create policy payments_own_update on public.payments for update
  using (admin_id = auth.uid() or public.is_super_admin())
  with check (admin_id = auth.uid() or public.is_super_admin());

drop policy if exists tickets_own_all on public.tickets;
create policy tickets_own_all on public.tickets for all
  using (admin_id = auth.uid() or public.is_super_admin())
  with check ((admin_id = auth.uid() and public.is_active_admin()) or public.is_super_admin());

drop policy if exists checkins_own_all on public.checkins;
create policy checkins_own_all on public.checkins for all
  using (admin_id = auth.uid() or public.is_super_admin())
  with check (admin_id = auth.uid() or public.is_super_admin());

-- Recreate the guarded policies dropped above (only where the table exists;
-- platform_settings data itself is not touched -- live table is key/value).
do $$
begin
  if to_regclass('public.platform_settings') is not null then
    execute 'alter table public.platform_settings enable row level security';
    execute 'drop policy if exists settings_public_read on public.platform_settings';
    execute 'create policy settings_public_read on public.platform_settings for select using (true)';
    execute 'drop policy if exists settings_super_write on public.platform_settings';
    execute 'create policy settings_super_write on public.platform_settings for all '
         || 'using (public.is_super_admin()) with check (public.is_super_admin())';
  end if;
  if to_regclass('public.audit_logs') is not null then
    execute 'alter table public.audit_logs enable row level security';
    execute 'drop policy if exists audit_super_read on public.audit_logs';
    execute 'create policy audit_super_read on public.audit_logs for select '
         || 'using (public.is_super_admin())';
  end if;
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists flyers_admin_write on storage.objects';
    execute 'create policy flyers_admin_write on storage.objects for insert '
         || 'with check (bucket_id = ''flyers'' and public.is_active_admin())';
    execute 'drop policy if exists flyers_admin_update on storage.objects';
    execute 'create policy flyers_admin_update on storage.objects for update '
         || 'using (bucket_id = ''flyers'' and public.is_active_admin())';
    execute 'drop policy if exists proofs_read on storage.objects';
    execute 'create policy proofs_read on storage.objects for select '
         || 'using (bucket_id = ''payment-proofs'' and public.is_active_admin())';
    -- Legacy bucket name seen on the live project; harmless if unused.
    execute 'drop policy if exists event_covers_admin_write on storage.objects';
    execute 'create policy event_covers_admin_write on storage.objects for insert '
         || 'with check (bucket_id = ''event-covers'' and public.is_active_admin())';
    execute 'drop policy if exists event_covers_admin_update on storage.objects';
    execute 'create policy event_covers_admin_update on storage.objects for update '
         || 'using (bucket_id = ''event-covers'' and public.is_active_admin())';
  end if;
end $$;

-- Ensure the Super Admin has an organiser row (slug from email prefix;
-- they can edit slug/bank in Super Admin -> My page & bank).
insert into public.admins (id, slug, display_name, email)
select p.id,
       coalesce(nullif(regexp_replace(split_part(p.email, '@', 1), '[^a-z0-9-]', '-', 'g'), ''), 'thetakeover'),
       coalesce(nullif(p.display_name, ''), split_part(p.email, '@', 1)),
       p.email
from public.profiles p
where p.role = 'super_admin'
on conflict (id) do nothing;
