# The Takeover — Multi-Admin Event Ticketing Platform v1

One website (**thetakeover.fun**), one **Super Admin**, many independent **event admins**
(start: 3 bloggers, scales to 100+ without rebuild). Each admin gets their own login,
public page (`thetakeover.fun/<slug>`), bank account, events, orders, customers, QR
tickets and scanner — isolated from every other admin in the UI **and** by Supabase
Row Level Security.

Stack: React + TypeScript + Vite + Tailwind CSS v4 + react-router + Supabase
(Auth/DB/Storage) + Lucide icons + `qrcode` + `@zxing/browser` camera scanner.
Deploys to Vercel as a static SPA.

## Run it (demo mode — no setup)

```bash
npm install
npm run dev
```

With no environment variables the app runs in **demo mode**: seeded Super Admin +
3 blogger admins + events/categories/orders, persisted in `localStorage`, labelled
in the footer. Reset anytime from Super Admin → Settings → Reset demo data.

### Demo accounts

| Role | Username | Password |
| --- | --- | --- |
| Super Admin | `oganto` | `takeover123` |
| Event admin (EKSUbro Media, `/eksubro`) | `eksubro` | `blogger123` |
| Event admin (Campus Vibes NG, `/campus-vibes`) | `campusvibes` | `blogger123` |
| Event admin (Lagos Nights, `/lagos-nights`) | `lagosnights` | `blogger123` |
| Customer (Adaeze) | `adaeze@example.com` | `customer123` |

Seeded orders to try: `TKO-DEMO01` / `adaeze@example.com` (approved, 2 QR tickets),
`TKO-DEMO02` / `tunde@example.com` (pending). Demo ticket `TKT-DEMO-0001` scans valid
once as EKSUbro, then reports "already used".

## What's inside

**Public** — `/` homepage (events across all admins, search + city/organiser filters),
`/<admin-slug>` organiser page, `/event/:slug` event page with categories, availability
and sale windows, `/order-lookup` (reference + email → status and QR tickets after
approval), `/login`, `/signup`, `/how-it-works`, `/terms`, `/privacy`, `/contact`, 404.

**Customers** — public sign-up (`/signup`, name + email + password) always creates a
**customer** account, never an organiser. Flow: sign up → pick event + ticket category/
quantity → checkout shows **that organiser's bank account** → pay by transfer → upload
payment screenshot → order sits **pending** under `/my-tickets` → organiser approves →
unique QR ticket(s) are **emailed to the customer** and appear under My Tickets
(downloadable). Organiser accounts are created **only by the Super Admin**; the Super
Admin is promoted by the platform owner himself in SQL (see schema footer).

**Super Admin** (`/super-admin`) — platform stats (revenue, orders, tickets, admins,
events), create/edit/suspend/reactivate/delete admins (name, username, email, slug,
bank details, password), all events/orders/payments tables with proof viewing and
approve/reject, per-admin performance, global settings (platform name, maintenance
mode, commission % placeholder config, admin-registration note).

**Event Admin** (`/dashboard`, own data only) — dashboard stats + revenue bars, event
CRUD (flyer upload or gradient cover, draft/published), ticket-category CRUD (NGN price,
quantity, sale window, max per order), orders with proof view + approve (generates a
unique QR ticket per quantity) / reject with reason, customers, tickets, camera QR
scanner (`@zxing/browser`) with manual-code fallback and valid / already-used /
wrong-event / unpaid / not-found / invalid results, reports (sales by event/category,
revenue, check-in rate), bank + profile/slug settings.

## Go live with Supabase

1. Create a **fresh** Supabase project (existing data is being cleared).
2. SQL Editor → run [`supabase/platform-schema.sql`](supabase/platform-schema.sql).
   It creates `profiles`, `admins`, `events`, `ticket_categories`, `orders`,
   `payments`, `tickets`, `checkins`, `platform_settings`, `audit_logs`, the
   `lookup_order(reference, email)` RPC, storage buckets `flyers` +
   `payment-proofs` + `avatars` (organiser logos), and all RLS policies.
3. Authentication → Providers → Email → **turn OFF "Confirm email"**.
   Admin creation uses *register-then-promote*: the Super Admin's browser signs the
   new admin up on a throwaway client (hidden email `username@thetakeover.local`),
   then inserts their profile + admin rows. Without a service-role key in the
   frontend (never put one there), this is the supported path — and it needs
   confirmations off. Alternative: create each admin in Authentication → Users
   yourself, then insert matching `profiles`/`admins` rows (see schema footer).
4. Create + promote the Super Admin: Authentication → Users → Add user
   `oganto@thetakeover.local` (Auto Confirm), then run the promotion SQL at the
   bottom of the schema file. (Or sign up on the site as a customer, then run
   `update public.profiles set role='super_admin' where email='<your email>';`.)
   **Existing/live databases:** run the ONE alignment migration
   [`supabase/align-live-schema.sql`](supabase/align-live-schema.sql) once in the
   SQL Editor — it adds every column the app uses (incl. `events.admin_id`,
   organiser `logo_url`/`brand_name` shown as “by …”), backfills legacy
   columns, recreates RLS/helpers/buckets and reloads the schema cache.
   It supersedes `customer-accounts.sql`, `fix-profile-columns.sql`,
   `super-admin-events-promote.sql` and `self-signup.sql`; do not run those.
