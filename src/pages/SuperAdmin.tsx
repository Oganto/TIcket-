import { useState, type FormEvent } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import {
  Ban, CalendarDays, CreditCard, LayoutDashboard, Pencil, Plus, RotateCcw, Settings,
  ShieldCheck, Ticket, Trash2, Users, Wallet,
} from 'lucide-react'
import { useStore, type AdminInput } from '../store'
import { DashboardShell, Empty, Field, Modal, Stat, StatusPill } from '../components/ui'
import { OrdersTable, RevenueBars } from '../components/orders'
import type { AdminUser } from '../types'
import { fmtDate, initials, ngn, slugify } from '../utils'

const nav = [
  { to: '/super-admin', label: 'Overview', icon: <LayoutDashboard size={16} aria-hidden /> },
  { to: '/super-admin/admins', label: 'Admins', icon: <Users size={16} aria-hidden /> },
  { to: '/super-admin/events', label: 'All events', icon: <CalendarDays size={16} aria-hidden /> },
  { to: '/super-admin/orders', label: 'Orders & payments', icon: <CreditCard size={16} aria-hidden /> },
  { to: '/super-admin/settings', label: 'Settings', icon: <Settings size={16} aria-hidden /> },
]

export default function SuperAdminPage() {
  const { state } = useStore()
  const pending = state.orders.filter((o) => o.status === 'pending').length
  const navWithBadge = nav.map((n) => n.to.endsWith('/orders') ? { ...n, badge: pending } : n)
  return (
    <DashboardShell title="Super Admin" subtitle="Platform control · thetakeover.fun" nav={navWithBadge}>
      <Routes>
        <Route index element={<Overview />} />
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
                    <td><Link className="font-bold text-[#b0124f] hover:underline" to={`/${a.slug}`}>{a.displayName}</Link>
                      <span className="block text-xs text-[#7a5c6b]">/{a.slug}</span></td>
                    <td>{state.events.filter((e) => e.adminId === a.id).length}</td>
                    <td>{state.orders.filter((o) => o.adminId === a.id).length}</td>
                    <td className="font-bold">{ngn(approved.filter((o) => o.adminId === a.id).reduce((n, o) => n + o.total, 0))}</td>
                    <td><StatusPill status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Link to="/super-admin/admins" className="btn btn-primary btn-sm mt-4"><Plus size={15} aria-hidden /> Create admin</Link>
        </section>
      </div>
      <section>
        <h2 className="mb-4 text-lg font-extrabold">Latest orders across the platform</h2>
        <OrdersTable orders={[...state.orders].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 8)} showAdmin />
      </section>
    </div>
  )
}

const blankAdmin: AdminInput = {
  displayName: '', username: '', email: '', slug: '', bio: '',
  bankName: '', bankAccountNumber: '', bankAccountName: '', password: '',
}

