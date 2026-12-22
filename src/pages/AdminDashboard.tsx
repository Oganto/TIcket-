import { Suspense, lazy, useRef, useState, type FormEvent } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import {
  BarChart3, CalendarDays, Copy, CreditCard, LayoutDashboard, Pencil, Plus, ScanLine,
  Settings, Ticket, Trash2, Upload, Users, Wallet,
} from 'lucide-react'
import { useStore, type CategoryInput, type EventInput } from '../store'
import { Avatar, DashboardShell, Empty, EventCover, Field, LogoUpload, Modal, QrImage, Stat, StatusPill } from '../components/ui'
import { OrdersTable, RevenueBars } from '../components/orders'
import type { EventItem, TicketCategory } from '../types'
import { GRADIENTS, fmtDate, fmtDateTime, ngn, presentedBy, slugify, toLocalInput } from '../utils'

const Scanner = lazy(() => import('./Scanner'))

export default function AdminDashboardPage() {
  const { state, currentUser } = useStore()
  const me = currentUser!
  const pending = state.orders.filter((o) => o.adminId === me.id && o.status === 'pending').length
  const nav = [
    { to: '/dashboard', label: 'Overview', icon: <LayoutDashboard size={16} aria-hidden /> },
    { to: '/dashboard/events', label: 'My events', icon: <CalendarDays size={16} aria-hidden /> },
    { to: '/dashboard/orders', label: 'Orders', icon: <CreditCard size={16} aria-hidden />, badge: pending },
    { to: '/dashboard/customers', label: 'Customers', icon: <Users size={16} aria-hidden /> },
    { to: '/dashboard/tickets', label: 'Tickets', icon: <Ticket size={16} aria-hidden /> },
    { to: '/dashboard/scanner', label: 'Scanner', icon: <ScanLine size={16} aria-hidden /> },
    { to: '/dashboard/reports', label: 'Reports', icon: <BarChart3 size={16} aria-hidden /> },
    { to: '/dashboard/settings', label: 'Settings', icon: <Settings size={16} aria-hidden /> },
  ]
  return (
    <DashboardShell title={me.displayName} subtitle={`Organiser dashboard · /${me.slug}`} nav={nav}>
      <Routes>
        <Route index element={<Overview adminId={me.id} />} />
        <Route path="events" element={<MyEvents adminId={me.id} />} />
        <Route path="orders" element={<MyOrders adminId={me.id} />} />
        <Route path="customers" element={<Customers adminId={me.id} />} />
        <Route path="tickets" element={<MyTickets adminId={me.id} />} />
        <Route path="scanner" element={
          <Suspense fallback={<div className="skeleton h-72" aria-label="Loading scanner" />}>
            <Scanner adminId={me.id} />
          </Suspense>
        } />
        <Route path="reports" element={<Reports adminId={me.id} />} />
        <Route path="settings" element={<MySettings adminId={me.id} />} />
        <Route path="*" element={<Overview adminId={me.id} />} />
      </Routes>
    </DashboardShell>
  )
}

