-- ============================================================================
-- thetakeover.fun — ALIGN LIVE SCHEMA (run this ONE file)
-- Supabase Dashboard -> SQL Editor -> project "ticket"
-- (ref laxzettwuqhwejxpixvp) -> paste ALL of this -> Run.
--
-- Why: the live database was created by an older schema, so it is missing
-- columns the app uses (e.g. events.admin_id -> "Could not find the
-- 'admin_id' column of 'events' in the schema cache" when the Super Admin
-- created "The takeover 2.0"). This migration aligns EVERY app table with
-- the app: profiles, admins, events, ticket_categories, orders, payments,
-- tickets, checkins, platform_settings, audit_logs.
--
-- It SUPERSEDES customer-accounts.sql, fix-profile-columns.sql and
-- super-admin-events-promote.sql — you do not need to run those separately.
-- Idempotent (safe to re-run) and non-destructive: it never deletes rows.
-- It adds missing tables/columns, backfills from legacy column names
-- (full_name, organizer_id, image_url, receipt_url, ...), relaxes legacy
-- NOT NULLs that would block app inserts, normalises role/status values,
-- recreates helper functions + RLS policies + storage buckets
-- (flyers / payment-proofs / avatars for organiser logos), and finally
-- tells PostgREST to reload its schema cache.
--
-- After running: hard-refresh thetakeover.fun and retry creating the event.
-- ============================================================================

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. Tables (created only if a table is missing entirely)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key,
  username text, email text not null default '', display_name text not null default '',
  avatar_url text not null default '', brand_name text not null default '',
  role text not null default 'customer', status text not null default 'active',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.admins (
  id uuid primary key, slug text, display_name text not null default '',
  email text not null default '', bio text not null default '',
  logo_url text not null default '', brand_name text not null default '',
  bank_name text not null default '', bank_account_number text not null default '',
  bank_account_name text not null default '',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(), admin_id uuid,
  title text not null default '', slug text, description text not null default '',
  starts_at timestamptz, venue text not null default '', city text not null default '',
  flyer_url text not null default '', gradient text not null default '',
  status text not null default 'draft',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.ticket_categories (
  id uuid primary key default gen_random_uuid(), admin_id uuid, event_id uuid,
  name text not null default '', description text not null default '',
  price numeric(12,2) not null default 0, quantity int not null default 0,
  sale_start timestamptz, sale_end timestamptz, max_per_order int not null default 5,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(), reference text,
  admin_id uuid, event_id uuid, category_id uuid, customer_id uuid,
  customer_name text not null default '', customer_email text not null default '',
  customer_phone text not null default '', quantity int not null default 1,
  unit_price numeric(12,2) not null default 0, total numeric(12,2) not null default 0,
  status text not null default 'pending', proof_url text not null default '',
  reject_reason text not null default '',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(), order_id uuid, admin_id uuid,
  amount numeric(12,2) not null default 0, method text not null default 'bank_transfer',
  proof_url text not null default '', status text not null default 'pending',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(), code text,
  order_id uuid, admin_id uuid, event_id uuid, category_id uuid,
  status text not null default 'valid', checked_in_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.checkins (
  id uuid primary key default gen_random_uuid(), ticket_id uuid, admin_id uuid,
  event_id uuid, scanned_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.platform_settings (
  id int primary key default 1, platform_name text not null default 'The Takeover',
  maintenance boolean not null default false,
  commission_percent numeric(5,2) not null default 0,
  admin_registration_note text not null default '',
  updated_at timestamptz not null default now()
);
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(), actor_id uuid,
  action text not null default '', entity text not null default '',
  entity_id text not null default '', detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- ============================================================================
-- 2. Every column the app reads/writes (added if missing on legacy tables)
-- ============================================================================
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists email text not null default '';
alter table public.profiles add column if not exists display_name text not null default '';
alter table public.profiles add column if not exists avatar_url text not null default '';
alter table public.profiles add column if not exists brand_name text not null default '';
alter table public.profiles add column if not exists role text not null default 'customer';
alter table public.profiles add column if not exists status text not null default 'active';
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

alter table public.admins add column if not exists slug text;
alter table public.admins add column if not exists display_name text not null default '';
alter table public.admins add column if not exists email text not null default '';
alter table public.admins add column if not exists bio text not null default '';
alter table public.admins add column if not exists logo_url text not null default '';
-- Presented-by / brand name, shown as "by <brand_name>" (e.g. by Abdomazine TV).
alter table public.admins add column if not exists brand_name text not null default '';
alter table public.admins add column if not exists bank_name text not null default '';
alter table public.admins add column if not exists bank_account_number text not null default '';
alter table public.admins add column if not exists bank_account_name text not null default '';
alter table public.admins add column if not exists created_at timestamptz not null default now();
alter table public.admins add column if not exists updated_at timestamptz not null default now();

-- events.admin_id is the column whose absence broke event creation.
alter table public.events add column if not exists admin_id uuid;
alter table public.events add column if not exists title text not null default '';
alter table public.events add column if not exists slug text;
alter table public.events add column if not exists description text not null default '';
alter table public.events add column if not exists starts_at timestamptz;
alter table public.events add column if not exists venue text not null default '';
alter table public.events add column if not exists city text not null default '';
alter table public.events add column if not exists flyer_url text not null default '';
alter table public.events add column if not exists gradient text not null default '';
alter table public.events add column if not exists status text not null default 'draft';
alter table public.events add column if not exists created_at timestamptz not null default now();
alter table public.events add column if not exists updated_at timestamptz not null default now();

alter table public.ticket_categories add column if not exists admin_id uuid;
alter table public.ticket_categories add column if not exists event_id uuid;
alter table public.ticket_categories add column if not exists name text not null default '';
alter table public.ticket_categories add column if not exists description text not null default '';
alter table public.ticket_categories add column if not exists price numeric(12,2) not null default 0;
alter table public.ticket_categories add column if not exists quantity int not null default 0;
alter table public.ticket_categories add column if not exists sale_start timestamptz;
alter table public.ticket_categories add column if not exists sale_end timestamptz;
alter table public.ticket_categories add column if not exists max_per_order int not null default 5;
alter table public.ticket_categories add column if not exists created_at timestamptz not null default now();
alter table public.ticket_categories add column if not exists updated_at timestamptz not null default now();

alter table public.orders add column if not exists reference text;
alter table public.orders add column if not exists admin_id uuid;
alter table public.orders add column if not exists event_id uuid;
alter table public.orders add column if not exists category_id uuid;
alter table public.orders add column if not exists customer_id uuid;
alter table public.orders add column if not exists customer_name text not null default '';
alter table public.orders add column if not exists customer_email text not null default '';
alter table public.orders add column if not exists customer_phone text not null default '';
alter table public.orders add column if not exists quantity int not null default 1;
alter table public.orders add column if not exists unit_price numeric(12,2) not null default 0;
alter table public.orders add column if not exists total numeric(12,2) not null default 0;
alter table public.orders add column if not exists status text not null default 'pending';
alter table public.orders add column if not exists proof_url text not null default '';
alter table public.orders add column if not exists reject_reason text not null default '';
alter table public.orders add column if not exists created_at timestamptz not null default now();
alter table public.orders add column if not exists updated_at timestamptz not null default now();

alter table public.payments add column if not exists order_id uuid;
alter table public.payments add column if not exists admin_id uuid;
alter table public.payments add column if not exists amount numeric(12,2) not null default 0;
alter table public.payments add column if not exists method text not null default 'bank_transfer';
alter table public.payments add column if not exists proof_url text not null default '';
alter table public.payments add column if not exists status text not null default 'pending';
alter table public.payments add column if not exists created_at timestamptz not null default now();
alter table public.payments add column if not exists updated_at timestamptz not null default now();

alter table public.tickets add column if not exists code text;
alter table public.tickets add column if not exists order_id uuid;
alter table public.tickets add column if not exists admin_id uuid;
alter table public.tickets add column if not exists event_id uuid;
alter table public.tickets add column if not exists category_id uuid;
alter table public.tickets add column if not exists status text not null default 'valid';
alter table public.tickets add column if not exists checked_in_at timestamptz;
alter table public.tickets add column if not exists created_at timestamptz not null default now();
alter table public.tickets add column if not exists updated_at timestamptz not null default now();

alter table public.checkins add column if not exists ticket_id uuid;
alter table public.checkins add column if not exists admin_id uuid;
alter table public.checkins add column if not exists event_id uuid;
alter table public.checkins add column if not exists scanned_by uuid;
alter table public.checkins add column if not exists created_at timestamptz not null default now();
alter table public.checkins add column if not exists updated_at timestamptz not null default now();

-- platform_settings is key/value on the live DB; add the typed columns the
-- app uses alongside them instead of replacing the table.
alter table public.platform_settings add column if not exists id int;
alter table public.platform_settings add column if not exists platform_name text not null default 'The Takeover';
alter table public.platform_settings add column if not exists maintenance boolean not null default false;
alter table public.platform_settings add column if not exists commission_percent numeric(5,2) not null default 0;
alter table public.platform_settings add column if not exists admin_registration_note text not null default '';
alter table public.platform_settings add column if not exists updated_at timestamptz not null default now();

alter table public.audit_logs add column if not exists actor_id uuid;
alter table public.audit_logs add column if not exists action text not null default '';
alter table public.audit_logs add column if not exists entity text not null default '';
alter table public.audit_logs add column if not exists entity_id text not null default '';
alter table public.audit_logs add column if not exists detail jsonb not null default '{}'::jsonb;
alter table public.audit_logs add column if not exists created_at timestamptz not null default now();
alter table public.audit_logs add column if not exists updated_at timestamptz not null default now();

-- ============================================================================
-- 3. Drop every existing policy on app tables (canonical set recreated in
--    section 10) so helper functions can be replaced without ambiguity.
-- ============================================================================
do $$
declare pol record;
begin
  for pol in
    select schemaname, tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles','admins','events','ticket_categories','orders',
                        'payments','tickets','checkins','platform_settings','audit_logs')
  loop
    execute format('drop policy if exists %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  end loop;
  -- Storage policies mentioning our buckets (unknown legacy names included).
  if to_regclass('storage.objects') is not null then
    for pol in
      select p.polname as policyname
      from pg_policy p
      where p.polrelid = 'storage.objects'::regclass
        and (coalesce(pg_get_expr(p.polqual, p.polrelid), '') ||
             coalesce(pg_get_expr(p.polwithcheck, p.polrelid), ''))
            ~ '(flyers|payment-proofs|avatars|event-covers)'
    loop
      execute format('drop policy if exists %I on storage.objects', pol.policyname);
    end loop;
  end if;
end $$;

-- ============================================================================
-- 4. Type alignment: legacy text columns that must be uuid / timestamptz /
--    numeric / int / boolean for app inserts. Each conversion is guarded;
--    a column with unconvertible values is left alone with a notice.
-- ============================================================================
do $$
declare
  spec record; cur text;
begin
  for spec in
    select * from (values
      ('profiles','id','uuid'), ('admins','id','uuid'),
      ('events','id','uuid'), ('events','admin_id','uuid'),
      ('events','starts_at','timestamptz'), ('events','created_at','timestamptz'),
      ('ticket_categories','id','uuid'), ('ticket_categories','admin_id','uuid'),
      ('ticket_categories','event_id','uuid'), ('ticket_categories','price','numeric(12,2)'),
      ('ticket_categories','quantity','int'), ('ticket_categories','max_per_order','int'),
      ('ticket_categories','sale_start','timestamptz'), ('ticket_categories','sale_end','timestamptz'),
      ('orders','id','uuid'), ('orders','admin_id','uuid'), ('orders','event_id','uuid'),
      ('orders','category_id','uuid'), ('orders','customer_id','uuid'),
      ('orders','quantity','int'), ('orders','unit_price','numeric(12,2)'),
      ('orders','total','numeric(12,2)'), ('orders','created_at','timestamptz'),
      ('payments','id','uuid'), ('payments','order_id','uuid'), ('payments','admin_id','uuid'),
      ('payments','amount','numeric(12,2)'), ('payments','created_at','timestamptz'),
      ('tickets','id','uuid'), ('tickets','order_id','uuid'), ('tickets','admin_id','uuid'),
      ('tickets','event_id','uuid'), ('tickets','category_id','uuid'),
      ('tickets','checked_in_at','timestamptz'), ('tickets','created_at','timestamptz'),
      ('checkins','id','uuid'), ('checkins','ticket_id','uuid'), ('checkins','admin_id','uuid'),
      ('checkins','event_id','uuid'), ('checkins','scanned_by','uuid'),
      ('checkins','created_at','timestamptz'),
      ('platform_settings','maintenance','boolean'),
      ('platform_settings','commission_percent','numeric(5,2)'),
      ('audit_logs','id','uuid'), ('audit_logs','actor_id','uuid'),
      ('audit_logs','created_at','timestamptz')
    ) as t(tbl, col, target)
  loop
    select data_type into cur from information_schema.columns
    where table_schema = 'public' and table_name = spec.tbl and column_name = spec.col;
    if cur in ('text', 'character varying', 'character') then
      begin
        execute format('alter table public.%I alter column %I type %s using nullif(%I::text, '''')::%s',
                       spec.tbl, spec.col, spec.target, spec.col, spec.target);
      exception when others then
        raise notice 'align: could not convert %.% to % (%)', spec.tbl, spec.col, spec.target, sqlerrm;
      end;
    end if;
  end loop;
end $$;

-- ============================================================================
-- 5. Backfill app columns from legacy column names (only where the legacy
--    column exists and the app column is still empty).
-- ============================================================================
do $$
declare m record;
begin
  for m in
    select * from (values
      -- profiles
      ('profiles','display_name','full_name'), ('profiles','display_name','name'),
      ('profiles','avatar_url','avatar'), ('profiles','avatar_url','image_url'),
      ('profiles','avatar_url','logo_url'), ('profiles','username','user_name'),
      ('profiles','brand_name','brand'), ('profiles','brand_name','presented_by'),
      ('profiles','brand_name','organization_name'), ('profiles','brand_name','organisation_name'),
      -- admins (organiser page + bank + logo)
      ('admins','display_name','name'), ('admins','display_name','full_name'),
      ('admins','logo_url','avatar_url'), ('admins','logo_url','avatar'),
      ('admins','logo_url','logo'), ('admins','logo_url','image_url'),
      ('admins','brand_name','brand'), ('admins','brand_name','presented_by'),
      ('admins','brand_name','organization_name'), ('admins','brand_name','organisation_name'),
      ('admins','bank_name','bank'), ('admins','bank_account_number','account_number'),
      ('admins','bank_account_name','account_name'),
      -- events
      ('events','admin_id','organizer_id'), ('events','admin_id','organiser_id'),
      ('events','admin_id','owner_id'), ('events','admin_id','created_by'),
      ('events','admin_id','user_id'), ('events','title','name'),
      ('events','starts_at','event_date'), ('events','starts_at','start_date'),
      ('events','starts_at','date'), ('events','starts_at','start_time'),
      ('events','venue','location'), ('events','flyer_url','image_url'),
      ('events','flyer_url','cover_url'), ('events','flyer_url','poster_url'),
      ('events','flyer_url','flyer'), ('events','slug','event_slug'),
      -- ticket_categories (ticket prices live here)
      ('ticket_categories','admin_id','organizer_id'), ('ticket_categories','admin_id','organiser_id'),
      ('ticket_categories','admin_id','owner_id'), ('ticket_categories','name','title'),
      ('ticket_categories','price','amount'), ('ticket_categories','quantity','capacity'),
      ('ticket_categories','quantity','total_quantity'), ('ticket_categories','quantity','available'),
      ('ticket_categories','max_per_order','max_quantity'),
      -- orders
      ('orders','admin_id','organizer_id'), ('orders','admin_id','organiser_id'),
      ('orders','admin_id','owner_id'), ('orders','customer_id','user_id'),
      ('orders','customer_id','buyer_id'), ('orders','category_id','ticket_category_id'),
      ('orders','customer_name','name'), ('orders','customer_name','full_name'),
      ('orders','customer_email','email'), ('orders','customer_phone','phone'),
      ('orders','quantity','qty'), ('orders','total','amount'),
      ('orders','total','total_amount'), ('orders','unit_price','price'),
      ('orders','proof_url','receipt_url'), ('orders','proof_url','payment_proof'),
      ('orders','proof_url','proof'), ('orders','proof_url','screenshot_url'),
      ('orders','reject_reason','rejection_reason'), ('orders','reference','order_reference'),
      -- payments
      ('payments','admin_id','organizer_id'), ('payments','admin_id','organiser_id'),
      ('payments','amount','total'), ('payments','proof_url','receipt_url'),
      ('payments','proof_url','payment_proof'), ('payments','method','payment_method'),
      -- tickets
      ('tickets','admin_id','organizer_id'), ('tickets','admin_id','organiser_id'),
      ('tickets','code','ticket_code'), ('tickets','category_id','ticket_category_id'),
      ('tickets','checked_in_at','used_at'),
      -- checkins
      ('checkins','admin_id','organizer_id'), ('checkins','scanned_by','checked_by'),
      ('checkins','scanned_by','scanner_id'),
      -- audit_logs
      ('audit_logs','actor_id','user_id'), ('audit_logs','entity','entity_type')
    ) as t(tbl, target, legacy)
  loop
    if exists (select 1 from information_schema.columns
               where table_schema='public' and table_name=m.tbl and column_name=m.legacy)
       and exists (select 1 from information_schema.columns
               where table_schema='public' and table_name=m.tbl and column_name=m.target) then
      begin
        execute format(
          'update public.%I set %I = %I where (%I is null or %I::text = '''') and %I is not null',
          m.tbl, m.target, m.legacy, m.target, m.target, m.legacy);
      exception when others then
        raise notice 'align: backfill %.% from % skipped (%)', m.tbl, m.target, m.legacy, sqlerrm;
      end;
    end if;
  end loop;
end $$;

-- Boolean legacy flags -> status text.
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema='public'
             and table_name='profiles' and column_name='is_active') then
    update public.profiles
    set status = case when is_active is false then 'suspended' else 'active' end
    where status is null or status = '';
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public'
             and table_name='events' and column_name='is_published') then
    execute 'update public.events set status = case when is_published then ''published'' else ''draft'' end '
         || 'where status is null or status = ''''';
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public'
             and table_name='events' and column_name='published') then
    execute 'update public.events set status = case when published then ''published'' else ''draft'' end '
         || 'where status is null or status = ''''';
  end if;
end $$;

-- Profiles for auth users who never got one (trigger was legacy/broken).
-- Always customer here; promotion stays a deliberate Super Admin action.
insert into public.profiles (id, username, email, display_name, role, status)
select u.id,
       coalesce(nullif(regexp_replace(split_part(u.email, '@', 1), '[^a-z0-9_]', '', 'g'), ''), 'user')
         || '_' || left(replace(u.id::text, '-', ''), 8),
       coalesce(u.email, ''),
       coalesce(u.raw_user_meta_data ->> 'display_name', split_part(coalesce(u.email, ''), '@', 1), ''),
       'customer', 'active'
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

-- Fill identity fields from auth (email search for promote-to-admin).
update public.profiles p
set email = coalesce(nullif(p.email, ''), u.email, ''),
    display_name = coalesce(nullif(p.display_name, ''),
      u.raw_user_meta_data ->> 'display_name', split_part(coalesce(u.email, ''), '@', 1), ''),
    username = coalesce(nullif(p.username, ''),
      coalesce(nullif(regexp_replace(split_part(coalesce(u.email, 'user'), '@', 1), '[^a-z0-9_]', '', 'g'), ''), 'user')
        || '_' || left(replace(p.id::text, '-', ''), 8))
from auth.users u
where u.id = p.id and (p.email = '' or p.display_name = '' or p.username is null or p.username = '');

-- Organiser logo <-> profile avatar stay in sync for existing rows.
update public.admins a set logo_url = p.avatar_url
from public.profiles p
where p.id = a.id and (a.logo_url is null or a.logo_url = '') and coalesce(p.avatar_url, '') <> '';
update public.profiles p set avatar_url = a.logo_url
from public.admins a
where a.id = p.id and (p.avatar_url is null or p.avatar_url = '') and coalesce(a.logo_url, '') <> '';
update public.admins a set brand_name = p.brand_name
from public.profiles p
where p.id = a.id and (a.brand_name is null or a.brand_name = '') and coalesce(p.brand_name, '') <> '';
update public.profiles p set brand_name = a.brand_name
from public.admins a
where a.id = p.id and (p.brand_name is null or p.brand_name = '') and coalesce(a.brand_name, '') <> '';

-- Category/order/ticket owner falls back to the event owner.
update public.ticket_categories c set admin_id = e.admin_id
from public.events e where e.id = c.event_id and c.admin_id is null;
update public.orders o set admin_id = e.admin_id
from public.events e where e.id = o.event_id and o.admin_id is null;
update public.tickets t set admin_id = e.admin_id
from public.events e where e.id = t.event_id and t.admin_id is null;
update public.payments pay set admin_id = o.admin_id
from public.orders o where o.id = pay.order_id and pay.admin_id is null;

-- Sensible non-empty values for rows the UI renders.
update public.profiles set display_name = split_part(coalesce(nullif(email,''),'user'), '@', 1)
where display_name is null or display_name = '';
update public.admins set display_name = coalesce(nullif(display_name,''),
  (select p.display_name from public.profiles p where p.id = admins.id), 'Organiser')
where display_name is null or display_name = '';
update public.admins set slug = coalesce(
  nullif(trim(both '-' from regexp_replace(lower(display_name), '[^a-z0-9]+', '-', 'g')), ''),
  'organiser') || '-' || left(replace(id::text, '-', ''), 6)
where slug is null or slug = '';
update public.events set title = 'Untitled event' where title is null or title = '';
update public.events set slug = coalesce(
  nullif(trim(both '-' from regexp_replace(lower(title), '[^a-z0-9]+', '-', 'g')), ''), 'event')
  || '-' || left(replace(id::text, '-', ''), 6)
where slug is null or slug = '';
update public.events set starts_at = coalesce(created_at, now()) where starts_at is null;
update public.orders set reference = 'TKO-' || upper(left(replace(id::text, '-', ''), 6))
where reference is null or reference = '';
update public.tickets set code = 'TKT-' || upper(left(replace(id::text, '-', ''), 4))
  || '-' || upper(substr(replace(id::text, '-', ''), 5, 4))
where code is null or code = '';

-- Normalise role/status vocabularies to what the app understands.
update public.profiles set role = 'admin' where role in ('organizer', 'organiser');
update public.profiles set role = 'customer'
where role is null or role not in ('customer', 'admin', 'super_admin');
update public.profiles set status = 'active' where status is null or status not in ('active', 'suspended');
update public.events set status = 'published' where status in ('live', 'active', 'open');
update public.events set status = 'draft' where status is null or status not in ('draft', 'published');
update public.orders set status = 'approved' where status in ('paid', 'completed', 'confirmed');
update public.orders set status = 'rejected' where status in ('failed', 'cancelled', 'canceled', 'declined');
update public.orders set status = 'pending' where status is null or status not in ('pending', 'approved', 'rejected');
update public.payments set status = 'approved' where status in ('paid', 'completed', 'confirmed');
update public.payments set status = 'rejected' where status in ('failed', 'cancelled', 'canceled', 'declined');
update public.payments set status = 'pending' where status is null or status not in ('pending', 'approved', 'rejected');
update public.tickets set status = 'used' where status in ('checked_in', 'checked-in', 'redeemed');
update public.tickets set status = 'void' where status in ('cancelled', 'canceled', 'invalid');
update public.tickets set status = 'valid' where status is null or status not in ('valid', 'used', 'void');

-- ============================================================================
-- 6. Defaults + relax NOT NULLs. Legacy NOT NULL columns the app does not
--    send (and app columns legacy rows may lack) must not block inserts.
--    The app validates required fields; checks below guard value ranges.
-- ============================================================================
do $$
declare c record;
begin
  for c in
    select table_name, column_name from information_schema.columns
    where table_schema = 'public'
      and table_name in ('profiles','admins','events','ticket_categories','orders',
                         'payments','tickets','checkins','platform_settings','audit_logs')
      and column_name <> 'id' and is_nullable = 'NO'
  loop
    begin
      execute format('alter table public.%I alter column %I drop not null', c.table_name, c.column_name);
    exception when others then
      raise notice 'align: drop not null %.% skipped (%)', c.table_name, c.column_name, sqlerrm;
    end;
  end loop;
end $$;

alter table public.events alter column id set default gen_random_uuid();
alter table public.ticket_categories alter column id set default gen_random_uuid();
alter table public.orders alter column id set default gen_random_uuid();
alter table public.payments alter column id set default gen_random_uuid();
alter table public.tickets alter column id set default gen_random_uuid();
alter table public.checkins alter column id set default gen_random_uuid();
alter table public.audit_logs alter column id set default gen_random_uuid();
alter table public.profiles alter column role set default 'customer';
alter table public.profiles alter column status set default 'active';
alter table public.events alter column status set default 'draft';
alter table public.orders alter column status set default 'pending';
alter table public.payments alter column status set default 'pending';
alter table public.payments alter column method set default 'bank_transfer';
alter table public.tickets alter column status set default 'valid';
alter table public.ticket_categories alter column max_per_order set default 5;

-- Dedupe before unique indexes (keep the oldest row's value).
do $$
declare spec record;
begin
  for spec in select * from (values
    ('profiles','username'), ('admins','slug'), ('events','slug'),
    ('orders','reference'), ('tickets','code')
  ) as t(tbl, col)
  loop
    execute format(
      'update public.%I x set %I = x.%I || ''-'' || left(replace(x.id::text, ''-'', ''''), 6) '
      || 'where x.%I is not null and x.%I <> '''' and exists ('
      || '  select 1 from public.%I y where y.%I = x.%I and y.id::text < x.id::text)',
      spec.tbl, spec.col, spec.col, spec.col, spec.col, spec.tbl, spec.col, spec.col);
  end loop;
end $$;

create unique index if not exists profiles_username_key on public.profiles (username)
  where username is not null and username <> '';
create unique index if not exists profiles_email_lower_idx on public.profiles (lower(email));
create unique index if not exists admins_slug_key on public.admins (slug)
  where slug is not null and slug <> '';
create unique index if not exists events_slug_key on public.events (slug)
  where slug is not null and slug <> '';
create unique index if not exists orders_reference_key on public.orders (reference)
  where reference is not null and reference <> '';
create unique index if not exists tickets_code_key on public.tickets (code)
  where code is not null and code <> '';
create unique index if not exists platform_settings_id_key on public.platform_settings (id)
  where id is not null;

create index if not exists events_admin_idx on public.events (admin_id);
create index if not exists events_status_idx on public.events (status, starts_at);
create index if not exists categories_event_idx on public.ticket_categories (event_id);
create index if not exists categories_admin_idx on public.ticket_categories (admin_id);
create index if not exists orders_admin_idx on public.orders (admin_id, status);
create index if not exists orders_event_idx on public.orders (event_id);
create index if not exists orders_customer_idx on public.orders (customer_id, status);
create index if not exists payments_admin_idx on public.payments (admin_id, status);
create index if not exists payments_order_idx on public.payments (order_id);
create index if not exists tickets_admin_idx on public.tickets (admin_id, status);
create index if not exists tickets_event_idx on public.tickets (event_id);
create index if not exists tickets_order_idx on public.tickets (order_id);
create index if not exists checkins_ticket_idx on public.checkins (ticket_id);

-- ============================================================================
-- 7. Check constraints: drop legacy checks (they rejected 'super_admin'
--    before), add canonical ones NOT VALID so old rows cannot fail the run
--    while every new/updated row is enforced.
-- ============================================================================
do $$
declare c record;
begin
  for c in
    select con.conname, rel.relname as tbl
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where con.contype = 'c' and nsp.nspname = 'public'
      and rel.relname in ('profiles','admins','events','ticket_categories','orders',
                          'payments','tickets','checkins','platform_settings','audit_logs')
  loop
    execute format('alter table public.%I drop constraint if exists %I', c.tbl, c.conname);
  end loop;
end $$;

alter table public.profiles add constraint profiles_role_check
  check (role in ('customer', 'admin', 'super_admin')) not valid;
alter table public.profiles add constraint profiles_status_check
  check (status in ('active', 'suspended')) not valid;
alter table public.events add constraint events_status_check
  check (status in ('draft', 'published')) not valid;
alter table public.ticket_categories add constraint categories_price_check
  check (price >= 0 and quantity >= 0 and max_per_order > 0) not valid;
alter table public.orders add constraint orders_status_check
  check (status in ('pending', 'approved', 'rejected') and quantity > 0) not valid;
alter table public.payments add constraint payments_status_check
  check (status in ('pending', 'approved', 'rejected')) not valid;
alter table public.tickets add constraint tickets_status_check
  check (status in ('valid', 'used', 'void')) not valid;

-- Foreign keys (NOT VALID, each guarded): enforce tenant links for new rows
-- without failing on any legacy orphan rows.
do $$
declare fk record;
begin
  for fk in select * from (values
    ('profiles','id','auth','users','profiles_id_auth_fk'),
    ('admins','id','public','profiles','admins_id_profiles_fk'),
    ('events','admin_id','public','profiles','events_admin_fk'),
    ('ticket_categories','admin_id','public','profiles','categories_admin_fk'),
    ('ticket_categories','event_id','public','events','categories_event_fk'),
    ('orders','admin_id','public','profiles','orders_admin_fk'),
    ('orders','event_id','public','events','orders_event_fk'),
    ('orders','category_id','public','ticket_categories','orders_category_fk'),
    ('orders','customer_id','public','profiles','orders_customer_fk'),
    ('payments','order_id','public','orders','payments_order_fk'),
    ('payments','admin_id','public','profiles','payments_admin_fk'),
    ('tickets','order_id','public','orders','tickets_order_fk'),
    ('tickets','admin_id','public','profiles','tickets_admin_fk'),
    ('tickets','event_id','public','events','tickets_event_fk'),
    ('tickets','category_id','public','ticket_categories','tickets_category_fk'),
    ('checkins','ticket_id','public','tickets','checkins_ticket_fk'),
    ('checkins','admin_id','public','profiles','checkins_admin_fk'),
    ('checkins','event_id','public','events','checkins_event_fk'),
    ('checkins','scanned_by','public','profiles','checkins_scanned_by_fk'),
    ('audit_logs','actor_id','public','profiles','audit_actor_fk')
  ) as t(tbl, col, ref_schema, ref_tbl, fk_name)
  loop
    begin
      execute format(
        'alter table public.%I add constraint %I foreign key (%I) '
        || 'references %I.%I (id) on delete cascade not valid',
        fk.tbl, fk.fk_name, fk.col, fk.ref_schema, fk.ref_tbl);
    exception when others then
      raise notice 'align: FK % skipped (%)', fk.fk_name, sqlerrm;
    end;
  end loop;
end $$;

-- ============================================================================
-- 8. Helper functions: ONE canonical signature each. The live DB had
--    (uid uuid default auth.uid()) versions; creating zero-arg overloads
--    beside them caused ERROR 42725 ambiguity. Drop both, recreate one.
-- ============================================================================
drop function if exists public.is_super_admin();
drop function if exists public.is_super_admin(uuid);
drop function if exists public.is_active_admin();
drop function if exists public.is_active_admin(uuid);

create function public.is_super_admin(uid uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = uid and role = 'super_admin' and coalesce(status, 'active') = 'active'
  );
$$;

-- "Active admin" means organiser (admin or Super Admin), never a customer.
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

-- updated_at maintenance.
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare tbl text;
begin
  foreach tbl in array array['profiles','admins','events','ticket_categories','orders',
                             'payments','tickets','checkins','platform_settings','audit_logs']
  loop
    execute format('drop trigger if exists %I on public.%I', tbl || '_set_updated_at', tbl);
    execute format('create trigger %I before update on public.%I '
                   || 'for each row execute function public.set_updated_at()',
                   tbl || '_set_updated_at', tbl);
  end loop;
end $$;

-- New auth user -> customer profile. Body adapts to legacy full_name /
-- is_active columns when they exist so old NOT NULLs are satisfied too.
do $$
declare
  cols text := 'id, username, email, display_name, role, status';
  vals text := 'new.id, '
    || 'coalesce(nullif(regexp_replace(split_part(coalesce(new.email, ''user''), ''@'', 1), ''[^a-z0-9_]'', '''', ''g''), ''''), ''user'')'
    || ' || ''_'' || left(replace(new.id::text, ''-'', ''''), 8), '
    || 'coalesce(new.email, ''''), '
    || 'coalesce(new.raw_user_meta_data ->> ''display_name'', split_part(coalesce(new.email, ''''), ''@'', 1), ''''), '
    || '''customer'', ''active''';
begin
  if exists (select 1 from information_schema.columns where table_schema='public'
             and table_name='profiles' and column_name='full_name') then
    cols := cols || ', full_name';
    vals := vals || ', coalesce(new.raw_user_meta_data ->> ''display_name'', split_part(coalesce(new.email, ''''), ''@'', 1), '''')';
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public'
             and table_name='profiles' and column_name='is_active') then
    cols := cols || ', is_active';
    vals := vals || ', true';
  end if;
  execute 'create or replace function public.handle_new_user() returns trigger '
       || 'language plpgsql security definer set search_path = public as $fn$ '
       || 'begin insert into public.profiles (' || cols || ') values (' || vals || ') '
       || 'on conflict (id) do nothing; return new; end; $fn$';
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- A signed-in user may edit their own profile (name/avatar) but can never
-- promote themselves: role/status changes require the Super Admin (or SQL).
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_super_admin() then
    if new.role is distinct from old.role or new.status is distinct from old.status then
      raise exception 'Only the Super Admin can change account role or status.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_guard_update on public.profiles;
create trigger profiles_guard_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- Customer order lookup by reference + email (no public SELECT on orders).
create or replace function public.lookup_order(p_reference text, p_email text)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare v_order public.orders;
begin
  select * into v_order from public.orders
  where upper(reference) = upper(trim(p_reference))
    and lower(customer_email) = lower(trim(p_email))
  limit 1;
  if not found then return null; end if;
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

-- ============================================================================
-- 9. Seed platform settings (typed row id=1) + Super Admin organiser row.
--    Dynamic because live platform_settings also has key/value columns.
-- ============================================================================
do $$
declare
  cols text := 'id, platform_name, maintenance, commission_percent, admin_registration_note';
  vals text := '1, ''The Takeover'', false, 0, '
    || '''Public sign-up creates a customer account. Organisers are promoted by the Super Admin.''';
begin
  if exists (select 1 from information_schema.columns where table_schema='public'
             and table_name='platform_settings' and column_name='key') then
    cols := cols || ', key'; vals := vals || ', ''platform''';
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public'
             and table_name='platform_settings' and column_name='value') then
    cols := cols || ', value'; vals := vals || ', ''{}''';
  end if;
  execute 'insert into public.platform_settings (' || cols || ') values (' || vals || ') '
       || 'on conflict do nothing';
  update public.platform_settings set id = 1 where id is null
    and not exists (select 1 from public.platform_settings where id = 1);
