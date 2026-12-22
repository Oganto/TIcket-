import { Suspense, lazy, useEffect, useState, type FormEvent } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import {
  Ban, CalendarDays, CreditCard, Landmark, LayoutDashboard, Pencil, Plus, RotateCcw, ScanLine,
  Search, Settings, ShieldCheck, Ticket, Trash2, UserCheck, UserMinus, Users, Wallet,
} from 'lucide-react'
import { useStore, type AdminInput } from '../store'
import { Avatar, DashboardShell, Empty, Field, LogoUpload, Modal, Stat, StatusPill } from '../components/ui'
import { OrdersTable, RevenueBars } from '../components/orders'
import type { AdminUser } from '../types'
import { MyEvents, MyOrders, MySettings } from './AdminDashboard'

const Scanner = lazy(() => import('./Scanner'))
import { fmtDate, ngn, presentedBy, slugify } from '../utils'

const nav = [
  { to: '/super-admin', label: 'Overview', icon: <LayoutDashboard size={16} aria-hidden /> },
  { to: '/super-admin/my-events', label: 'My events', icon: <Plus size={16} aria-hidden /> },
  { to: '/super-admin/my-orders', label: 'My orders', icon: <CreditCard size={16} aria-hidden /> },
  { to: '/super-admin/scanner', label: 'Scanner', icon: <ScanLine size={16} aria-hidden /> },
  { to: '/super-admin/profile', label: 'My page & bank', icon: <Landmark size={16} aria-hidden /> },
  { to: '/super-admin/admins', label: 'Admins', icon: <Users size={16} aria-hidden /> },
  { to: '/super-admin/events', label: 'All events', icon: <CalendarDays size={16} aria-hidden /> },
  { to: '/super-admin/orders', label: 'Orders & payments', icon: <CreditCard size={16} aria-hidden /> },
  { to: '/super-admin/settings', label: 'Settings', icon: <Settings size={16} aria-hidden /> },
]