function Overview({ adminId }: { adminId: string }) {
  const { state, toast } = useStore()
  const me = state.admins.find((a) => a.id === adminId)!
  const myOrders = state.orders.filter((o) => o.adminId === adminId)
  const approved = myOrders.filter((o) => o.status === 'approved')
  const revenue = approved.reduce((n, o) => n + o.total, 0)
  const myEvents = state.events.filter((e) => e.adminId === adminId)
  const byEvent = myEvents.map((e) => ({
    label: e.title,
    value: approved.filter((o) => o.eventId === e.id).reduce((n, o) => n + o.total, 0),
  })).sort((a, b) => b.value - a.value)
  const link = `${window.location.origin}/${me.slug}`
  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="flex items-center gap-4">
          <Avatar name={me.displayName} logoUrl={me.logoUrl} size={72} width={108} rounded="xl" />
          <div>
          <p className="label !mb-1">Your public page{me.brandName ? ` · by ${me.brandName}` : ''}</p>
          <p className="font-extrabold">thetakeover.fun/{me.slug}</p>
          <p className="text-sm text-[#a1a1aa]">Share this link — customers see only your events and pay your bank account.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-ghost btn-sm" onClick={async () => { await navigator.clipboard.writeText(link).catch(() => {}); toast('Your organiser link was copied.') }}>
            <Copy size={15} aria-hidden /> Copy link
          </button>
          <Link className="btn btn-primary btn-sm" to={`/${me.slug}`}>View page</Link>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Revenue" value={ngn(revenue)} sub="Approved orders" icon={<Wallet size={18} aria-hidden />} />
        <Stat label="Orders" value={String(myOrders.length)} sub={`${myOrders.filter((o) => o.status === 'pending').length} awaiting verification`} icon={<CreditCard size={18} aria-hidden />} />
        <Stat label="Tickets issued" value={String(state.tickets.filter((t) => t.adminId === adminId && t.status !== 'void').length)}
          sub={`${state.tickets.filter((t) => t.adminId === adminId && t.status === 'used').length} checked in`} icon={<Ticket size={18} aria-hidden />} />
        <Stat label="Events" value={String(myEvents.length)} sub={`${myEvents.filter((e) => e.status === 'published').length} published`} icon={<CalendarDays size={18} aria-hidden />} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="text-lg font-extrabold">Revenue by event</h2>
          <div className="mt-4"><RevenueBars data={byEvent} /></div>
          <Link to="/dashboard/events" className="btn btn-primary btn-sm mt-5"><Plus size={15} aria-hidden /> Create event</Link>
        </section>
        <section className="card p-6">
          <h2 className="text-lg font-extrabold">Needs attention</h2>
          {myOrders.filter((o) => o.status === 'pending').length === 0 ? (
            <p className="mt-3 text-sm leading-relaxed text-[#a1a1aa]">No pending payments. When customers upload proof, they will queue here for verification.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {myOrders.filter((o) => o.status === 'pending').slice(0, 5).map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 rounded-2xl bg-[#1a1a1a] px-4 py-3 text-sm">
                  <span><strong className="font-mono">{o.reference}</strong> · {o.customerName}</span>
                  <strong>{ngn(o.total)}</strong>
                </li>
              ))}
            </ul>
          )}
          <Link to="/dashboard/orders" className="btn btn-ghost btn-sm mt-4">Review orders</Link>
          {!me.bankAccountNumber && (
            <p className="mt-4 rounded-2xl bg-[#1a1a1a] px-4 py-3 text-sm font-semibold text-white">
              You have no bank details saved — customers cannot pay you yet. Add them in Settings.
            </p>
          )}
        </section>
      </div>
    </div>
  )
}

/* ---------------- Events + categories ---------------- */
const blankEvent: EventInput = {
  title: '', slug: '', description: '', startsAt: '', venue: '', city: '',
  flyerUrl: '', gradient: GRADIENTS[0], status: 'draft',
}

