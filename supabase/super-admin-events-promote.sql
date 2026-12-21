-- ============================================================================
-- thetakeover.fun — Super Admin events + promote-by-email (run once in
-- Supabase SQL Editor, project "ticket" ref laxzettwuqhwejxpixvp).
-- Idempotent and defensive about older live columns (full_name/is_active,
-- role 'organizer', key/value platform_settings). Safe to re-run.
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

-- ---------- helper functions (status-aware) ----------
create or replace function public.is_super_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'super_admin'
      and coalesce(status, 'active') = 'active'
  );
$$;

create or replace function public.is_active_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'super_admin')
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
drop policy if exists orders_own_update on public.orders;
create policy orders_own_update on public.orders for update
  using (admin_id = auth.uid() or public.is_super_admin())
  with check (admin_id = auth.uid() or public.is_super_admin());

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