export default function SuperAdminPage() {
  const { state, currentUser, ensureOrganiserRow } = useStore()
  const me = currentUser!
  const pending = state.orders.filter((o) => o.status === 'pending').length
  // Super Admin is also an organiser: ensure slug/bank row exists so they
  // can create events, take payments and scan tickets like any admin.
  useEffect(() => { void ensureOrganiserRow() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const navWithBadge = nav.map((n) => n.to.endsWith('/orders') ? { ...n, badge: pending } : n)
  return (
    <DashboardShell title="Super Admin" subtitle="Platform control · thetakeover.fun" nav={navWithBadge}>
      <Routes>
        <Route index element={<Overview />} />
        <Route path="my-events" element={<MyEvents adminId={me.id} />} />
        <Route path="my-orders" element={<MyOrders adminId={me.id} />} />
        <Route path="scanner" element={
          <Suspense fallback={<div className="skeleton h-72" aria-label="Loading scanner" />}>
            <Scanner adminId={me.id} />
          </Suspense>
        } />
        <Route path="profile" element={<MySettings adminId={me.id} />} />
        <Route path="admins" element={<Admins />} />
        <Route path="events" element={<AllEvents />} />
        <Route path="orders" element={<AllOrders />} />
        <Route path="settings" element={<GlobalSettings />} />
        <Route path="*" element={<Overview />} />
      </Routes>
    </DashboardShell>
  )
}

function Overview() {
  const { state } = useStore()
  const approved = state.orders.filter((o) => o.status === 'approved')
  const revenue = approved.reduce((n, o) => n + o.total, 0)
  const admins = state.admins.filter((a) => a.role === 'admin')
  const perAdmin = admins.map((a) => ({
    label: a.displayName,
    value: approved.filter((o) => o.adminId === a.id).reduce((n, o) => n + o.total, 0),
  })).sort((x, y) => y.value - x.value)
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Platform revenue" value={ngn(revenue)} sub="Approved orders, all organisers" icon={<Wallet size={18} aria-hidden />} />
        <Stat label="Orders" value={String(state.orders.length)} sub={`${state.orders.filter((o) => o.status === 'pending').length} pending verification`} icon={<CreditCard size={18} aria-hidden />} />
        <Stat label="Tickets issued" value={String(state.tickets.filter((t) => t.status !== 'void').length)} sub={`${state.tickets.filter((t) => t.status === 'used').length} checked in`} icon={<Ticket size={18} aria-hidden />} />
        <Stat label="Admins" value={String(admins.length)} sub={`${admins.filter((a) => a.status === 'active').length} active`} icon={<Users size={18} aria-hidden />} />
        <Stat label="Events" value={String(state.events.length)} sub={`${state.events.filter((e) => e.status === 'published').length} published`} icon={<CalendarDays size={18} aria-hidden />} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="text-lg font-extrabold">Revenue by organiser</h2>
          <div className="mt-4"><RevenueBars data={perAdmin} /></div>
        </section>
        <section className="card p-6">
          <h2 className="text-lg font-extrabold">Per-admin performance</h2>
          <div className="table-wrap mt-3">
            <table className="data !min-w-0">
              <thead><tr><th>Admin</th><th>Events</th><th>Orders</th><th>Revenue</th><th>Status</th></tr></thead>
              <tbody>
                {admins.map((a) => (
                  <tr key={a.id}>
                    <td><span className="flex items-center gap-2.5">
                      <Avatar name={a.displayName} logoUrl={a.logoUrl} size={46} width={68} rounded="xl" />
                      <span><Link className="font-bold text-white hover:underline" to={`/${a.slug}`}>{a.displayName}</Link>
                      <span className="block text-xs text-[#a1a1aa]">{a.brandName ? `by ${a.brandName} · ` : ''}/{a.slug}</span></span>
                    </span></td>
                    <td>{state.events.filter((e) => e.adminId === a.id).length}</td>
                    <td>{state.orders.filter((o) => o.adminId === a.id).length}</td>
                    <td className="font-bold">{ngn(approved.filter((o) => o.adminId === a.id).reduce((n, o) => n + o.total, 0))}</td>
                    <td><StatusPill status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Link to="/super-admin/my-events" className="btn btn-primary btn-sm mt-4"><Plus size={15} aria-hidden /> Create event</Link>
        <Link to="/super-admin/admins" className="btn btn-ghost btn-sm mt-4 ml-2"><UserCheck size={15} aria-hidden /> Promote admin</Link>
        </section>
      </div>
      <section>
        <h2 className="mb-4 text-lg font-extrabold">Latest orders across the platform</h2>
        <OrdersTable orders={[...state.orders].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 8)} showAdmin />
      </section>
    </div>
  )
}

function Admins() {
  const { state, saveAdmin, deleteAdmin, setAdminStatus, searchUserByEmail, promoteToAdmin, demoteAdmin, toast, confirm } = useStore()
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [form, setForm] = useState<AdminInput>({
    displayName: '', username: '', email: '', slug: '', bio: '', logoUrl: '', brandName: '',
    bankName: '', bankAccountNumber: '', bankAccountName: '', password: '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [searchEmail, setSearchEmail] = useState('')
  const [found, setFound] = useState<AdminUser | null>(null)
  const [searchMsg, setSearchMsg] = useState('')
  const [searching, setSearching] = useState(false)
  const admins = state.admins.filter((a) => a.role === 'admin')
  const set = (k: keyof AdminInput, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const open = (a: AdminUser) => {
    setError('')
    setEditing(a)
    setForm({
      displayName: a.displayName, username: a.username, email: a.email, slug: a.slug, bio: a.bio,
      logoUrl: a.logoUrl, brandName: a.brandName,
      bankName: a.bankName, bankAccountNumber: a.bankAccountNumber, bankAccountName: a.bankAccountName, password: '',
    })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!editing) return
    setBusy(true)
    const err = await saveAdmin(form, editing.id)
    setBusy(false)
    if (err) { setError(err); return }
    toast('Admin updated.')
    setEditing(null)
  }

  const search = async (e: FormEvent) => {
    e.preventDefault()
    setSearching(true); setSearchMsg(''); setFound(null)
    const result = await searchUserByEmail(searchEmail)
    setSearching(false)
    if (!result.user) {
      setSearchMsg(result.suggestionEmail
        ? `No account with ${result.searchedEmail}. Did you mean ${result.suggestionEmail}? Check the spelling — the user must sign up first, then search the exact email they used.`
        : 'No account with that email. This user must sign up first — then search their email here and promote them.')
      return
    }
    if (result.isTypoMatch) {
      setSearchMsg(`No account with ${result.searchedEmail}, but found ${result.matchedEmail} — the email spelling differs. Check it is the same person before promoting.`)
    }
    setFound(result.user)
  }

  const promote = async () => {
    if (!found) return
    setBusy(true)
    const { error: err, user } = await promoteToAdmin(found.email)
    setBusy(false)
    if (err) { setSearchMsg(err); return }
    toast(`${user?.displayName ?? found.displayName} is now an admin. They should log in again to see their dashboard and set their bank details.`)
    setFound(user); setSearchMsg('')
  }

  return (
    <div>
      <section className="card mb-6 p-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><UserCheck className="text-[#0fbf5f]" aria-hidden /> Promote a user to admin</h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#a1a1aa]">
          The user must sign up first with their email. Search that email here, then press
          <strong className="text-white"> Promote to admin</strong> — they get their own dashboard, public page at
          thetakeover.fun/their-slug, and set their own bank details. You never create passwords for admins.
        </p>
        <form onSubmit={search} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input className="input flex-1" type="email" required value={searchEmail}
            onChange={(e) => setSearchEmail(e.target.value)} placeholder="Email they signed up with"
            aria-label="Search user by email" autoComplete="off" />
          <button className="btn btn-primary" disabled={searching}>
            <Search size={16} aria-hidden /> {searching ? 'Searching…' : 'Search'}
          </button>
        </form>
        {searchMsg && <p className="mt-4 rounded-2xl bg-[#1a1a1a] px-4 py-3 text-sm font-semibold text-white" role="alert">{searchMsg}</p>}
        {found && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#141414] p-4">
            <div className="flex items-center gap-3">
              <Avatar name={found.displayName} logoUrl={found.logoUrl} size={58} width={88} rounded="xl" />
              <div>
                <p className="font-extrabold">{found.displayName}</p>
                <p className="text-sm text-[#a1a1aa]">{found.email} · current role: <strong className="text-white">{found.role === 'super_admin' ? 'Super Admin' : found.role}</strong></p>
              </div>
            </div>
            {found.role === 'customer' ? (
              <button className="btn btn-primary" onClick={promote} disabled={busy}>
                <UserCheck size={16} aria-hidden /> {busy ? 'Promoting…' : 'Promote to admin'}
              </button>
            ) : (
              <span className="chip">{found.role === 'admin' ? 'Already an admin' : 'Super Admin'}</span>
            )}
          </div>
        )}
      </section>

      {admins.length === 0 ? (
        <Empty title="No admins yet" body="Ask them to sign up first, then search their email above and promote them to admin." />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {admins.map((a) => (
            <article key={a.id} className="card p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar name={a.displayName} logoUrl={a.logoUrl} size={66} width={100} rounded="xl" />
                  <div>
                    <h3 className="font-extrabold">{a.displayName}</h3>
                    {a.brandName && <p className="text-sm font-bold text-[#0fbf5f]">by {a.brandName}</p>}
                    <p className="text-sm text-[#a1a1aa]">{a.email} · <Link className="font-semibold text-white hover:underline" to={`/${a.slug}`}>/{a.slug}</Link></p>
                  </div>
                </div>
                <StatusPill status={a.status} />
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl bg-[#1a1a1a] p-3"><dt className="label !mb-0">Events</dt><dd className="text-lg font-extrabold">{state.events.filter((e) => e.adminId === a.id).length}</dd></div>
                <div className="rounded-2xl bg-[#1a1a1a] p-3"><dt className="label !mb-0">Orders</dt><dd className="text-lg font-extrabold">{state.orders.filter((o) => o.adminId === a.id).length}</dd></div>
                <div className="rounded-2xl bg-[#1a1a1a] p-3"><dt className="label !mb-0">Revenue</dt><dd className="truncate text-lg font-extrabold">{ngn(state.orders.filter((o) => o.adminId === a.id && o.status === 'approved').reduce((n, o) => n + o.total, 0))}</dd></div>
              </dl>
              <p className="mt-3 text-sm text-[#a1a1aa]">
                {a.bankName ? `${a.bankName} · ${a.bankAccountNumber} · ${a.bankAccountName}` : 'No bank details yet — they set these in their dashboard.'}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button className="btn btn-ghost btn-sm" onClick={() => open(a)}><Pencil size={14} aria-hidden /> Edit</button>
                {a.status === 'active' ? (
                  <button className="btn btn-ghost btn-sm" onClick={async () => {
                    if (await confirm(`Suspend ${a.displayName}?`, 'They will lose dashboard access and their sales pause. Their public page and existing tickets stay visible.', 'Suspend')) {
                      await setAdminStatus(a.id, 'suspended'); toast(`${a.displayName} suspended.`, 'info')
                    }
                  }}><Ban size={14} aria-hidden /> Suspend</button>
                ) : (
                  <button className="btn btn-ghost btn-sm" onClick={async () => { await setAdminStatus(a.id, 'active'); toast(`${a.displayName} reactivated.`) }}>
                    <RotateCcw size={14} aria-hidden /> Reactivate
                  </button>
                )}
                <button className="btn btn-ghost btn-sm" onClick={async () => {
                  if (await confirm(`Demote ${a.displayName} to customer?`, 'They lose the organiser dashboard and public page. Their account stays as a normal customer; existing events/orders remain under their id.', 'Demote')) {
                    const err = await demoteAdmin(a.id)
                    if (err) toast(err, 'error'); else toast(`${a.displayName} is now a customer.`, 'info')
                  }
                }}><UserMinus size={14} aria-hidden /> Demote</button>
                <button className="btn btn-danger btn-sm" onClick={async () => {
                  if (await confirm(`Delete ${a.displayName}?`, 'This removes the admin profile and, in demo mode, all their events, orders and tickets. This cannot be undone.', 'Delete admin')) {
                    await deleteAdmin(a.id); toast(`${a.displayName} deleted.`, 'info')
                  }
                }}><Trash2 size={14} aria-hidden /> Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <Modal title={`Edit ${editing.displayName}`} onClose={() => setEditing(null)} wide>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <LogoUpload value={form.logoUrl} name={form.displayName || 'Organiser'}
                onChange={(url) => setForm((f) => ({ ...f, logoUrl: url }))} />
            </div>
            <Field label="Display name *"><input className="input" required value={form.displayName} onChange={(e) => set('displayName', e.target.value)} placeholder="Display name" /></Field>
            <Field label="Brand / presented-by name (optional)" hint="Shown as “by …” on their page, events and checkout.">
              <input className="input" value={form.brandName} onChange={(e) => set('brandName', e.target.value)} placeholder="e.g. Abdomazine TV" />
            </Field>
            <Field label="Username"><input className="input" required value={form.username} onChange={(e) => set('username', e.target.value.toLowerCase())} placeholder="username" /></Field>
            <Field label="Contact email"><input className="input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="Email address" /></Field>
            <Field label="Public slug" hint={`thetakeover.fun/${slugify(form.slug || form.username) || '…'}`}>
              <input className="input" value={form.slug} onChange={(e) => set('slug', e.target.value)} placeholder="public-page-name" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Bio"><textarea className="input" rows={2} value={form.bio} onChange={(e) => set('bio', e.target.value)} placeholder="What kind of events do they run?" /></Field>
            </div>
            <Field label="Bank name"><input className="input" value={form.bankName} onChange={(e) => set('bankName', e.target.value)} placeholder="Bank name" /></Field>
            <Field label="Account number"><input className="input" inputMode="numeric" value={form.bankAccountNumber} onChange={(e) => set('bankAccountNumber', e.target.value)} placeholder="10 digits" /></Field>
            <div className="sm:col-span-2">
              <Field label="Account name"><input className="input" value={form.bankAccountName} onChange={(e) => set('bankAccountName', e.target.value)} placeholder="As it appears at the bank" /></Field>
            </div>
            {error && <p className="rounded-2xl bg-[#1a1a1a] px-4 py-3 text-sm font-semibold text-white sm:col-span-2" role="alert">{error}</p>}
            <div className="flex gap-3 sm:col-span-2">
              <button type="button" className="btn btn-ghost flex-1" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn btn-primary flex-1" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

function AllEvents() {
  const { state } = useStore()
  const [q, setQ] = useState('')
  const events = state.events
    .filter((e) => `${e.title} ${e.city}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))
  return (
    <div>
      <input className="input mb-5 max-w-sm !rounded-full" value={q} onChange={(e) => setQ(e.target.value)}
        placeholder="Search all events…" aria-label="Search all events" />
      {events.length === 0 ? <Empty title="No events" body="No events match that search yet." /> : (
        <div className="card table-wrap">
          <table className="data">
            <thead><tr><th>Event</th><th>Organiser</th><th>Date</th><th>City</th><th>Categories</th><th>Tickets sold / remaining / total</th><th>Orders</th><th>Revenue</th><th>Status</th></tr></thead>
            <tbody>
              {events.map((e) => {
                const admin = state.admins.find((a) => a.id === e.adminId)
                const cats = state.categories.filter((c) => c.eventId === e.id)
                const totalQty = cats.reduce((n, c) => n + c.quantity, 0)
                const reserved = state.orders
                  .filter((o) => o.eventId === e.id && o.status !== 'rejected')
                  .reduce((n, o) => n + o.quantity, 0)
                const sold = state.orders
                  .filter((o) => o.eventId === e.id && o.status === 'approved')
                  .reduce((n, o) => n + o.quantity, 0)
                return (
                  <tr key={e.id}>
                    <td><Link className="font-bold text-white hover:underline" to={`/event/${e.slug}`}>{e.title}</Link>
                      <span className="block text-xs text-[#a1a1aa]">/event/{e.slug}</span></td>
                    <td>{admin ? `by ${presentedBy(admin)}` : '—'}</td>
                    <td>{fmtDate(e.startsAt)}</td>
                    <td>{e.city}</td>
                    <td>{cats.length}</td>
                    <td>{sold} / {Math.max(0, totalQty - reserved)} / {totalQty}</td>
                    <td>{state.orders.filter((o) => o.eventId === e.id).length}</td>
                    <td className="font-bold">{ngn(state.orders.filter((o) => o.eventId === e.id && o.status === 'approved').reduce((n, o) => n + o.total, 0))}</td>
                    <td><StatusPill status={e.status} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function AllOrders() {
  const { state } = useStore()
  const [filter, setFilter] = useState('all')
  const orders = [...state.orders]
    .filter((o) => filter === 'all' || o.status === filter)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  return (
    <div>
      <div className="pill-bar mb-5 w-fit" role="tablist" aria-label="Filter orders by status">
        {['all', 'pending', 'approved', 'rejected'].map((f) => (
          <button key={f} role="tab" aria-selected={filter === f}
            className={`navlink capitalize ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
            {f}{f === 'pending' && <span className="pill-badge">{state.orders.filter((o) => o.status === 'pending').length}</span>}
          </button>
        ))}
      </div>
      <OrdersTable orders={orders} showAdmin />
    </div>
  )
}

function GlobalSettings() {
  const { state, demo, saveSettings, resetDemo, toast, confirm } = useStore()
  const [form, setForm] = useState(state.settings)
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await saveSettings({ ...form, commissionPercent: Number(form.commissionPercent) || 0 })
      toast('Platform settings saved.')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save settings.', 'error')
    } finally { setBusy(false) }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form onSubmit={submit} className="card space-y-4 p-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><ShieldCheck className="text-white" aria-hidden /> Global settings</h2>
        <Field label="Platform name"><input className="input" value={form.platformName} onChange={(e) => setForm({ ...form, platformName: e.target.value })} /></Field>
        <Field label="Commission % (placeholder config)" hint="Stored for future automated payments. Manual bank transfer orders are not charged commission in v1.">
          <input className="input" type="number" min={0} max={100} step="0.5" value={form.commissionPercent}
            onChange={(e) => setForm({ ...form, commissionPercent: Number(e.target.value) })} />
        </Field>
        <Field label="Admin registration note">
          <textarea className="input" rows={3} value={form.adminRegistrationNote}
            onChange={(e) => setForm({ ...form, adminRegistrationNote: e.target.value })} />
        </Field>
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-[#1a1a1a] p-4">
          <span>
            <span className="block font-extrabold">Maintenance mode</span>
            <span className="text-sm text-[#a1a1aa]">Shows a banner site-wide and pauses new orders.</span>
          </span>
          <input type="checkbox" className="h-6 w-6 accent-[#0a0a0a]" checked={form.maintenance}
            onChange={(e) => setForm({ ...form, maintenance: e.target.checked })} aria-label="Maintenance mode" />
        </label>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
      </form>
      <div className="space-y-5">
        <section className="card p-6">
          <h2 className="text-lg font-extrabold">How admin promotion works</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#a1a1aa]">{state.settings.adminRegistrationNote}</p>
          <p className="mt-2 text-sm leading-relaxed text-[#a1a1aa]">
            The user signs up first as a customer. Then in Admins, search their email and press Promote to admin.
            They log in again, set their bank details, and create events. You can also create your own events under My events.
          </p>
        </section>
        {demo && (
          <section className="card p-6">
            <h2 className="text-lg font-extrabold">Demo data</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#a1a1aa]">Reset everything in this browser back to the seeded Super Admin, 3 bloggers, events and orders.</p>
            <button className="btn btn-danger mt-4" onClick={async () => {
              if (await confirm('Reset demo data?', 'All changes made in this browser will be lost and the original seed restored.', 'Reset demo')) {
                resetDemo(); toast('Demo data reset.', 'info')
              }
            }}><RotateCcw size={15} aria-hidden /> Reset demo data</button>
          </section>
        )}
      </div>
    </div>
  )
}
