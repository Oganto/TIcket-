-- ============================================================================
-- thetakeover.fun — customer accounts (run once in Supabase SQL Editor,
-- project "ticket" ref laxzettwuqhwejxpixvp). Idempotent: safe to re-run.
--
-- Account model:
--   * Public sign-up (email + password) = CUSTOMER. Buys tickets, uploads
--     payment screenshot, gets QR by email + under My Tickets on approval.
--   * Organiser ('admin') accounts are created ONLY by the Super Admin.
--   * Super Admin is promoted by the platform owner himself in SQL, e.g.
--       update public.profiles set role = 'super_admin'
--       where email = '<owner email>';
--     (If the owner signed up as a customer first, that one update is all
--     it takes. Nobody is auto-promoted by the app.)
-- ============================================================================

-- ---------- profiles: customer role + contact fields ----------
alter table public.profiles add column if not exists email text not null default '';
alter table public.profiles add column if not exists display_name text not null default '';
alter table public.profiles alter column role set default 'customer';
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('super_admin', 'admin', 'customer'));

-- is_active_admin must mean ORGANISER (admin/super_admin), never a customer,
-- otherwise customers could write events/flyers through organiser policies.
create or replace function public.is_active_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and status = 'active'
      and role in ('admin', 'super_admin')
  );
$$;

-- profiles RLS: organiser/super profiles are public identity; customer
-- profiles (with emails) are visible only to themselves + Super Admin.
drop policy if exists profiles_public_read on public.profiles;
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select
  using (role <> 'customer' or id = auth.uid() or public.is_super_admin());

-- Self-signup creates ONLY your own profile, always as customer.
drop policy if exists profiles_self_insert on public.profiles;
create policy profiles_self_insert on public.profiles for insert
  with check (id = auth.uid() and role = 'customer' and status = 'active');

-- ---------- orders: link to the customer account ----------
alter table public.orders
  add column if not exists customer_id uuid references public.profiles (id) on delete set null;
create index if not exists orders_customer_idx on public.orders (customer_id, status);

-- A signed-in customer inserts a pending order for a published event,
-- tied to their own account. (No guest checkout.)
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

-- Customers read their own orders; organiser reads own-event orders; super all.
drop policy if exists orders_own_read on public.orders;
create policy orders_own_read on public.orders for select
  using (customer_id = auth.uid() or admin_id = auth.uid() or public.is_super_admin());

-- Payments: customer can read the payment record of their own order.
drop policy if exists payments_own_read on public.payments;
create policy payments_own_read on public.payments for select
  using (
    admin_id = auth.uid() or public.is_super_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
  );

-- Tickets: customer reads tickets on their own orders (QR under My Tickets).
-- Issuing/voiding/check-in stay organiser-only via tickets_own_all.
drop policy if exists tickets_customer_read on public.tickets;
create policy tickets_customer_read on public.tickets for select
  using (
    exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
  );

-- Organiser row writes: own row + organiser role (fixes operator precedence).
drop policy if exists admins_own_write on public.admins;
create policy admins_own_write on public.admins for all
  using ((id = auth.uid() and public.is_active_admin()) or public.is_super_admin())
  with check ((id = auth.uid() and public.is_active_admin()) or public.is_super_admin());

update public.platform_settings
set admin_registration_note =
  'Public sign-up creates a customer account. Organiser accounts are created only by the Super Admin.'
where id = 1;

-- NOTE: anyone who signed up while the old organiser self-signup was live
-- has role='admin'. Review and demote non-organisers, e.g.:
--   select id, username, email, role, created_at from public.profiles order by created_at;
--   update public.profiles set role = 'customer' where username = '<not-an-organiser>';
--   delete from public.admins where id in (select id from public.profiles where role = 'customer');
