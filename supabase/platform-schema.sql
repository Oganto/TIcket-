-- ============================================================================
-- thetakeover.fun — Multi-Admin Event Ticketing Platform v1
-- Run this once in the Supabase SQL Editor of a FRESH project (existing data
-- is being cleared per the rebuild brief).
--
-- Tenant model: every admin-owned row carries admin_id = the organiser's
-- auth user id. Row Level Security enforces isolation in the database, not
-- just the UI. The Super Admin (profiles.role = 'super_admin') sees all.
-- No service-role key is ever used in the frontend.
--
-- Auth: CUSTOMERS sign up with real email + password (public sign-up is
-- always role='customer'). ORGANISERS are created only by the Super Admin
-- and log in with a username via hidden emails, e.g. eksubro@thetakeover.local.
-- The Super Admin is promoted by the platform owner himself in SQL.
-- IMPORTANT: in Supabase Dashboard ->
-- Authentication -> Providers -> Email, turn OFF "Confirm email", otherwise
-- the Super Admin's register-then-promote admin creation cannot complete
-- (there is no service-role key in the browser to create users directly).
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------- Tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  email text not null default '',
  display_name text not null default '',
  avatar_url text not null default '',
  brand_name text not null default '',
  role text not null default 'customer' check (role in ('super_admin', 'admin', 'customer')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now()
);

-- Public organiser profile + their own bank account (shown at checkout).
create table if not exists public.admins (
  id uuid primary key references public.profiles (id) on delete cascade,
  slug text not null unique,
  display_name text not null,
  email text not null default '',
  bio text not null default '',
  logo_url text not null default '',
  brand_name text not null default '',
  bank_name text not null default '',
  bank_account_number text not null default '',
  bank_account_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  slug text not null unique,
  description text not null default '',
  starts_at timestamptz not null,
  venue text not null default '',
  city text not null default '',
  flyer_url text not null default '',
  gradient text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now()
);
create index if not exists events_admin_idx on public.events (admin_id);
create index if not exists events_status_idx on public.events (status, starts_at);

create table if not exists public.ticket_categories (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null,
  description text not null default '',
  price numeric(12, 2) not null default 0 check (price >= 0),
  quantity int not null default 0 check (quantity >= 0),
  sale_start timestamptz,
  sale_end timestamptz,
  max_per_order int not null default 5 check (max_per_order > 0),
  created_at timestamptz not null default now()
);
create index if not exists categories_event_idx on public.ticket_categories (event_id);
create index if not exists categories_admin_idx on public.ticket_categories (admin_id);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  admin_id uuid not null references public.profiles (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  category_id uuid not null references public.ticket_categories (id) on delete cascade,
  customer_id uuid references public.profiles (id) on delete set null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null default '',
  quantity int not null check (quantity > 0),
  unit_price numeric(12, 2) not null,
  total numeric(12, 2) not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  proof_url text not null default '',
  reject_reason text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists orders_admin_idx on public.orders (admin_id, status);
create index if not exists orders_event_idx on public.orders (event_id);
create index if not exists orders_customer_idx on public.orders (customer_id, status);

-- Payment record per order (manual bank transfer in v1; ready for
-- automated providers later — add provider/provider_ref columns then).
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  admin_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(12, 2) not null,
  method text not null default 'bank_transfer',
  proof_url text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);