end $$;

insert into public.admins (id, slug, display_name, email, logo_url, brand_name)
select p.id,
       case when exists (select 1 from public.admins a
                         where a.slug = base.slug and a.id <> p.id)
            then base.slug || '-' || left(replace(p.id::text, '-', ''), 6)
            else base.slug end,
       coalesce(nullif(p.display_name, ''), split_part(p.email, '@', 1), 'Super Admin'),
       p.email, coalesce(p.avatar_url, ''), coalesce(p.brand_name, '')
from public.profiles p
cross join lateral (
  select coalesce(
    nullif(trim(both '-' from regexp_replace(
      lower(split_part(coalesce(nullif(p.email, ''), 'thetakeover'), '@', 1)),
      '[^a-z0-9]+', '-', 'g')), ''), 'thetakeover') as slug
) base
where p.role = 'super_admin'
on conflict (id) do nothing;

-- ============================================================================
-- 10. Row Level Security — canonical policy set.
--     Public: published events/categories, organiser pages (incl. logo).
--     Customer: own profile/orders/tickets, insert pending order + proof.
--     Organiser (admin + Super Admin as organiser): own events, ticket
--     categories/prices, orders (approve/reject), tickets, scanner.
--     Super Admin: everything, incl. promote/demote by email search.
-- ============================================================================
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