function Admins() {
  const { state, demo, saveAdmin, deleteAdmin, setAdminStatus, toast, confirm } = useStore()
  const [editing, setEditing] = useState<AdminUser | 'new' | null>(null)
  const [form, setForm] = useState<AdminInput>(blankAdmin)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const admins = state.admins.filter((a) => a.role === 'admin')
  const set = (k: keyof AdminInput, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const open = (a: AdminUser | 'new') => {
    setError('')
    setEditing(a)
    setForm(a === 'new' ? blankAdmin : {
      displayName: a.displayName, username: a.username, email: a.email, slug: a.slug, bio: a.bio,
      bankName: a.bankName, bankAccountNumber: a.bankAccountNumber, bankAccountName: a.bankAccountName, password: '',
    })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const err = await saveAdmin(form, editing === 'new' || !editing ? undefined : editing.id)
    setBusy(false)
    if (err) { setError(err); return }
    toast(editing === 'new' ? `Admin ${form.displayName} created — share their username and password with them.` : 'Admin updated.')
    setEditing(null)
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm leading-relaxed text-[#7a5c6b]">
          Only you create admin accounts. Each admin gets their own login, public page at
          <strong> thetakeover.fun/their-slug</strong>, bank account and isolated dashboard.
        </p>
        <button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} aria-hidden /> Create admin</button>
      </div>
      {admins.length === 0 ? (
        <Empty title="No admins yet" body="Create your first event admin — they will get their own dashboard, events and bank details."
          action={<button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} aria-hidden /> Create admin</button>} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {admins.map((a) => (
            <article key={a.id} className="card p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff6b4a] to-[#e91e63] font-extrabold text-white">{initials(a.displayName)}</span>
                  <div>
                    <h3 className="font-extrabold">{a.displayName}</h3>
                    <p className="text-sm text-[#7a5c6b]">@{a.username} · <Link className="font-semibold text-[#b0124f] hover:underline" to={`/${a.slug}`}>/{a.slug}</Link></p>
                  </div>
                </div>
                <StatusPill status={a.status} />
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl bg-[#fff1f2] p-3"><dt className="label !mb-0">Events</dt><dd className="text-lg font-extrabold">{state.events.filter((e) => e.adminId === a.id).length}</dd></div>
                <div className="rounded-2xl bg-[#fff1f2] p-3"><dt className="label !mb-0">Orders</dt><dd className="text-lg font-extrabold">{state.orders.filter((o) => o.adminId === a.id).length}</dd></div>
                <div className="rounded-2xl bg-[#fff1f2] p-3"><dt className="label !mb-0">Revenue</dt><dd className="truncate text-lg font-extrabold">{ngn(state.orders.filter((o) => o.adminId === a.id && o.status === 'approved').reduce((n, o) => n + o.total, 0))}</dd></div>
              </dl>
              <p className="mt-3 text-sm text-[#7a5c6b]">
                {a.bankName ? `${a.bankName} · ${a.bankAccountNumber} · ${a.bankAccountName}` : 'No bank details yet'}
                {a.email ? ` · ${a.email}` : ''}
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
                <button className="btn btn-danger btn-sm" onClick={async () => {
                  if (await confirm(`Delete ${a.displayName}?`, 'This removes the admin and, in demo mode, all their events, orders and tickets. This cannot be undone.', 'Delete admin')) {
                    await deleteAdmin(a.id); toast(`${a.displayName} deleted.`, 'info')
                  }
                }}><Trash2 size={14} aria-hidden /> Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <Modal title={editing === 'new' ? 'Create event admin' : `Edit ${editing.displayName}`} onClose={() => setEditing(null)} wide>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Display name *"><input className="input" required value={form.displayName} onChange={(e) => set('displayName', e.target.value)} placeholder="e.g. EKSUbro Media" /></Field>
            <Field label="Username (login) *"><input className="input" required value={form.username} onChange={(e) => set('username', e.target.value.toLowerCase())} placeholder="eksubro" /></Field>
            <Field label="Contact email"><input className="input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="admin@example.com" /></Field>
            <Field label="Public slug" hint={`thetakeover.fun/${slugify(form.slug || form.username) || '…'}`}>
              <input className="input" value={form.slug} onChange={(e) => set('slug', e.target.value)} placeholder="Same as username if blank" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Bio"><textarea className="input" rows={2} value={form.bio} onChange={(e) => set('bio', e.target.value)} placeholder="What kind of events do they run?" /></Field>
            </div>
            <Field label="Bank name"><input className="input" value={form.bankName} onChange={(e) => set('bankName', e.target.value)} placeholder="GTBank" /></Field>
            <Field label="Account number"><input className="input" inputMode="numeric" value={form.bankAccountNumber} onChange={(e) => set('bankAccountNumber', e.target.value)} placeholder="10 digits" /></Field>
            <Field label="Account name"><input className="input" value={form.bankAccountName} onChange={(e) => set('bankAccountName', e.target.value)} placeholder="As it appears at the bank" /></Field>
            <Field label={editing === 'new' ? 'Password *' : 'New password (blank = keep)'}
              hint={demo ? undefined : 'Supabase mode: creates their login via register-then-promote. Requires email confirmation OFF in Supabase Auth.'}>
              <input className="input" type="text" value={form.password} onChange={(e) => set('password', e.target.value)} placeholder="Share this with the admin" autoComplete="off" />
            </Field>
            {error && <p className="rounded-2xl bg-[#fef2f2] px-4 py-3 text-sm font-semibold text-[#b42318] sm:col-span-2" role="alert">{error}</p>}
            <div className="flex gap-3 sm:col-span-2">
              <button type="button" className="btn btn-ghost flex-1" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn btn-primary flex-1" disabled={busy}>{busy ? 'Saving…' : editing === 'new' ? 'Create admin' : 'Save changes'}</button>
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
            <thead><tr><th>Event</th><th>Organiser</th><th>Date</th><th>City</th><th>Categories</th><th>Orders</th><th>Revenue</th><th>Status</th></tr></thead>
            <tbody>
              {events.map((e) => {
                const admin = state.admins.find((a) => a.id === e.adminId)
                return (
                  <tr key={e.id}>
                    <td><Link className="font-bold text-[#b0124f] hover:underline" to={`/event/${e.slug}`}>{e.title}</Link>
                      <span className="block text-xs text-[#7a5c6b]">/event/{e.slug}</span></td>
                    <td>{admin?.displayName ?? '—'}</td>
                    <td>{fmtDate(e.startsAt)}</td>
                    <td>{e.city}</td>
                    <td>{state.categories.filter((c) => c.eventId === e.id).length}</td>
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
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><ShieldCheck className="text-[#b0124f]" aria-hidden /> Global settings</h2>
        <Field label="Platform name"><input className="input" value={form.platformName} onChange={(e) => setForm({ ...form, platformName: e.target.value })} /></Field>
        <Field label="Commission % (placeholder config)" hint="Stored for future automated payments. Manual bank transfer orders are not charged commission in v1.">
          <input className="input" type="number" min={0} max={100} step="0.5" value={form.commissionPercent}
            onChange={(e) => setForm({ ...form, commissionPercent: Number(e.target.value) })} />
        </Field>
        <Field label="Admin registration note">
          <textarea className="input" rows={3} value={form.adminRegistrationNote}
            onChange={(e) => setForm({ ...form, adminRegistrationNote: e.target.value })} />
        </Field>
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-[#fff1f2] p-4">
          <span>
            <span className="block font-extrabold">Maintenance mode</span>
            <span className="text-sm text-[#7a5c6b]">Shows a banner site-wide and pauses new orders.</span>
          </span>
          <input type="checkbox" className="h-6 w-6 accent-[#e91e63]" checked={form.maintenance}
            onChange={(e) => setForm({ ...form, maintenance: e.target.checked })} aria-label="Maintenance mode" />
        </label>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
      </form>
      <div className="space-y-5">
        <section className="card p-6">
          <h2 className="text-lg font-extrabold">How admin creation works</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#7a5c6b]">{state.settings.adminRegistrationNote}</p>
          <p className="mt-2 text-sm leading-relaxed text-[#7a5c6b]">
            {demo
              ? 'Demo mode: new admins are stored in this browser with the password you set. Sign out and sign in as them to see their isolated dashboard.'
              : 'Supabase mode: creating an admin registers their login (username@thetakeover.local) and promotes it with a profile + admin row. This needs “Confirm email” turned OFF in Supabase Auth, since there is no service-role key in the frontend. See README.'}
          </p>
        </section>
        {demo && (
          <section className="card p-6">
            <h2 className="text-lg font-extrabold">Demo data</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#7a5c6b]">Reset everything in this browser back to the seeded Super Admin, 3 bloggers, events and orders.</p>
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