create index if not exists payments_admin_idx on public.payments (admin_id, status);

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  order_id uuid not null references public.orders (id) on delete cascade,
  admin_id uuid not null references public.profiles (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  category_id uuid not null references public.ticket_categories (id) on delete cascade,
  status text not null default 'valid' check (status in ('valid', 'used', 'void')),
  checked_in_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists tickets_admin_idx on public.tickets (admin_id, status);
create index if not exists tickets_event_idx on public.tickets (event_id);

create table if not exists public.checkins (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  admin_id uuid not null references public.profiles (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  scanned_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table if not exists public.platform_settings (
  id int primary key default 1 check (id = 1),
  platform_name text not null default 'The Takeover',
  maintenance boolean not null default false,
  commission_percent numeric(5, 2) not null default 0,
  admin_registration_note text not null default 'Public sign-up creates a customer account. Organiser accounts are created only by the Super Admin.',
  updated_at timestamptz not null default now()
);
insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id),
  action text not null,
  entity text not null default '',
  entity_id text not null default '',
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------- Helpers ----------
create or replace function public.is_super_admin(uid uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = uid and role = 'super_admin' and status = 'active'
  );
$$;

create or replace function public.is_active_admin(uid uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = uid and status = 'active'
      and role in ('admin', 'super_admin')
  );
$$;

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.events enable row level security;
alter table public.ticket_categories enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
alter table public.tickets enable row level security;
alter table public.checkins enable row level security;
alter table public.platform_settings enable row level security;
alter table public.audit_logs enable row level security;

-- profiles: public can read basic identity (needed to render organiser
-- pages); only Super Admin creates/edits/suspends/deletes profiles, except
-- a user may read their own row. Register-then-promote inserts run as the
-- Super Admin, so insert is super-admin-only.
drop policy if exists profiles_public_read on public.profiles;
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select
  using (role <> 'customer' or id = auth.uid() or public.is_super_admin());
drop policy if exists profiles_super_write on public.profiles;
create policy profiles_super_write on public.profiles for all
  using (public.is_super_admin()) with check (public.is_super_admin());
-- Self-signup: a newly registered user may create ONLY their own profile,
-- always as a CUSTOMER. Organisers are created only by the Super Admin;
-- super_admin promotion is done by the platform owner in SQL.
-- See supabase/customer-accounts.sql for existing databases.
drop policy if exists profiles_self_insert on public.profiles;
create policy profiles_self_insert on public.profiles for insert
  with check (id = auth.uid() and role = 'customer' and status = 'active');
-- Self profile edits (name/avatar/brand). Role/status changes are blocked
-- for non-super-admins by the guard trigger in align-live-schema.sql;
-- fresh installs should run that file too (it is idempotent).
drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

-- admins: public read (slug, display name, bank details shown at checkout);
-- an admin edits only their own row; Super Admin manages all.
drop policy if exists admins_public_read on public.admins;
create policy admins_public_read on public.admins for select using (true);
drop policy if exists admins_own_write on public.admins;
create policy admins_own_write on public.admins for all
  using ((id = auth.uid() and public.is_active_admin()) or public.is_super_admin())
  with check ((id = auth.uid() and public.is_active_admin()) or public.is_super_admin());

-- events: public reads published; owner CRUD own; Super Admin all.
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

-- ticket_categories: public reads categories of published events;
-- owner CRUD own; Super Admin all.
drop policy if exists categories_public_read on public.ticket_categories;
create policy categories_public_read on public.ticket_categories for select
  using (
    admin_id = auth.uid() or public.is_super_admin()
    or exists (select 1 from public.events e where e.id = event_id and e.status = 'published')
  );
drop policy if exists categories_own_write on public.ticket_categories;
create policy categories_own_write on public.ticket_categories for all
  using (admin_id = auth.uid() or public.is_super_admin())
  with check ((admin_id = auth.uid() and public.is_active_admin()) or public.is_super_admin());

-- orders: customers (anon) may INSERT a pending order for a published
-- event only. Nobody anon can read orders back directly — customers use
-- the lookup_order() RPC below (reference + email). Owner reads/updates
-- own; Super Admin all.
drop policy if exists orders_customer_insert on public.orders;
create policy orders_customer_insert on public.orders for insert
  with check (
    status = 'pending'
    and customer_id = auth.uid()
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.status = 'published' and e.admin_id = admin_id
    )
  );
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

-- payments: anon insert tied to a just-created pending order; owner/super read+update.
drop policy if exists payments_customer_insert on public.payments;
create policy payments_customer_insert on public.payments for insert
  with check (
    status = 'pending'
    and exists (select 1 from public.orders o where o.id = order_id and o.admin_id = admin_id)
  );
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

-- tickets: never public. Owner issues/reads/voids/checks-in own; Super Admin all.
-- Customers receive their tickets only via lookup_order().
drop policy if exists tickets_own_all on public.tickets;
create policy tickets_own_all on public.tickets for all
  using (admin_id = auth.uid() or public.is_super_admin())
  with check ((admin_id = auth.uid() and public.is_active_admin()) or public.is_super_admin());
drop policy if exists tickets_customer_read on public.tickets;
create policy tickets_customer_read on public.tickets for select
  using (
    exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
  );

-- checkins: owner/super only.
drop policy if exists checkins_own_all on public.checkins;
create policy checkins_own_all on public.checkins for all
  using (admin_id = auth.uid() or public.is_super_admin())
  with check (admin_id = auth.uid() or public.is_super_admin());

-- platform_settings: public read (platform name, maintenance banner);
-- Super Admin writes.
drop policy if exists settings_public_read on public.platform_settings;
create policy settings_public_read on public.platform_settings for select using (true);
drop policy if exists settings_super_write on public.platform_settings;
create policy settings_super_write on public.platform_settings for all
  using (public.is_super_admin()) with check (public.is_super_admin());

-- audit_logs: Super Admin reads; authenticated admins may append their actions.
drop policy if exists audit_super_read on public.audit_logs;
create policy audit_super_read on public.audit_logs for select using (public.is_super_admin());
drop policy if exists audit_insert on public.audit_logs;
create policy audit_insert on public.audit_logs for insert
  with check (actor_id = auth.uid());

-- ---------- Customer order lookup (reference + email) ----------
-- Security-definer RPC so anon customers can retrieve exactly their own
-- order + tickets without any public SELECT policy on orders/tickets.
create or replace function public.lookup_order(p_reference text, p_email text)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders
  where upper(reference) = upper(trim(p_reference))
    and lower(customer_email) = lower(trim(p_email))
  limit 1;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'order', to_jsonb(v_order),
    'tickets', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.created_at)
      from public.tickets t
      where t.order_id = v_order.id and t.status <> 'void'
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.lookup_order(text, text) from public;
grant execute on function public.lookup_order(text, text) to anon, authenticated;