create policy profiles_read on public.profiles for select
  using (role <> 'customer' or id = auth.uid() or public.is_super_admin());
create policy profiles_self_insert on public.profiles for insert
  with check (id = auth.uid() and role = 'customer' and coalesce(status, 'active') = 'active');
create policy profiles_self_update on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_super_write on public.profiles for all
  using (public.is_super_admin()) with check (public.is_super_admin());

create policy admins_public_read on public.admins for select using (true);
create policy admins_own_write on public.admins for all
  using ((id = auth.uid() and public.is_active_admin()) or public.is_super_admin())
  with check ((id = auth.uid() and public.is_active_admin()) or public.is_super_admin());

create policy events_public_read on public.events for select
  using (status = 'published' or admin_id = auth.uid() or public.is_super_admin());
create policy events_own_insert on public.events for insert
  with check ((admin_id = auth.uid() and public.is_active_admin()) or public.is_super_admin());
create policy events_own_update on public.events for update
  using (admin_id = auth.uid() or public.is_super_admin())
  with check (admin_id = auth.uid() or public.is_super_admin());
create policy events_own_delete on public.events for delete
  using (admin_id = auth.uid() or public.is_super_admin());

create policy categories_public_read on public.ticket_categories for select
  using (
    admin_id = auth.uid() or public.is_super_admin()
    or exists (select 1 from public.events e where e.id = event_id and e.status = 'published')
  );