export function MyEvents({ adminId }: { adminId: string }) {
  const { state, saveEvent, deleteEvent, saveCategory, deleteCategory, uploadImage, toast, confirm } = useStore()
  const myEvents = state.events.filter((e) => e.adminId === adminId)
    .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))
  const [editing, setEditing] = useState<EventItem | 'new' | null>(null)
  const [form, setForm] = useState<EventInput>(blankEvent)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const flyerRef = useRef<HTMLInputElement>(null)
  const set = <K extends keyof EventInput>(k: K, v: EventInput[K]) => setForm((f) => ({ ...f, [k]: v }))

  const open = (e: EventItem | 'new') => {
    setError('')
    setEditing(e)
    setForm(e === 'new' ? blankEvent : {
      title: e.title, slug: e.slug, description: e.description, startsAt: toLocalInput(e.startsAt),
      venue: e.venue, city: e.city, flyerUrl: e.flyerUrl, gradient: e.gradient, status: e.status,
    })
  }

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    setBusy(true)
    const err = await saveEvent(adminId, form, editing === 'new' || !editing ? undefined : editing.id)
    setBusy(false)
    if (err) { setError(err); return }
    toast(editing === 'new' ? 'Event created. Now add ticket categories.' : 'Event saved.')
    setEditing(null)
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm leading-relaxed text-[#a1a1aa]">Your events only — no other organiser can see or edit these. Publish when the flyer, details and ticket categories are ready.</p>
        <button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} aria-hidden /> Create event</button>
      </div>
      {myEvents.length === 0 ? (
        <Empty title="No events yet" body="Create your first event, add ticket categories with prices, then publish and share your link."
          action={<button className="btn btn-primary" onClick={() => open('new')}><Plus size={16} aria-hidden /> Create event</button>} />
      ) : (
        <div className="space-y-5">
          {myEvents.map((e) => (
            <article key={e.id} className="card overflow-hidden">
              <div className="grid sm:grid-cols-[220px_1fr]">
                <EventCover ev={e} className="h-40 sm:h-full" />
                <div className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-extrabold">{e.title}</h3>
                      <p className="mt-0.5 text-sm text-[#a1a1aa]">{fmtDateTime(e.startsAt)} · {e.venue}, {e.city}</p>
                      <p className="text-xs text-[#a1a1aa]">/event/{e.slug}</p>
                    </div>
                    <StatusPill status={e.status} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-4 text-sm">
                    <span><strong>{state.orders.filter((o) => o.eventId === e.id).length}</strong> orders</span>
                    <span><strong>{ngn(state.orders.filter((o) => o.eventId === e.id && o.status === 'approved').reduce((n, o) => n + o.total, 0))}</strong> revenue</span>
                    <span><strong>{state.tickets.filter((t) => t.eventId === e.id && t.status === 'used').length}</strong> checked in</span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button className="btn btn-ghost btn-sm" onClick={() => open(e)}><Pencil size={14} aria-hidden /> Edit</button>
                    {e.status === 'published' && <Link className="btn btn-ghost btn-sm" to={`/event/${e.slug}`}>View public page</Link>}
                    <button className="btn btn-danger btn-sm" onClick={async () => {
                      if (await confirm(`Delete “${e.title}”?`, 'Its categories, orders and tickets will also be removed. This cannot be undone.', 'Delete event')) {
                        try { await deleteEvent(e.id); toast('Event deleted.', 'info') }
                        catch (err) { toast(err instanceof Error ? err.message : 'Delete failed.', 'error') }
                      }
                    }}><Trash2 size={14} aria-hidden /> Delete</button>
                  </div>
                  <Categories adminId={adminId} event={e} saveCategory={saveCategory} deleteCategory={deleteCategory} />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <Modal title={editing === 'new' ? 'Create event' : 'Edit event'} onClose={() => setEditing(null)} wide>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Event title *">
                <input className="input" required value={form.title}
                  onChange={(e) => { set('title', e.target.value); if (editing === 'new') set('slug', slugify(e.target.value)) }}
                  placeholder="e.g. The Takeover: Homecoming Night" />
              </Field>
            </div>
            <Field label="Slug" hint={`/event/${slugify(form.slug || form.title) || '…'}`}>
              <input className="input" value={form.slug} onChange={(e) => set('slug', e.target.value)} placeholder="auto from title" />
            </Field>
            <Field label="Date & time *">
              <input className="input" type="datetime-local" required value={form.startsAt} onChange={(e) => set('startsAt', e.target.value)} />
            </Field>
            <Field label="Venue *"><input className="input" required value={form.venue} onChange={(e) => set('venue', e.target.value)} placeholder="Club Luna" /></Field>
            <Field label="City *"><input className="input" required value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="Ado Ekiti" /></Field>
            <div className="sm:col-span-2">
              <Field label="Description">
                <textarea className="input" rows={4} value={form.description} onChange={(e) => set('description', e.target.value)}
                  placeholder="Line-up, dress code, doors time, age restriction — everything guests need." />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <span className="label">Flyer</span>
              <input ref={flyerRef} type="file" accept="image/*" className="sr-only" aria-label="Upload event flyer"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  try { set('flyerUrl', await uploadImage(file, 'flyers')) }
                  catch (err) { toast(err instanceof Error ? err.message : 'Upload failed.', 'error') }
                }} />
              {form.flyerUrl ? (
                <div className="overflow-hidden rounded-2xl border border-white/10">
                  <img src={form.flyerUrl} alt="Event flyer preview" className="max-h-52 w-full object-cover" />
                  <div className="flex justify-between bg-[#1a1a1a] px-4 py-2.5 text-sm">
                    <button type="button" className="font-bold text-white" onClick={() => flyerRef.current?.click()}>Change flyer</button>
                    <button type="button" className="font-bold text-[#a1a1aa]" onClick={() => set('flyerUrl', '')}>Use poster cover instead</button>
                  </div>
                </div>
              ) : (
                <>
                  <button type="button" onClick={() => flyerRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/20 bg-[#141414] px-4 py-5 text-sm font-semibold text-[#a1a1aa] hover:border-[#0a0a0a] hover:text-white">
                    <Upload size={18} aria-hidden /> Upload flyer image (optional)
                  </button>
                  <div className="mt-3 flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#a1a1aa]">Or poster shade</span>
                    {GRADIENTS.map((g) => (
                      <button key={g} type="button" aria-label="Choose poster shade" aria-pressed={form.gradient === g}
                        onClick={() => set('gradient', g)}
                        className={`h-9 w-9 border border-white/10 ${form.gradient === g ? 'ring-2 ring-[#0fbf5f] ring-offset-2' : ''}`}
                        style={{ background: g }} />
                    ))}
                  </div>
                </>
              )}
            </div>
            <Field label="Status">
              <select className="input" value={form.status} onChange={(e) => set('status', e.target.value as EventInput['status'])}>
                <option value="draft">Draft — only you can see it</option>
                <option value="published">Published — live for customers</option>
              </select>
            </Field>
            {error && <p className="rounded-2xl bg-[#1a1a1a] px-4 py-3 text-sm font-semibold text-white sm:col-span-2" role="alert">{error}</p>}
            <div className="flex gap-3 sm:col-span-2">
              <button type="button" className="btn btn-ghost flex-1" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn btn-primary flex-1" disabled={busy}>{busy ? 'Saving…' : editing === 'new' ? 'Create event' : 'Save event'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

function Categories({ adminId, event, saveCategory, deleteCategory }: {
  adminId: string; event: EventItem
  saveCategory: ReturnType<typeof useStore>['saveCategory']
  deleteCategory: ReturnType<typeof useStore>['deleteCategory']
}) {
  const { state, toast, confirm } = useStore()
  const cats = state.categories.filter((c) => c.eventId === event.id).sort((a, b) => a.price - b.price)
  const [editing, setEditing] = useState<TicketCategory | 'new' | null>(null)
  const blank: CategoryInput = {
    eventId: event.id, name: '', description: '', price: 3000, quantity: 200,
    saleStart: toLocalInput(new Date().toISOString()), saleEnd: toLocalInput(event.startsAt), maxPerOrder: 5,
  }
  const [form, setForm] = useState<CategoryInput>(blank)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof CategoryInput>(k: K, v: CategoryInput[K]) => setForm((f) => ({ ...f, [k]: v }))

  const open = (c: TicketCategory | 'new') => {
    setError('')
    setEditing(c)
    setForm(c === 'new' ? blank : {
      eventId: c.eventId, name: c.name, description: c.description, price: c.price, quantity: c.quantity,
      saleStart: c.saleStart ? toLocalInput(c.saleStart) : '', saleEnd: c.saleEnd ? toLocalInput(c.saleEnd) : '',
      maxPerOrder: c.maxPerOrder,
    })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const err = await saveCategory(adminId, form, editing === 'new' || !editing ? undefined : editing.id)
    setBusy(false)
    if (err) { setError(err); return }
    toast(editing === 'new' ? 'Ticket category added.' : 'Category saved.')
    setEditing(null)
  }

  return (
    <div className="mt-5 border-t border-[#f5f5f5] pt-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-extrabold">Ticket categories</h4>
        <button className="btn btn-ghost btn-sm" onClick={() => open('new')}><Plus size={14} aria-hidden /> Add category</button>
      </div>
      {cats.length === 0 ? (
        <p className="mt-2 text-sm text-[#a1a1aa]">No categories yet — customers cannot buy until you add at least one (e.g. Regular, VIP, Table).</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {cats.map((c) => {
            const sold = state.orders.filter((o) => o.categoryId === c.id && o.status !== 'rejected')
              .reduce((n, o) => n + o.quantity, 0)
            return (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#141414] px-4 py-3 text-sm">
                <span>
                  <strong>{c.name}</strong> · {ngn(c.price)}
                  <span className="block text-xs text-[#a1a1aa]">
                    {sold} sold/reserved · {Math.max(0, c.quantity - sold)} remaining of {c.quantity} total · max {c.maxPerOrder}/order
                    {c.saleEnd ? ` · sales end ${fmtDate(c.saleEnd)}` : ''}
                  </span>
                </span>
                <span className="flex gap-2">
                  <button className="btn btn-ghost btn-sm" onClick={() => open(c)}><Pencil size={13} aria-hidden /> Edit</button>
                  <button className="btn btn-danger btn-sm" aria-label={`Delete ${c.name}`} onClick={async () => {
                    if (await confirm(`Delete “${c.name}”?`, 'Existing orders keep their records, but this category will no longer be on sale.', 'Delete category')) {
                      try { await deleteCategory(c.id); toast('Category deleted.', 'info') }
                      catch (err) { toast(err instanceof Error ? err.message : 'Delete failed.', 'error') }
                    }
                  }}><Trash2 size={13} aria-hidden /></button>
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {editing && (
        <Modal title={editing === 'new' ? `Add category · ${event.title}` : `Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Name *"><input className="input" required value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Regular / VIP / Table of 5" /></Field>
            <Field label="Price (NGN) *"><input className="input" type="number" min={0} step={100} required value={form.price} onChange={(e) => set('price', Number(e.target.value))} /></Field>
            <Field label="Quantity available *"><input className="input" type="number" min={1} required value={form.quantity} onChange={(e) => set('quantity', Number(e.target.value))} /></Field>
            <Field label="Max per order *"><input className="input" type="number" min={1} required value={form.maxPerOrder} onChange={(e) => set('maxPerOrder', Number(e.target.value))} /></Field>
            <Field label="Sale starts"><input className="input" type="datetime-local" value={form.saleStart} onChange={(e) => set('saleStart', e.target.value)} /></Field>
            <Field label="Sale ends"><input className="input" type="datetime-local" value={form.saleEnd} onChange={(e) => set('saleEnd', e.target.value)} /></Field>
            <div className="sm:col-span-2">
              <Field label="Description"><input className="input" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="What does this ticket include?" /></Field>
            </div>
            {error && <p className="rounded-2xl bg-[#1a1a1a] px-4 py-3 text-sm font-semibold text-white sm:col-span-2" role="alert">{error}</p>}
            <div className="flex gap-3 sm:col-span-2">
              <button type="button" className="btn btn-ghost flex-1" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn btn-primary flex-1" disabled={busy}>{busy ? 'Saving…' : 'Save category'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

/* ---------------- Orders / customers / tickets / reports / settings ---------------- */
export function MyOrders({ adminId }: { adminId: string }) {
  const { state } = useStore()
  const [filter, setFilter] = useState('all')
  const orders = state.orders.filter((o) => o.adminId === adminId && (filter === 'all' || o.status === filter))
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  return (
    <div>
      <div className="pill-bar mb-5 w-fit" role="tablist" aria-label="Filter orders">
        {['all', 'pending', 'approved', 'rejected'].map((f) => (
          <button key={f} role="tab" aria-selected={filter === f}
            className={`navlink capitalize ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
            {f}{f === 'pending' && <span className="pill-badge">{state.orders.filter((o) => o.adminId === adminId && o.status === 'pending').length}</span>}
          </button>
        ))}
      </div>
      <p className="mb-4 text-sm text-[#a1a1aa]">Check each proof against your bank alert, then approve to issue QR tickets instantly, or reject with a reason the customer will see.</p>
      <OrdersTable orders={orders} />
    </div>
  )
}

function Customers({ adminId }: { adminId: string }) {
  const { state } = useStore()
  const [q, setQ] = useState('')
  const map = new Map<string, { name: string; email: string; phone: string; orders: number; spent: number; tickets: number }>()
  for (const o of state.orders.filter((x) => x.adminId === adminId)) {
    const key = o.customerEmail.toLowerCase()
    const row = map.get(key) ?? { name: o.customerName, email: o.customerEmail, phone: o.customerPhone, orders: 0, spent: 0, tickets: 0 }
    row.orders += 1
    if (o.status === 'approved') { row.spent += o.total; row.tickets += o.quantity }
    map.set(key, row)
  }
  const rows = [...map.values()]
    .filter((r) => `${r.name} ${r.email} ${r.phone}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.spent - a.spent)
  return (
    <div>
      <input className="input mb-5 max-w-sm !rounded-full" value={q} onChange={(e) => setQ(e.target.value)}
        placeholder="Search your customers…" aria-label="Search customers" />
      {rows.length === 0 ? <Empty title="No customers yet" body="Customers appear here after their first order with you. Only you can see your customer list." /> : (
        <div className="card table-wrap">
          <table className="data">
            <thead><tr><th>Customer</th><th>Phone</th><th>Orders</th><th>Tickets</th><th>Total spent</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.email}>
                  <td><span className="font-semibold">{r.name}</span><span className="block text-xs text-[#a1a1aa]">{r.email}</span></td>
                  <td>{r.phone}</td><td>{r.orders}</td><td>{r.tickets}</td><td className="font-bold">{ngn(r.spent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function MyTickets({ adminId }: { adminId: string }) {
  const { state } = useStore()
  const [filter, setFilter] = useState('all')
  const [viewing, setViewing] = useState<string | null>(null)
  const tickets = state.tickets.filter((t) => t.adminId === adminId && (filter === 'all' || t.status === filter))
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  const ticket = state.tickets.find((t) => t.id === viewing)
  return (
    <div>
      <div className="pill-bar mb-5 w-fit" role="tablist" aria-label="Filter tickets">
        {['all', 'valid', 'used', 'void'].map((f) => (
          <button key={f} role="tab" aria-selected={filter === f}
            className={`navlink capitalize ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>
      {tickets.length === 0 ? <Empty title="No tickets yet" body="Approve a paid order and its unique QR tickets will be listed here." /> : (
        <div className="card table-wrap">
          <table className="data">
            <thead><tr><th>Code</th><th>Event</th><th>Category</th><th>Customer</th><th>Status</th><th>Checked in</th><th>QR</th></tr></thead>
            <tbody>
              {tickets.map((t) => {
                const ev = state.events.find((e) => e.id === t.eventId)
                const cat = state.categories.find((c) => c.id === t.categoryId)
                const order = state.orders.find((o) => o.id === t.orderId)
                return (
                  <tr key={t.id}>
                    <td className="font-mono font-bold">{t.code}</td>
                    <td>{ev?.title ?? '—'}</td>
                    <td>{cat?.name ?? '—'}</td>
                    <td>{order?.customerName ?? '—'}<span className="block text-xs text-[#a1a1aa]">{order?.reference}</span></td>
                    <td><StatusPill status={t.status} /></td>
                    <td>{t.checkedInAt ? fmtDateTime(t.checkedInAt) : '—'}</td>
                    <td><button className="btn btn-ghost btn-sm" onClick={() => setViewing(t.id)}>View QR</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {ticket && (
        <Modal title={`Ticket ${ticket.code}`} onClose={() => setViewing(null)}>
          <div className="flex flex-col items-center text-center">
            <QrImage value={ticket.code} size={210} />
            <p className="mt-3 font-mono font-extrabold">{ticket.code}</p>
            <div className="mt-2"><StatusPill status={ticket.status} /></div>
            <p className="mt-3 text-sm text-[#a1a1aa]">This is the same QR the customer sees. Scanning it at the door marks it used.</p>
          </div>
        </Modal>
      )}
    </div>
  )
}

function Reports({ adminId }: { adminId: string }) {
  const { state } = useStore()
  const approved = state.orders.filter((o) => o.adminId === adminId && o.status === 'approved')
  const myEvents = state.events.filter((e) => e.adminId === adminId)
  const byEvent = myEvents.map((e) => ({
    label: e.title, value: approved.filter((o) => o.eventId === e.id).reduce((n, o) => n + o.total, 0),
  })).sort((a, b) => b.value - a.value)
  const myCats = state.categories.filter((c) => c.adminId === adminId)
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total revenue" value={ngn(approved.reduce((n, o) => n + o.total, 0))} sub="Approved orders only" icon={<Wallet size={18} aria-hidden />} />
        <Stat label="Tickets sold" value={String(approved.reduce((n, o) => n + o.quantity, 0))} sub="Across all your events" icon={<Ticket size={18} aria-hidden />} />
        <Stat label="Check-in rate" value={(() => {
          const issued = state.tickets.filter((t) => t.adminId === adminId && t.status !== 'void').length
          const used = state.tickets.filter((t) => t.adminId === adminId && t.status === 'used').length
          return issued ? `${Math.round((used / issued) * 100)}%` : '—'
        })()} sub="Used vs issued tickets" icon={<ScanLine size={18} aria-hidden />} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="text-lg font-extrabold">Sales by event</h2>
          <div className="mt-4"><RevenueBars data={byEvent} /></div>
        </section>
        <section className="card p-6">
          <h2 className="text-lg font-extrabold">Sales by category</h2>
          <div className="table-wrap mt-3">
            <table className="data !min-w-0">
              <thead><tr><th>Category</th><th>Event</th><th>Sold / Remaining / Total</th><th>Revenue</th></tr></thead>
              <tbody>
                {myCats.map((c) => {
                  const rows = approved.filter((o) => o.categoryId === c.id)
                  const sold = rows.reduce((n, o) => n + o.quantity, 0)
                  const reserved = state.orders
                    .filter((o) => o.categoryId === c.id && o.status !== 'rejected')
                    .reduce((n, o) => n + o.quantity, 0)
                  return (
                    <tr key={c.id}>
                      <td className="font-semibold">{c.name}</td>
                      <td>{state.events.find((e) => e.id === c.eventId)?.title ?? '—'}</td>
                      <td>{sold} / {Math.max(0, c.quantity - reserved)} / {c.quantity}</td>
                      <td className="font-bold">{ngn(rows.reduce((n, o) => n + o.total, 0))}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {myCats.length === 0 && <p className="mt-2 text-sm text-[#a1a1aa]">Add ticket categories to an event to see category sales.</p>}
        </section>
      </div>
    </div>
  )
}

export function MySettings({ adminId }: { adminId: string }) {
  const { state, updateProfile, toast } = useStore()
  const me = state.admins.find((a) => a.id === adminId)!
  const [form, setForm] = useState({
    displayName: me.displayName, slug: me.slug, email: me.email, bio: me.bio,
    logoUrl: me.logoUrl, brandName: me.brandName,
    bankName: me.bankName, bankAccountNumber: me.bankAccountNumber, bankAccountName: me.bankAccountName,
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const err = await updateProfile(adminId, form)
    setBusy(false)
    if (err) { setError(err); return }
    toast('Profile and bank details saved.')
  }
  return (
    <form onSubmit={submit} className="card max-w-2xl space-y-4 p-6">
      <h2 className="text-lg font-extrabold">Profile, logo & bank details</h2>
      <p className="text-sm leading-relaxed text-[#a1a1aa]">
        Your logo and brand name are how people recognise you — they show on your public page,
        event cards, event pages and checkout as “by {presentedBy({ brandName: form.brandName, displayName: form.displayName }) || 'your name'}”.
        Customers transfer ticket money directly to this bank account, so double-check the account number.
      </p>
      <LogoUpload value={form.logoUrl} name={form.displayName || me.displayName}
        onChange={(url) => setForm((f) => ({ ...f, logoUrl: url }))} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Display name *"><input className="input" required value={form.displayName} onChange={(e) => set('displayName', e.target.value)} /></Field>
        <Field label="Brand / presented-by name (optional)" hint={`Shown as “by ${form.brandName.trim() || form.displayName || '…'}” on your page, events and checkout.`}>
          <input className="input" value={form.brandName} onChange={(e) => set('brandName', e.target.value)} placeholder="e.g. Abdomazine TV" />
        </Field>
        <Field label="Public slug" hint={`thetakeover.fun/${slugify(form.slug) || '…'}`}>
          <input className="input" value={form.slug} onChange={(e) => set('slug', e.target.value)} />
        </Field>
        <Field label="Contact email"><input className="input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label="Username"><input className="input" value={me.username} disabled aria-label="Username (cannot be changed here)" /></Field>
        <div className="sm:col-span-2">
          <Field label="Bio"><textarea className="input" rows={2} value={form.bio} onChange={(e) => set('bio', e.target.value)} /></Field>
        </div>
        <Field label="Bank name"><input className="input" value={form.bankName} onChange={(e) => set('bankName', e.target.value)} placeholder="GTBank" /></Field>
        <Field label="Account number"><input className="input" inputMode="numeric" value={form.bankAccountNumber} onChange={(e) => set('bankAccountNumber', e.target.value)} placeholder="10 digits" /></Field>
        <div className="sm:col-span-2">
          <Field label="Account name"><input className="input" value={form.bankAccountName} onChange={(e) => set('bankAccountName', e.target.value)} placeholder="As it appears at the bank" /></Field>
        </div>
      </div>
      {error && <p className="rounded-2xl bg-[#1a1a1a] px-4 py-3 text-sm font-semibold text-white" role="alert">{error}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
    </form>
  )
}