-- ---------- Storage buckets ----------
-- flyers: public read (event covers). payment-proofs: customers upload;
-- NOTE proofs contain bank details — keep reads restricted to the owning
-- admin + Super Admin in production by making the bucket private and using
-- signed URLs. The v1 frontend stores the public URL returned on upload,
-- so if you make the bucket private, switch proof viewing to signed URLs.
insert into storage.buckets (id, name, public)
values ('flyers', 'flyers', true), ('payment-proofs', 'payment-proofs', true),
       ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists flyers_public_read on storage.objects;
create policy flyers_public_read on storage.objects for select
  using (bucket_id = 'flyers');
drop policy if exists flyers_admin_write on storage.objects;
create policy flyers_admin_write on storage.objects for insert
  with check (bucket_id = 'flyers' and public.is_active_admin());
drop policy if exists flyers_admin_update on storage.objects;
create policy flyers_admin_update on storage.objects for update
  using (bucket_id = 'flyers' and public.is_active_admin());

drop policy if exists avatars_public_read on storage.objects;
create policy avatars_public_read on storage.objects for select
  using (bucket_id = 'avatars');
drop policy if exists avatars_user_write on storage.objects;
create policy avatars_user_write on storage.objects for insert
  with check (bucket_id = 'avatars' and auth.uid() is not null);
drop policy if exists avatars_user_update on storage.objects;
create policy avatars_user_update on storage.objects for update
  using (bucket_id = 'avatars' and auth.uid() is not null)
  with check (bucket_id = 'avatars' and auth.uid() is not null);

drop policy if exists proofs_customer_upload on storage.objects;
create policy proofs_customer_upload on storage.objects for insert
  with check (bucket_id = 'payment-proofs');
drop policy if exists proofs_read on storage.objects;
create policy proofs_read on storage.objects for select
  using (bucket_id = 'payment-proofs' and public.is_active_admin());

-- ============================================================================
-- PROMOTE THE SUPER ADMIN (run after registering oganto in the app / Auth):
--   1. Authentication -> Users -> Add user:
--        email: oganto@thetakeover.local   password: <choose a strong one>
--        (tick "Auto Confirm User")
--   2. Then run, replacing the email if you chose a different username:
--
-- insert into public.profiles (id, username, role, status)
-- select id, 'oganto', 'super_admin', 'active' from auth.users
-- where email = 'oganto@thetakeover.local'
-- on conflict (id) do update set role = 'super_admin', status = 'active';
--
-- insert into public.admins (id, slug, display_name)
-- select id, 'oganto', 'Oganto (Super Admin)' from auth.users
-- where email = 'oganto@thetakeover.local'
-- on conflict (id) do nothing;
-- ============================================================================