create policy categories_own_write on public.ticket_categories for all
  using (admin_id = auth.uid() or public.is_super_admin())
  with check ((admin_id = auth.uid() and public.is_active_admin()) or public.is_super_admin());

create policy orders_customer_insert on public.orders for insert
  with check (
    status = 'pending' and customer_id = auth.uid()
    and exists (select 1 from public.events e
                where e.id = event_id and e.status = 'published' and e.admin_id = admin_id)
  );
create policy orders_own_read on public.orders for select
  using (customer_id = auth.uid() or admin_id = auth.uid() or public.is_super_admin());
create policy orders_own_update on public.orders for update
  using (admin_id = auth.uid() or public.is_super_admin())
  with check (admin_id = auth.uid() or public.is_super_admin());
create policy orders_own_delete on public.orders for delete
  using (admin_id = auth.uid() or public.is_super_admin());

create policy payments_customer_insert on public.payments for insert
  with check (
    status = 'pending'
    and exists (select 1 from public.orders o where o.id = order_id and o.admin_id = admin_id)
  );
create policy payments_own_read on public.payments for select
  using (
    admin_id = auth.uid() or public.is_super_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
  );
create policy payments_own_update on public.payments for update
  using (admin_id = auth.uid() or public.is_super_admin())
  with check (admin_id = auth.uid() or public.is_super_admin());

