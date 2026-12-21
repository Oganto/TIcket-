import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowRight, ArrowUpRight, BadgeCheck, Banknote, CalendarDays, CheckCircle2, Clock, Copy, Landmark,
  Mail, MapPin, Minus, Phone, Plus, QrCode, Search, ShieldCheck, Ticket,
  Upload, User, XCircle,
} from 'lucide-react'
import { useStore } from '../store'
import { Empty, EventCard, EventCover, Field, QrImage, Skeletons, StatusPill } from '../components/ui'
import type { Order, Ticket as TicketType } from '../types'
import { fmtDate, fmtDateTime, fmtTime, initials, ngn } from '../utils'

/* ---------------- Home ---------------- */
export function HomePage() {
  const { state, loading } = useStore()
  const [query, setQuery] = useState('')
  const [city, setCity] = useState('all')
  const [organiser, setOrganiser] = useState('all')
  const published = state.events.filter((e) => e.status === 'published')
  const cities = [...new Set(published.map((e) => e.city))].sort()
  const organisers = state.admins.filter((a) => a.role === 'admin' && a.status === 'active')
  const results = published.filter((e) => {
    const admin = state.admins.find((a) => a.id === e.adminId)
    const hay = `${e.title} ${e.venue} ${e.city} ${admin?.displayName ?? ''}`.toLowerCase()
    return hay.includes(query.toLowerCase())
      && (city === 'all' || e.city === city)
      && (organiser === 'all' || e.adminId === organiser)
  }).sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))
  const featured = results[0]

  const tilt = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - .5
    const y = (e.clientY - r.top) / r.height - .5
    e.currentTarget.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 8}deg) translateY(-4px)`
  }
  const untilt = (e: React.PointerEvent<HTMLDivElement>) => { e.currentTarget.style.transform = '' }

  return (
    <div>
      {/* Hero: gig-poster type + one interactive ticket. Nothing else competes. */}
      <section className="border-b-2 border-black pb-12 pt-10 sm:pt-14">
        <div className="flex items-center justify-between gap-4">
          <p className="eyebrow rise">The Takeover — Events &amp; Tickets</p>
          <p className="mono rise hidden text-xs font-bold uppercase tracking-widest text-[#454545] sm:block">{published.length} live now</p>
        </div>
        <h1 className="display rise rise-1 mt-6 text-[17vw] leading-[.84] sm:text-[104px] lg:text-[128px]">
          Your next<br />big night<br /><span className="gradient-word">starts here.</span>
        </h1>
        <div className="mt-10 grid items-end gap-10 lg:grid-cols-[1fr_420px]">
          <div>
            <p className="rise rise-2 max-w-lg text-lg leading-relaxed text-[#3f3f3f]">
              Events from independent organisers. Pay by bank transfer, upload your proof,
              get a unique QR ticket when your payment is verified.
            </p>
            <form
              className="rise rise-3 mt-7 flex max-w-xl items-center gap-2 rounded-full border-2 border-black bg-white p-1.5"
              onSubmit={(e) => { e.preventDefault(); document.getElementById('events')?.scrollIntoView({ behavior: 'smooth' }) }}
              role="search"
            >
              <Search className="ml-3 shrink-0" size={19} aria-hidden />
              <input
                value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Search events, venues, cities…"
                aria-label="Search events"
                className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-[#6f6f6f]"
              />
              <button className="btn btn-primary btn-sm shrink-0" type="submit">Search</button>
            </form>
            <div className="rise rise-4 mono mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[11px] font-bold uppercase tracking-[.16em] text-[#454545]">
              <span className="flex items-center gap-1.5"><ShieldCheck size={14} aria-hidden /> Verified QR entry</span>
              <span className="flex items-center gap-1.5"><Landmark size={14} aria-hidden /> Pay organisers directly</span>
              <span className="flex items-center gap-1.5"><Ticket size={14} aria-hidden /> Single-use tickets</span>
            </div>
          </div>

          {/* The gesture: a physical ticket that tilts toward your cursor */}
          <div className="rise rise-2 hidden lg:block" aria-hidden onPointerMove={tilt} onPointerLeave={untilt}>
            <div className="hero-ticket border-2 border-black bg-white shadow-[10px_10px_0_#0a0a0a]"><div className="gradient-rule" />
              <div className="flex items-start justify-between bg-black p-6 text-white">
                <div>
                  <p className="mono text-[11px] font-bold uppercase tracking-[.22em] text-[#d6d6d6]">Admit one</p>
                  <p className="display mt-2 text-3xl leading-[.92]">{featured?.title ?? 'The Takeover'}</p>
                  <p className="mt-2 text-sm text-[#e8e8e8]">{featured ? `${fmtDate(featured.startsAt)} · ${featured.venue}, ${featured.city}` : 'thetakeover.fun'}</p>
                </div>
                <Ticket size={30} />
              </div>
              <div className="perforation mx-0 my-0" />
              <div className="flex items-center justify-between gap-4 p-6">
                <div>
                  <p className="label">Ticket code</p>
                  <p className="mono text-sm font-bold">TKT-••••-••••</p>
                  <p className="mt-2 text-xs text-[#454545]">Unique. Single-use. Scanned at the door.</p>
                </div>
                <QrCode size={68} strokeWidth={1.4} />
              </div>
              <div className="barcode mx-6 mb-6" />
            </div>
          </div>
        </div>
      </section>

      <div className="overflow-hidden border-b border-black bg-black py-2.5 text-white" aria-hidden>
        <div className="ticker-track flex w-max gap-10">
          {Array.from({ length: 2 }).map((_, k) => (
            <span key={k} className="display flex gap-10 text-lg">
              {['Campus nights', 'Concerts', 'Comedy', 'Rooftop sessions', 'Raves', 'Homecoming'].map((w) => (
                <span key={w} className="flex items-center gap-10">{w}<Ticket size={15} /></span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <section id="events" className="scroll-mt-32 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Discover</p>
            <h2 className="display mt-2 text-5xl">Upcoming <span className="gradient-word">events</span></h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="city-filter">Filter by city</label>
            <select id="city-filter" className="input !w-auto !rounded-full" value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="all">All cities</option>
              {cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <label className="sr-only" htmlFor="organiser-filter">Filter by organiser</label>
            <select id="organiser-filter" className="input !w-auto !rounded-full" value={organiser} onChange={(e) => setOrganiser(e.target.value)}>
              <option value="all">All organisers</option>
              {organisers.map((a) => <option key={a.id} value={a.id}>{a.displayName}</option>)}
            </select>
          </div>
        </div>

        <div className="mt-6">
          {loading ? <Skeletons /> : results.length === 0 ? (
            <Empty title="No events found" body="Try a different search, city or organiser — new events are added by organisers all the time."
              action={<button className="btn btn-ghost" onClick={() => { setQuery(''); setCity('all'); setOrganiser('all') }}>Clear filters</button>} />
          ) : (
            <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((ev) => <EventCard key={ev.id} ev={ev} />)}
            </div>
          )}
        </div>
      </section>

      {organisers.length > 0 && (
        <section className="border-t-2 border-black py-12">
          <p className="eyebrow">Organisers</p>
          <h2 className="display mt-2 text-5xl">Follow an <span className="gradient-word">organiser</span></h2>
          <div className="mt-8 border-t border-black">
            {organisers.map((a) => {
              const count = published.filter((e) => e.adminId === a.id).length
              return (
                <Link key={a.id} to={`/${a.slug}`} className="event-row group flex items-center gap-4 border-b border-black px-2 py-5 sm:gap-6 sm:px-4">
                  <span className="display flex h-12 w-12 shrink-0 items-center justify-center border-2 border-current text-lg">
                    {initials(a.displayName)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="display block truncate text-2xl sm:text-3xl">{a.displayName}</span>
                    <span className="row-muted mono mt-1 block truncate text-xs uppercase tracking-widest text-[#454545]">
                      thetakeover.fun/{a.slug} · {count} live event{count === 1 ? '' : 's'}
                    </span>
                  </span>
                  <ArrowUpRight className="row-arrow shrink-0" size={26} aria-hidden />
                </Link>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}

/* ---------------- Admin public page ---------------- */
export function AdminPage() {
  const { slug } = useParams()
  const { state, loading, toast } = useStore()
  const admin = state.admins.find((a) => a.slug === slug && a.role === 'admin')
  if (loading) return <div className="py-10"><Skeletons count={3} /></div>
  if (!admin) return <NotFoundPage />
  const events = state.events
    .filter((e) => e.adminId === admin.id && e.status === 'published')
    .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))
  const link = `${window.location.origin}/${admin.slug}`
  return (
    <div className="py-10">
      <section className="overflow-hidden border-2 border-black">
        <div className="poster-pattern bg-black p-8 text-white sm:p-12">
          <span className="display flex h-16 w-16 items-center justify-center border-2 border-white text-2xl">
            {initials(admin.displayName)}
          </span>
          <h1 className="mt-4 display text-5xl">{admin.displayName}</h1>
          {admin.bio && <p className="mt-2 max-w-2xl leading-relaxed text-white">{admin.bio}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="mono rounded-full border border-white px-3 py-1.5 text-sm font-bold">thetakeover.fun/{admin.slug}</span>
            <button
              className="btn btn-sm border-white bg-white text-black hover:bg-black hover:text-white"
              onClick={async () => { await navigator.clipboard.writeText(link).catch(() => {}); toast('Organiser link copied.') }}
            >
              <Copy size={15} aria-hidden /> Copy link
            </button>
            {admin.status === 'suspended' && <span className="rounded-full bg-[#0a0a0a] px-3 py-1.5 text-sm font-bold">Sales paused by platform</span>}
          </div>
        </div>
      </section>
      <h2 className="mt-10 display text-3xl">Events by {admin.displayName}</h2>
      <div className="mt-5">
        {events.length === 0 ? (
          <Empty title="No live events yet" body={`${admin.displayName} has not published any events yet. Check back soon.`} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => <EventCard key={ev.id} ev={ev} />)}
          </div>
        )}
      </div>
    </div>
  )
}

/* ---------------- Event page + purchase flow ---------------- */
export function EventPage() {
  const { slug } = useParams()
  const [params] = useSearchParams()
  const { state, loading, createOrder, uploadImage, toast } = useStore()
  const navigate = useNavigate()
  const ev = state.events.find((e) => e.slug === slug)
  const cats = useMemo(
    () => state.categories.filter((c) => c.eventId === ev?.id).sort((a, b) => a.price - b.price),
    [state.categories, ev?.id],
  )
  const [categoryId, setCategoryId] = useState(params.get('category') ?? '')
  const [qty, setQty] = useState(1)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [proofUrl, setProofUrl] = useState('')
  const [proofName, setProofName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState<Order | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  if (loading) return <div className="py-10"><Skeletons count={3} /></div>
  if (!ev || ev.status !== 'published') return <NotFoundPage title="Event not found" body="This event may have ended, been unpublished, or the link is wrong." />
  const admin = state.admins.find((a) => a.id === ev.adminId)
  const selected = cats.find((c) => c.id === categoryId) ?? cats[0]
  const soldFor = (catId: string) => state.orders
    .filter((o) => o.categoryId === catId && o.status !== 'rejected')
    .reduce((n, o) => n + o.quantity, 0)
  const now = Date.now()
  const saleState = (c: (typeof cats)[number]) => {
    if (c.saleStart && now < +new Date(c.saleStart)) return 'soon' as const
    if (c.saleEnd && now > +new Date(c.saleEnd)) return 'closed' as const
    if (soldFor(c.id) >= c.quantity) return 'soldout' as const
    return 'open' as const
  }
  const total = selected ? selected.price * qty : 0
  const maxQty = selected ? Math.min(selected.maxPerOrder, Math.max(1, selected.quantity - soldFor(selected.id))) : 1

  const onProof = async (file: File | undefined) => {
    if (!file) return
    try {
      const url = await uploadImage(file, 'payment-proofs')
      setProofUrl(url)
      setProofName(file.name)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not read that image.', 'error')
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!selected) return
    if (state.settings.maintenance) { toast('Ticket sales are paused for maintenance.', 'error'); return }
    if (admin?.status === 'suspended') { toast('This organiser’s sales are currently paused.', 'error'); return }
    setSubmitting(true)
    try {
      const order = await createOrder({
        eventId: ev.id, categoryId: selected.id, customerName: name,
        customerEmail: email, customerPhone: phone, quantity: qty, proofUrl,
      })
      setDone(order)
      toast('Order submitted — payment verification pending.')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not submit your order.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-2xl py-14 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#f4f4f4] text-[#0a0a0a]">
          <CheckCircle2 size={32} aria-hidden />
        </span>
        <h1 className="mt-5 display text-4xl">Order received</h1>
        <p className="mt-3 leading-relaxed text-[#454545]">
          Your payment proof is with <strong>{admin?.displayName}</strong> for verification.
          Once approved, your QR ticket{done.quantity > 1 ? 's' : ''} will appear under your order reference.
        </p>
        <div className="card mt-7 p-6 text-left">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="label">Order reference</p>
              <p className="font-mono text-xl font-extrabold">{done.reference}</p>
            </div>
            <StatusPill status={done.status} />
          </div>
          <dl className="mt-4 grid gap-2 text-sm">
            <div className="flex justify-between"><dt className="text-[#454545]">Event</dt><dd className="font-semibold">{ev.title}</dd></div>
            <div className="flex justify-between"><dt className="text-[#454545]">Tickets</dt><dd className="font-semibold">{done.quantity} × {selected?.name}</dd></div>
            <div className="flex justify-between"><dt className="text-[#454545]">Total paid</dt><dd className="font-semibold">{ngn(done.total)}</dd></div>
            <div className="flex justify-between"><dt className="text-[#454545]">Email</dt><dd className="font-semibold">{done.customerEmail}</dd></div>
          </dl>
          <button
            className="btn btn-ghost mt-5 w-full"
            onClick={async () => { await navigator.clipboard.writeText(done.reference).catch(() => {}); toast('Reference copied — keep it safe.') }}
          >
            <Copy size={16} aria-hidden /> Copy reference
          </button>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button className="btn btn-primary" onClick={() => navigate(`/order-lookup?ref=${done.reference}&email=${encodeURIComponent(done.customerEmail)}`)}>
            Track my order
          </button>
          <Link className="btn btn-ghost" to="/">Browse more events</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="py-8">
      <Link to={admin ? `/${admin.slug}` : '/'} className="text-sm font-bold text-[#0a0a0a] hover:underline">
        ← {admin ? `More from ${admin.displayName}` : 'All events'}
      </Link>
      <div className="mt-4 grid gap-8 lg:grid-cols-[1.15fr_.85fr]">
        <div>
          <div className="card overflow-hidden">
            <EventCover ev={ev} className="h-64 sm:h-80" />
            <div className="p-6 sm:p-8">
              <h1 className="display text-4xl sm:text-4xl">{ev.title}</h1>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="chip"><CalendarDays size={14} aria-hidden /> {fmtDate(ev.startsAt)} · {fmtTime(ev.startsAt)}</span>
                <span className="chip"><MapPin size={14} aria-hidden /> {ev.venue}, {ev.city}</span>
                {admin && (
                  <Link to={`/${admin.slug}`} className="chip hover:bg-[#eeeeee]">
                    <BadgeCheck size={14} aria-hidden /> {admin.displayName}
                  </Link>
                )}
              </div>
              <p className="mt-5 whitespace-pre-line leading-relaxed text-[#262626]">{ev.description}</p>
            </div>
          </div>

          <h2 className="mt-8 display text-3xl">Ticket categories</h2>
          <div className="mt-4 space-y-3" role="radiogroup" aria-label="Ticket categories">
            {cats.length === 0 && <Empty title="No tickets on sale" body="The organiser has not added ticket categories yet." />}
            {cats.map((c) => {
              const st = saleState(c)
              const left = Math.max(0, c.quantity - soldFor(c.id))
              const active = selected?.id === c.id
              return (
                <button
                  key={c.id} type="button" role="radio" aria-checked={active} disabled={st !== 'open'}
                  onClick={() => { setCategoryId(c.id); setQty(1) }}
                  className={`card w-full p-5 text-left ${active ? '!border-[#0a0a0a] ring-2 ring-[#0a0a0a]/25' : ''} ${st !== 'open' ? 'opacity-60' : 'card-hover cursor-pointer'}`}
                >
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-lg font-extrabold">{c.name}</span>
                    <span className="gradient-ink text-lg font-extrabold">{ngn(c.price)}</span>
                  </span>
                  {c.description && <span className="mt-1 block text-sm text-[#454545]">{c.description}</span>}
                  <span className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-[#454545]">
                    <span className="chip !bg-white">
                      {st === 'open' ? `${left} left` : st === 'soldout' ? 'Sold out' : st === 'soon' ? `Opens ${fmtDateTime(c.saleStart)}` : 'Sales closed'}
                    </span>
                    {c.saleEnd && st === 'open' && <span className="chip !bg-white"><Clock size={12} aria-hidden /> Until {fmtDate(c.saleEnd)}</span>}
                    <span className="chip !bg-white">Max {c.maxPerOrder} per order</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Purchase flow */}
        <aside className="lg:sticky lg:top-32 lg:self-start">
          <form onSubmit={submit} className="card p-6" aria-label="Buy tickets">
            <h2 className="flex items-center gap-2 text-xl font-extrabold"><Ticket className="text-[#0a0a0a]" aria-hidden /> Buy tickets</h2>
            {!selected ? (
              <p className="mt-3 text-sm text-[#454545]">Tickets are not on sale for this event yet.</p>
            ) : (
              <>
                <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#f4f4f4] p-4">
                  <div>
                    <p className="font-extrabold">{selected.name}</p>
                    <p className="text-sm text-[#454545]">{ngn(selected.price)} each</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" className="icon-btn !h-10 !w-10" aria-label="Decrease quantity"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus size={16} aria-hidden /></button>
                    <span className="w-8 text-center text-lg font-extrabold" aria-live="polite">{qty}</span>
                    <button type="button" className="icon-btn !h-10 !w-10" aria-label="Increase quantity"
                      onClick={() => setQty((q) => Math.min(maxQty, q + 1))}><Plus size={16} aria-hidden /></button>
                  </div>
                </div>
                <p className="mt-3 flex justify-between text-base"><span className="text-[#454545]">Total</span><strong className="gradient-ink text-xl">{ngn(total)}</strong></p>

                <div className="mt-5 space-y-4">
                  <Field label="Full name">
                    <input className="input" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" placeholder="Your full name" />
                  </Field>
                  <Field label="Email">
                    <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com" />
                  </Field>
                  <Field label="Phone (WhatsApp)">
                    <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required autoComplete="tel" placeholder="0803 000 0000" />
                  </Field>
                </div>

                <div className="mt-6 rounded-2xl border border-[#d4d4d4] bg-[#ffffff] p-4">
                  <h3 className="flex items-center gap-2 font-extrabold"><Landmark size={18} className="text-[#0a0a0a]" aria-hidden /> Pay by bank transfer</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#454545]">
                    Transfer <strong className="text-[#0a0a0a]">{ngn(total)}</strong> to {admin?.displayName}’s account below, then upload your proof.
                  </p>
                  {admin?.bankAccountNumber ? (
                    <dl className="mt-3 space-y-1.5 text-sm">
                      <div className="flex justify-between gap-2"><dt className="text-[#454545]">Bank</dt><dd className="font-bold">{admin.bankName}</dd></div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#454545]">Account number</dt>
                        <dd className="flex items-center gap-1.5 font-mono font-bold">
                          {admin.bankAccountNumber}
                          <button type="button" className="text-[#0a0a0a]" aria-label="Copy account number"
                            onClick={async () => { await navigator.clipboard.writeText(admin.bankAccountNumber).catch(() => {}); toast('Account number copied.') }}>
                            <Copy size={14} aria-hidden />
                          </button>
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2"><dt className="text-[#454545]">Account name</dt><dd className="font-bold">{admin.bankAccountName}</dd></div>
                    </dl>
                  ) : (
                    <p className="mt-2 text-sm font-semibold text-[#0a0a0a]">This organiser has not added bank details yet — contact them before paying.</p>
                  )}
                </div>

                <div className="mt-5">
                  <span className="label">Payment proof</span>
                  <input ref={fileRef} type="file" accept="image/*" className="sr-only" aria-label="Upload payment proof"
                    onChange={(e) => void onProof(e.target.files?.[0])} />
                  {proofUrl ? (
                    <div className="overflow-hidden rounded-2xl border border-[#e3e3e3]">
                      <img src={proofUrl} alt="Your payment proof" className="max-h-56 w-full object-contain bg-white" />
                      <div className="flex items-center justify-between gap-2 bg-white px-4 py-2.5 text-sm">
                        <span className="min-w-0 truncate font-semibold">{proofName || 'Proof uploaded'}</span>
                        <button type="button" className="shrink-0 font-bold text-[#0a0a0a]" onClick={() => fileRef.current?.click()}>Change</button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => fileRef.current?.click()}
                      className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[#d4d4d4] bg-white px-4 py-7 text-sm font-semibold text-[#454545] transition hover:border-[#0a0a0a] hover:text-[#0a0a0a]">
                      <Upload size={22} aria-hidden /> Upload transfer receipt / screenshot
                      <span className="text-xs font-normal">Image, up to 5MB</span>
                    </button>
                  )}
                </div>

                <button className="btn btn-primary mt-6 w-full" disabled={submitting || saleState(selected) !== 'open'}>
                  {submitting ? 'Submitting…' : `Submit order · ${ngn(total)}`}
                </button>
                <p className="mt-3 text-center text-xs leading-relaxed text-[#454545]">
                  Your order stays <strong>pending</strong> until {admin?.displayName} verifies the transfer.
                  Then your QR ticket appears under your order reference.
                </p>
              </>
            )}
          </form>
        </aside>
      </div>
    </div>
  )
}

/* ---------------- Order lookup ---------------- */
export function OrderLookupPage() {
  const [params] = useSearchParams()
  const { state, lookupOrder, toast } = useStore()
  const [ref, setRef] = useState(params.get('ref') ?? '')
  const [email, setEmail] = useState(params.get('email') ?? '')
  const [result, setResult] = useState<{ order: Order; tickets: TicketType[] } | null>(null)
  const [searched, setSearched] = useState(false)
  const [busy, setBusy] = useState(false)

  const search = async (e?: FormEvent) => {
    e?.preventDefault()
    setBusy(true)
    try {
      const found = await lookupOrder(ref, email)
      setResult(found)
      setSearched(true)
      if (!found) toast('No order matches that reference and email.', 'error')
    } finally { setBusy(false) }
  }

  const ev = result ? state.events.find((x) => x.id === result.order.eventId) : undefined
  const cat = result ? state.categories.find((x) => x.id === result.order.categoryId) : undefined
  const admin = result ? state.admins.find((x) => x.id === result.order.adminId) : undefined

  return (
    <div className="mx-auto max-w-2xl py-12">
      <p className="eyebrow text-center text-[#0a0a0a]">Order lookup</p>
      <h1 className="mt-2 text-center display text-5xl">Find my ticket</h1>
      <p className="mx-auto mt-3 max-w-md text-center leading-relaxed text-[#454545]">
        Enter the order reference from your purchase and the email you used. Approved orders show their QR tickets here.
      </p>
      <form onSubmit={search} className="card mt-8 space-y-4 p-6">
        <Field label="Order reference">
          <input className="input font-mono uppercase" value={ref} onChange={(e) => setRef(e.target.value)} required placeholder="TKO-XXXXXX" />
        </Field>
        <Field label="Email used for the order">
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" />
        </Field>
        <button className="btn btn-primary w-full" disabled={busy}><Search size={17} aria-hidden /> {busy ? 'Searching…' : 'Look up order'}</button>
      </form>

      {searched && !result && (
        <div className="mt-6"><Empty title="Order not found" body="Double-check the reference (it starts with TKO-) and that the email matches the one used at checkout." /></div>
      )}

      {result && (
        <section className="card mt-6 p-6" aria-label="Your order">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="label">Order {result.order.reference}</p>
              <h2 className="text-xl font-extrabold">{ev?.title ?? 'Event'}</h2>
              <p className="mt-1 text-sm text-[#454545]">
                {result.order.quantity} × {cat?.name ?? 'Ticket'} · {ngn(result.order.total)} · {admin?.displayName}
              </p>
              {ev && <p className="mt-1 flex items-center gap-1.5 text-sm text-[#454545]"><CalendarDays size={14} aria-hidden /> {fmtDateTime(ev.startsAt)} · {ev.venue}, {ev.city}</p>}
            </div>
            <StatusPill status={result.order.status} />
          </div>

          {result.order.status === 'pending' && (
            <div className="mt-5 flex gap-3 rounded-2xl bg-[#f4f4f4] p-4 text-sm leading-relaxed text-[#262626]">
              <Clock className="mt-0.5 shrink-0" size={18} aria-hidden />
              <p>Payment verification is pending with {admin?.displayName}. Your QR ticket will appear here once approved — check back soon.</p>
            </div>
          )}
          {result.order.status === 'rejected' && (
            <div className="mt-5 flex gap-3 rounded-2xl bg-[#f4f4f4] p-4 text-sm leading-relaxed text-[#0a0a0a]">
              <XCircle className="mt-0.5 shrink-0" size={18} aria-hidden />
              <p>This order was rejected{result.order.rejectReason ? `: ${result.order.rejectReason}` : '.'} Contact {admin?.displayName} if you believe this is a mistake.</p>
            </div>
          )}
          {result.order.status === 'approved' && (
            <div className="mt-6 space-y-4">
              {result.tickets.map((t, i) => (
                <div key={t.id} className="flex flex-col items-center gap-4 border-2 border-black bg-white p-6 shadow-[6px_6px_0_#0a0a0a] text-center sm:flex-row sm:text-left">
                  <QrImage value={t.code} size={150} label={`QR ticket ${i + 1} of ${result.tickets.length}, code ${t.code}`} />
                  <div>
                    <p className="label">Ticket {i + 1} of {result.tickets.length} · {cat?.name}</p>
                    <p className="font-mono text-lg font-extrabold">{t.code}</p>
                    <p className="mt-1 text-sm text-[#454545]">{result.order.customerName}</p>
                    <div className="mt-2"><StatusPill status={t.status} /></div>
                    <p className="mt-2 text-xs text-[#454545]">
                      {t.status === 'used' ? 'Already checked in — this QR cannot be used again.' : 'Show this QR at the entrance. Each ticket admits one person, once.'}
                    </p>
                  </div>
                </div>
              ))}
              {result.tickets.length === 0 && <p className="text-sm text-[#454545]">Approved — tickets are being generated. Refresh in a moment.</p>}
            </div>
          )}
        </section>
      )}
    </div>
  )
}

/* ---------------- Static pages ---------------- */
function StaticShell({ eyebrow, title, children }: { eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl py-12">
      <p className="eyebrow text-[#0a0a0a]">{eyebrow}</p>
      <h1 className="mt-2 display text-5xl">{title}</h1>
      <div className="mt-6 space-y-5 leading-relaxed text-[#262626]">{children}</div>
    </div>
  )
}

export function HowItWorksPage() {
  const steps = [
    { icon: <Search size={20} aria-hidden />, title: 'Find your event', body: 'Browse events from every organiser on the platform, or open an organiser’s own link (thetakeover.fun/their-name) to see only their events.' },
    { icon: <Ticket size={20} aria-hidden />, title: 'Pick a category', body: 'Choose Regular, VIP, a table — whatever the organiser offers — and how many tickets you need, within the per-order limit.' },
    { icon: <Banknote size={20} aria-hidden />, title: 'Pay the organiser directly', body: 'Transfer to the bank account shown for that organiser. Your money goes to them, not a middleman. Then upload your transfer proof.' },
    { icon: <BadgeCheck size={20} aria-hidden />, title: 'Get verified', body: 'The organiser checks your proof and approves the order. Until then it shows as pending under your order reference.' },
    { icon: <QrCode size={20} aria-hidden />, title: 'Show your QR at the door', body: 'Approved orders get unique, single-use QR tickets. The organiser scans them at the entrance — a used ticket can never be admitted twice.' },
  ]
  return (
    <StaticShell eyebrow="How it works" title="From discovery to the door">
      <div className="space-y-4">
        {steps.map((s, i) => (
          <div key={s.title} className="card flex gap-4 p-6">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#f4f4f4] text-[#0a0a0a]">{s.icon}</span>
            <div>
              <h2 className="font-extrabold">{i + 1}. {s.title}</h2>
              <p className="mt-1 text-[15px] text-[#454545]">{s.body}</p>
            </div>
          </div>
        ))}
      </div>
      <p>Organisers: accounts are created by the platform Super Admin only. If you run events and want in, reach out via the <Link className="font-bold text-[#0a0a0a] hover:underline" to="/contact">contact page</Link>.</p>
      <Link to="/" className="btn btn-primary">Browse events <ArrowRight size={16} aria-hidden /></Link>
    </StaticShell>
  )
}

export function TermsPage() {
  return (
    <StaticShell eyebrow="Legal" title="Terms of use">
      <p>By buying a ticket on thetakeover.fun you agree to these terms. The platform hosts independent organisers; each event, its pricing, bank account, verification and entry decisions belong to that organiser.</p>
      <h2 className="text-xl font-extrabold">Orders and payment</h2>
      <p>An order is only confirmed when the organiser approves your payment proof. Uploading proof does not guarantee a ticket if the transfer cannot be verified, is for the wrong amount, or the category has sold out. Keep your order reference safe — it, with your email, is how you retrieve your tickets.</p>
      <h2 className="text-xl font-extrabold">Tickets and entry</h2>
      <p>Each QR ticket is unique and admits one person once. Screenshots shared with others may be scanned first and will then fail for you. The organiser may refuse entry for safety, capacity, age restrictions stated on the event, or invalid tickets.</p>
      <h2 className="text-xl font-extrabold">Refunds and changes</h2>
      <p>Refund, postponement and cancellation policies are set by each organiser. Contact the organiser named on your event page first; the platform can help escalate unresolved cases.</p>
      <h2 className="text-xl font-extrabold">Organisers</h2>
      <p>Organiser accounts are issued by the Super Admin. Organisers are responsible for accurate event details, correct bank information, timely verification, and honouring approved tickets. Accounts that misuse the platform may be suspended.</p>
    </StaticShell>
  )
}

export function PrivacyPage() {
  return (
    <StaticShell eyebrow="Legal" title="Privacy">
      <p>We collect only what a ticket order needs: your name, email, phone number, and the payment proof you upload. That information is visible to the organiser of the event you bought from and to the platform Super Admin for support and oversight — never to other organisers.</p>
      <h2 className="text-xl font-extrabold">How it is used</h2>
      <p>To verify your payment, issue and scan your QR ticket, and contact you about your order or event changes. We do not sell personal data.</p>
      <h2 className="text-xl font-extrabold">Payment proofs</h2>
      <p>Proof images are stored for verification and dispute handling. Avoid uploading images that show unrelated account details beyond the transfer itself.</p>
      <h2 className="text-xl font-extrabold">Your choices</h2>
      <p>You can ask the organiser or the platform to correct or delete your order information after the event, subject to records the organiser must keep for accounting.</p>
    </StaticShell>
  )
}

export function ContactPage() {
  const { state } = useStore()
  const [sent, setSent] = useState(false)
  return (
    <StaticShell eyebrow="Contact" title="Talk to us">
      <p>Questions about a specific event or payment? Contact that event’s organiser first — their name is on the event page and your order. For platform issues, organiser accounts, or anything unresolved, message us below.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card p-5">
          <Mail className="text-[#0a0a0a]" aria-hidden />
          <h2 className="mt-2 font-extrabold">Email</h2>
          <p className="mt-1 text-sm text-[#454545]">hello@thetakeover.fun</p>
        </div>
        <div className="card p-5">
          <Phone className="text-[#0a0a0a]" aria-hidden />
          <h2 className="mt-2 font-extrabold">Organisers on the platform</h2>
          <p className="mt-1 text-sm text-[#454545]">{state.admins.filter((a) => a.role === 'admin').length} independent organisers, each reachable via their page.</p>
        </div>
      </div>
      {sent ? (
        <div className="card flex items-center gap-3 p-6 font-semibold text-[#0a0a0a]">
          <CheckCircle2 aria-hidden /> Message noted. In demo mode nothing is sent — email hello@thetakeover.fun for a real reply.
        </div>
      ) : (
        <form className="card space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); setSent(true) }}>
          <Field label="Your name"><input className="input" required autoComplete="name" placeholder="Full name" /></Field>
          <Field label="Email"><input className="input" type="email" required autoComplete="email" placeholder="you@example.com" /></Field>
          <Field label="Message"><textarea className="input" rows={4} required placeholder="How can we help? Include your order reference if it is about an order." /></Field>
          <button className="btn btn-primary w-full"><User size={16} aria-hidden /> Send message</button>
        </form>
      )}
    </StaticShell>
  )
}

export function NotFoundPage({ title = 'Page not found', body = 'That page does not exist — it may be an organiser link that has changed, or a mistyped address.' }: { title?: string; body?: string }) {
  return (
    <div className="mx-auto max-w-xl py-20 text-center">
      <p className="eyebrow text-[#0a0a0a]">404</p>
      <h1 className="mt-2 display text-5xl">{title}</h1>
      <p className="mt-3 leading-relaxed text-[#454545]">{body}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn btn-primary">Browse events</Link>
        <Link to="/order-lookup" className="btn btn-ghost">Find my ticket</Link>
      </div>
    </div>
  )
}