5. **QR email (Brevo free tier; Resend fallback):** Brevo is the preferred
   provider and its free plan needs no paid upgrade for this use. The function
   uses Brevo whenever `BREVO_API_KEY` is set; Resend is used only when no
   Brevo key is configured.

   **Brevo setup**
   1. Create/sign in to a free Brevo account. In Brevo, go to
      **Settings → Senders, Domains & Dedicated IPs → Domains** and add
      `thetakeover.fun`.
   2. Brevo will show the DNS records for domain authentication. Add every
      record exactly as Brevo provides it at the domain's DNS host (typically
      a Brevo verification TXT record plus DKIM TXT/CNAME records; add a DMARC
      TXT record too if Brevo offers/recommends one), then return to Brevo and
      verify/authenticate the domain. DNS can take time to propagate.
      Do not send production tickets from an unverified domain/address: Brevo
      may reject the message or deliverability may suffer.
   3. Make sure `tickets@thetakeover.fun` is allowed as a sender under the
      authenticated domain (or verify that exact sender in Brevo if using a
      single-sender setup for an initial test).
   4. In Brevo, go to **SMTP & API → API Keys**, create an API key for this
      platform, and copy it once. Keep it secret: never commit it or put it in
      a `VITE_` frontend variable.
   5. Link the Supabase CLI to the project if needed, deploy the function, and
      set its secrets (replace the placeholder locally; do not commit the key):
      ```bash
      supabase link --project-ref <your-project-ref>
      supabase functions deploy send-ticket-email
      supabase secrets set \
        BREVO_API_KEY=<your Brevo API key> \
        TICKET_EMAIL_FROM="tickets@thetakeover.fun" \
        TICKET_EMAIL_SENDER_NAME="The Takeover"
      ```
      `TICKET_EMAIL_FROM` may also be `"The Takeover <tickets@thetakeover.fun>"`;
      if it contains a display name, that name is used. Otherwise
      `TICKET_EMAIL_SENDER_NAME` (or `TICKET_EMAIL_FROM_NAME`) supplies it.
   6. Test end to end: buy a ticket with an inbox you control, upload proof,
      approve it as the owning admin/Super Admin, and confirm the email arrives
      with one QR PNG attachment per ticket. Check Brevo's transactional logs
      and the Supabase Edge Function logs if it does not.

   **Resend fallback:** only if `BREVO_API_KEY` is absent, set
   `RESEND_API_KEY` instead (with the same `TICKET_EMAIL_FROM`; verify the
   domain in Resend, or omit the sender to use Resend's onboarding sender for
   testing):
   ```bash
   supabase secrets set RESEND_API_KEY=<your Resend key> \
     TICKET_EMAIL_FROM="The Takeover <tickets@thetakeover.fun>"
   ```

   Until a provider is configured, approval still issues QR tickets — the
   admin sees an "email not configured" note and the customer gets the QR
   under My Tickets + order lookup.
6. Copy `.env.example` to `.env` and fill `VITE_SUPABASE_URL` +
   `VITE_SUPABASE_ANON_KEY` (anon/public key only).
7. `npm run build` and deploy (below). Sign in as `oganto`, create the 3 blogger
   admins, hand each their username + password, and have them set bank details
   before publishing events.

### Security model

- Every admin-owned row carries `admin_id`; RLS enforces `admin_id = auth.uid()`
  for admins and full access for `super_admin`. Frontend filtering is a second layer.
- Customers sign up with real email; RLS forces self-signup profiles to
  `role='customer'`. A customer reads only their own orders/tickets
  (`orders.customer_id = auth.uid()`), inserts only pending orders tied to
  their account, and can also retrieve an order via the `lookup_order` RPC
  (reference + email must both match). Customer profiles/emails are not public.
- Public reads are limited to published events/categories and organiser public
  fields (including the bank account shown at checkout).
- Payment proofs: the schema creates `payment-proofs` as a public bucket so v1
  proof viewing works by URL. Proofs can show bank details — for production
  hardening, make the bucket private and switch proof viewing to signed URLs
  (noted in the schema).
- Availability counts in Supabase mode are computed from orders visible to the
  signed-in user; anonymous shoppers see category quantity but not other
  customers' orders (RLS). Oversell is still bounded at approval time by the
  organiser; add a `security definer` availability RPC if strict public
  remaining-counts become necessary.

## Deploy to Vercel

1. Push this folder to a **new** GitHub repo (do not reuse the old ticket repo).
2. Vercel → Add New Project → import the repo. Framework preset: Vite.
   Build command `npm run build`, output `dist` (defaults are fine;
   `vercel.json` already handles SPA rewrites + security headers, including
   `camera=(self)` so the QR scanner works).
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Project → Settings →
   Environment Variables (omit them only if you intentionally want demo mode live).
4. Attach the `thetakeover.fun` domain when ready to cut over from the old site.

## Project layout

```
src/
  App.tsx                 routes (lazy dashboards, /:slug organiser page)
  store.tsx               demo + Supabase data layer, toasts, confirm dialogs
  seed.ts                 demo seed (Super Admin + 3 bloggers + events/orders)
  supabase.ts             client + username -> hidden-email mapping
  components/ui.tsx       header/footer, cards, modal, stats, QR image
  components/orders.tsx   orders table (proof/approve/reject), revenue bars
  pages/Public.tsx        home, organiser, event + checkout, lookup, static
  pages/Auth.tsx          customer signup, login + role guards
  pages/Customer.tsx      My Tickets (orders, QR view/download)
  pages/SuperAdmin.tsx    overview, admins, all events/orders, settings
  pages/AdminDashboard.tsx  organiser dashboard (events, orders, reports…)
  pages/Scanner.tsx       camera QR scanner + manual entry (lazy, zxing)
supabase/platform-schema.sql          fresh-install schema
supabase/align-live-schema.sql        ONE alignment migration for existing/live databases (supersedes the older fix files)
supabase/functions/send-ticket-email/ QR email Edge Function (Brevo; Resend fallback)
```