create policy tickets_own_all on public.tickets for all
  using (admin_id = auth.uid() or public.is_super_admin())
  with check ((admin_id = auth.uid() and public.is_active_admin()) or public.is_super_admin());
create policy tickets_customer_read on public.tickets for select
  using (exists (select 1 from public.orders o
                 where o.id = order_id and o.customer_id = auth.uid()));

create policy checkins_own_all on public.checkins for all
  using (admin_id = auth.uid() or public.is_super_admin())
  with check (admin_id = auth.uid() or public.is_super_admin());

create policy settings_public_read on public.platform_settings for select using (true);
create policy settings_super_write on public.platform_settings for all
  using (public.is_super_admin()) with check (public.is_super_admin());

create policy audit_super_read on public.audit_logs for select
  using (public.is_super_admin());
create policy audit_insert on public.audit_logs for insert
  with check (actor_id = auth.uid());

-- ============================================================================
-- 11. Storage: flyers (event covers), avatars (organiser logos / profile
--     pictures), payment-proofs (customer receipts). Public buckets because
--     the app stores public URLs; writes are role-gated. The app falls back
--     to inline images if an upload is ever refused, so flows never break.
-- ============================================================================
insert into storage.buckets (id, name, public) values
  ('flyers', 'flyers', true),
  ('avatars', 'avatars', true),
  ('payment-proofs', 'payment-proofs', true)
on conflict (id) do update set public = true;

create policy flyers_public_read on storage.objects for select
  using (bucket_id = 'flyers');
create policy flyers_admin_write on storage.objects for insert
  with check (bucket_id = 'flyers' and public.is_active_admin());
create policy flyers_admin_update on storage.objects for update
  using (bucket_id = 'flyers' and public.is_active_admin())
  with check (bucket_id = 'flyers' and public.is_active_admin());
create policy flyers_admin_delete on storage.objects for delete
  using (bucket_id = 'flyers' and public.is_active_admin());

create policy avatars_public_read on storage.objects for select
  using (bucket_id = 'avatars');
-- Any signed-in user may upload their own logo/avatar (organiser logo or
-- customer picture); only organisers/Super Admin logos are shown publicly.
create policy avatars_user_write on storage.objects for insert
  with check (bucket_id = 'avatars' and auth.uid() is not null);
create policy avatars_user_update on storage.objects for update
  using (bucket_id = 'avatars' and auth.uid() is not null)
  with check (bucket_id = 'avatars' and auth.uid() is not null);
create policy avatars_user_delete on storage.objects for delete
  using (bucket_id = 'avatars' and (public.is_active_admin() or auth.uid() is not null));

create policy proofs_customer_upload on storage.objects for insert
  with check (bucket_id = 'payment-proofs' and auth.uid() is not null);
create policy proofs_read on storage.objects for select
  using (bucket_id = 'payment-proofs' and auth.uid() is not null);
create policy proofs_admin_update on storage.objects for update
  using (bucket_id = 'payment-proofs' and public.is_active_admin())
  with check (bucket_id = 'payment-proofs' and public.is_active_admin());

-- ============================================================================
-- 12. Reload PostgREST schema cache (fixes "schema cache" errors) + report.
-- ============================================================================
notify pgrst, 'reload schema';

select 'align-live-schema complete' as result,
       (select count(*) from public.profiles) as profiles,
       (select count(*) from public.admins) as organisers,
       (select count(*) from public.events) as events,
       (select count(*) from public.ticket_categories) as ticket_categories,
       (select count(*) from public.orders) as orders,
       (select email from public.profiles where role = 'super_admin' limit 1) as super_admin_email,
       exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'events'
                 and column_name = 'admin_id') as events_admin_id_present,
       exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'admins'
                 and column_name = 'logo_url') as admins_logo_url_present,
       exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'admins'
                 and column_name = 'brand_name') as admins_brand_name_present;
