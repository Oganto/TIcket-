import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowRight, ArrowUpRight, BadgeCheck, Banknote, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight,
  Clock, Copy, Landmark, Mail, MapPin, Minus, Phone, Plus, QrCode, Search, ShieldCheck, Ticket,
  Upload, User, XCircle,
} from 'lucide-react'
import { useStore } from '../store'
import { Avatar, Empty, EventCard, EventCover, Field, QrImage, Skeletons, StatusPill } from '../components/ui'
import type { Order, Ticket as TicketType } from '../types'
import { fmtDate, fmtDateTime, fmtTime, ngn, presentedBy } from '../utils'

/* ---------------- Home ---------------- */
export function HomePage() {
  const { state, loading } = useStore()
  const [query, setQuery] = useState('')
  const [city, setCity] = useState('all')
  const [organiser, setOrganiser] = useState('all')
  const [when, setWhen] = useState('all')
  const [showAll, setShowAll] = useState(false)
  const featuredRef = useRef<HTMLDivElement>(null)
  const recommendedRef = useRef<HTMLDivElement>(null)
  const published = state.events.filter((e) => e.status === 'published')
    .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))
  const cities = [...new Set(published.map((e) => e.city))].sort()
  const organisers = state.admins.filter((a) => a.role !== 'customer' && a.slug && a.status === 'active')
  const now = Date.now()
  const inWhen = (iso: string) => {
    const t = +new Date(iso)
    if (when === 'week') return t >= now && t <= now + 7 * 864e5
    if (when === 'month') return t >= now && t <= now + 31 * 864e5
    return true
  }
  const searching = query.trim() !== '' || city !== 'all' || organiser !== 'all' || when !== 'all'
  const results = published.filter((e) => {
    const admin = state.admins.find((a) => a.id === e.adminId)
    const hay = `${e.title} ${e.venue} ${e.city} ${admin?.displayName ?? ''}`.toLowerCase()
    return hay.includes(query.toLowerCase())
      && (city === 'all' || e.city === city)
      && (organiser === 'all' || e.adminId === organiser)
      && inWhen(e.startsAt)
  })
  const featured = published.slice(0, 6)
  const recommended = [...published].reverse().slice(0, 8)
  const heroEvent = featured[0]
  const popular = showAll ? results : results.slice(0, 6)
  const clear = () => { setQuery(''); setCity('all'); setOrganiser('all'); setWhen('all') }
  const scrollRow = (ref: React.RefObject<HTMLDivElement | null>, dir: 1 | -1) =>
    ref.current?.scrollBy({ left: dir * Math.min(560, ref.current.clientWidth * .85), behavior: 'smooth' })

  /* Featured carousel auto-advance (paused for reduced motion / hidden tab) */
  useEffect(() => {
    const el = featuredRef.current
    if (!el || featured.length < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => {
      if (document.hidden) return
      const max = el.scrollWidth - el.clientWidth
      if (el.scrollLeft >= max - 8) el.scrollTo({ left: 0, behavior: 'smooth' })
      else el.scrollBy({ left: Math.min(560, el.clientWidth * .85), behavior: 'smooth' })
    }, 5000)
    return () => window.clearInterval(id)
  }, [featured.length])

  const sectionHead = (title: string, ref?: React.RefObject<HTMLDivElement | null>, more?: React.ReactNode) => (
    <div className="mb-5 flex items-center justify-between gap-3">
      <h2 className="text-[22px] font-bold tracking-tight text-white sm:text-2xl">{title}</h2>
      <div className="flex items-center gap-2">
        {more}
        {ref && (
          <>
            <button className="icon-btn !h-10 !w-10" aria-label={`Scroll ${title} back`} onClick={() => scrollRow(ref, -1)}><ChevronLeft size={18} aria-hidden /></button>
            <button className="icon-btn !h-10 !w-10" aria-label={`Scroll ${title} forward`} onClick={() => scrollRow(ref, 1)}><ChevronRight size={18} aria-hidden /></button>
          </>
        )}
      </div>
    </div>
  )

  return (
    <div>
      {/* Hero: darkened flyer photo, centred headline, search panel */}
      <section className="full-bleed relative overflow-hidden bg-[#050505]">
        {heroEvent && (
          <div className="absolute inset-0" aria-hidden>
            <EventCover ev={heroEvent} className="h-full" />
            <div className="absolute inset-0 bg-black/72" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-[#050505]" />
          </div>
        )}
        <div className="relative mx-auto max-w-5xl px-4 pb-14 pt-16 text-center sm:px-6 sm:pt-24">
          <p className="rise text-xs font-bold uppercase tracking-[.2em] text-[#0fbf5f]">The Takeover — Events &amp; Tickets</p>
          <h1 className="rise rise-1 mx-auto mt-4 max-w-3xl text-[42px] font-extrabold leading-[1.04] tracking-tight text-white sm:text-6xl">
            Your next big night starts here
          </h1>
          <p className="rise rise-2 mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#d4d4d8] sm:text-lg">
            Discover events from independent organisers, pay them directly by bank transfer,
            and get a unique QR ticket once your payment is verified.
          </p>
          <form
            className="rise rise-3 mx-auto mt-9 grid max-w-4xl gap-3 rounded-3xl border border-white/10 bg-[#141414]/95 p-3 text-left shadow-2xl sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.4fr_auto]"
            onSubmit={(e) => { e.preventDefault(); document.getElementById('events')?.scrollIntoView({ behavior: 'smooth' }) }}
            role="search" aria-label="Search events"
          >
            <div>
              <label className="sr-only" htmlFor="hero-city">City</label>
              <select id="hero-city" className="search-field" value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="all">All cities</option>
                {cities.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="sr-only" htmlFor="hero-organiser">Organiser</label>
              <select id="hero-organiser" className="search-field" value={organiser} onChange={(e) => setOrganiser(e.target.value)}>
                <option value="all">All organisers</option>
                {organisers.map((a) => <option key={a.id} value={a.id}>{a.displayName}</option>)}
              </select>
            </div>
            <div>
              <label className="sr-only" htmlFor="hero-when">When</label>
              <select id="hero-when" className="search-field" value={when} onChange={(e) => setWhen(e.target.value)}>
                <option value="all">Any date</option>
                <option value="week">This week</option>
                <option value="month">This month</option>
              </select>
            </div>
            <div>
              <label className="sr-only" htmlFor="hero-query">Search events, venues, cities</label>
              <input id="hero-query" className="search-field" value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Search events, venues, cities…" />
            </div>
            <button className="btn btn-primary w-full lg:w-auto" type="submit">
              <Search size={18} aria-hidden /> Search
            </button>
          </form>
          <div className="rise rise-4 mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[13px] font-semibold text-[#d4d4d8]">
            <span className="flex items-center gap-1.5"><ShieldCheck size={15} className="text-[#0fbf5f]" aria-hidden /> Verified QR entry</span>
            <span className="flex items-center gap-1.5"><Landmark size={15} className="text-[#0fbf5f]" aria-hidden /> Pay organisers directly</span>
            <span className="flex items-center gap-1.5"><Ticket size={15} className="text-[#0fbf5f]" aria-hidden /> Single-use tickets</span>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="py-10"><Skeletons /></div>
      ) : searching ? (
        <section id="events" className="scroll-mt-24 py-10">
          {sectionHead('Search results', undefined,
            <button className="btn btn-outline btn-sm" onClick={clear}>Clear filters</button>)}
          {results.length === 0 ? (
            <Empty title="No events found" body="Try a different search, city, organiser or date — new events are added by organisers all the time."
              action={<button className="btn btn-ghost" onClick={clear}>Clear filters</button>} />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((ev) => <EventCard key={ev.id} ev={ev} />)}
            </div>
          )}
        </section>
      ) : (
        <>
          {featured.length > 0 && (
            <section className="py-10" aria-label="Featured events">
              {sectionHead('Featured Events', featuredRef)}
              <div ref={featuredRef} className="no-scrollbar snap-row -mx-4 flex gap-5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
                {featured.map((ev) => {
                  const cats = state.categories.filter((c) => c.eventId === ev.id)
                  const from = cats.length ? Math.min(...cats.map((c) => c.price)) : null
                  const admin = state.admins.find((a) => a.id === ev.adminId)
                  return (
                    <article key={ev.id} className="group relative w-[88vw] max-w-[640px] shrink-0 snap-start overflow-hidden rounded-2xl border border-white/10 bg-[#111113] sm:w-[600px]">
                      <Link to={`/event/${ev.slug}`} className="block" aria-label={ev.title}>
                        <EventCover ev={ev} className="aspect-[16/9]" />
                        <span className="absolute left-4 top-4 rounded-full bg-[#0fbf5f] px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-[#04150a]">Featured</span>
                        {admin && <span className="absolute right-4 top-4"><Avatar name={admin.displayName} logoUrl={admin.logoUrl} size={48} width={76} rounded="xl" /></span>}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/92 via-black/55 to-transparent p-5 pt-16">
                          <h3 className="text-2xl font-extrabold tracking-tight text-white transition group-hover:text-[#0fbf5f]">{ev.title}</h3>
                          <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#d4d4d8]">
                            <span className="flex items-center gap-1.5"><CalendarDays size={14} className="text-[#0fbf5f]" aria-hidden />{fmtDate(ev.startsAt)} · {fmtTime(ev.startsAt)}</span>
                            <span className="flex items-center gap-1.5"><MapPin size={14} className="text-[#0fbf5f]" aria-hidden />{ev.venue}, {ev.city}</span>
                          </p>
                          <div className="mt-4 flex items-center justify-between gap-3">
                            {from !== null && <p className="font-semibold text-white">From {ngn(from)}</p>}
                            <span className="btn btn-primary btn-sm btn-pill">Get Tickets</span>
                          </div>
                        </div>
                      </Link>
                    </article>
                  )
                })}
              </div>
            </section>
          )}

          {recommended.length > 0 && (
            <section className="py-4" aria-label="Recommended events">
              {sectionHead('Recommended For You', recommendedRef)}
              <div ref={recommendedRef} className="no-scrollbar snap-row -mx-4 flex gap-5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
                {recommended.map((ev) => (
                  <div key={ev.id} className="w-[78vw] max-w-[340px] shrink-0 snap-start sm:w-[320px]">
                    <EventCard ev={ev} />
                  </div>
                ))}
              </div>
            </section>
          )}

          <section id="events" className="scroll-mt-24 py-10">
            {sectionHead('Popular Events', undefined,
              results.length > 6 ? (
                <button className="btn btn-outline btn-sm" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? 'View Less' : 'View More'}
                </button>
              ) : undefined)}
            {popular.length === 0 ? (
              <Empty title="No events yet — check back soon" body="Organisers have not published any events yet. Create your free account now so you are ready when tickets drop."
                action={<Link className="btn btn-primary" to="/signup">Create free account</Link>} />
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {popular.map((ev) => <EventCard key={ev.id} ev={ev} />)}
              </div>
            )}
          </section>
        </>
      )}

      {organisers.length > 0 && (
        <section className="border-t border-white/10 py-12">
          <h2 className="text-[22px] font-bold tracking-tight text-white sm:text-2xl">Follow an organiser</h2>
          <div className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-[#111113]">
            {organisers.map((a, i) => {
              const count = published.filter((e) => e.adminId === a.id).length
              return (
                <Link key={a.id} to={`/${a.slug}`}
                  className={`event-row group flex items-center gap-4 px-4 py-5 sm:gap-5 sm:px-6 ${i > 0 ? 'border-t border-white/8' : ''}`}>
                  <Avatar name={a.displayName} logoUrl={a.logoUrl} size={80} width={118} rounded="xl" className="max-w-[36vw]" />
                  <span className="min-w-0 flex-1">
                    <span className="row-title block truncate text-xl font-bold text-white transition">{a.displayName}</span>
                    <span className="mt-1 block text-[15px] leading-snug text-[#c9c9d1]">
                      {a.brandName ? <>by {a.brandName} · </> : null}thetakeover.fun/{a.slug} · {count} live event{count === 1 ? '' : 's'}
                    </span>
                  </span>
                  <ArrowUpRight className="row-arrow shrink-0 text-[#a1a1aa]" size={22} aria-hidden />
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
  const admin = state.admins.find((a) => a.slug === slug && a.role !== 'customer')
  if (loading) return <div className="py-10"><Skeletons count={3} /></div>
  if (!admin) return <NotFoundPage />
  const events = state.events
    .filter((e) => e.adminId === admin.id && e.status === 'published')
    .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))
  const link = `${window.location.origin}/${admin.slug}`
  return (
    <div className="py-10">
      <section className="overflow-hidden rounded-2xl border border-white/10">
        <div className="poster-pattern p-8 text-white sm:p-12">
          <Avatar name={admin.displayName} logoUrl={admin.logoUrl} size={112} width={172} rounded="xl" className="max-w-[72vw]" />
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">{admin.displayName}</h1>
          {admin.brandName && (
            <p className="mt-1.5 text-lg font-bold text-[#0fbf5f]">by {admin.brandName}</p>
          )}
          {admin.bio && <p className="mt-2 max-w-2xl leading-relaxed text-[#d4d4d8]">{admin.bio}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="mono rounded-full border border-white px-3 py-1.5 text-sm font-bold">thetakeover.fun/{admin.slug}</span>
            <button
              className="btn btn-sm border-white bg-[#1a1a1a] text-white hover:bg-black hover:text-white"
              onClick={async () => { await navigator.clipboard.writeText(link).catch(() => {}); toast('Organiser link copied.') }}
            >
              <Copy size={15} aria-hidden /> Copy link
            </button>
            {admin.status === 'suspended' && <span className="rounded-full bg-[#1a1a1a] px-3 py-1.5 text-sm font-bold text-[#f87171]">Sales paused by platform</span>}
          </div>
        </div>
      </section>
      <h2 className="mt-10 text-2xl font-bold tracking-tight text-white">Events by {admin.displayName}</h2>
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
  const { state, loading, createOrder, uploadImage, toast, currentUser } = useStore()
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
  const isCustomer = currentUser?.role === 'customer'
  useEffect(() => {
    if (isCustomer && currentUser) {
      // Name intentionally starts empty — no suggested/prefilled name.
      setEmail(currentUser.email)
    }
  }, [isCustomer, currentUser])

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
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#1a1a1a] text-white">
          <CheckCircle2 size={32} aria-hidden />
        </span>
        <h1 className="mt-5 font-extrabold tracking-tight text-white text-4xl">Order received</h1>
        <p className="mt-3 leading-relaxed text-[#a1a1aa]">
          Your payment screenshot is with <strong>by {presentedBy(admin) || 'the organiser'}</strong> for verification.
          Once approved, your QR ticket{done.quantity > 1 ? 's' : ''} will be emailed to <strong>{done.customerEmail}</strong> and saved under My Tickets.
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
            <div className="flex justify-between"><dt className="text-[#a1a1aa]">Event</dt><dd className="font-semibold">{ev.title}</dd></div>
            <div className="flex justify-between"><dt className="text-[#a1a1aa]">Tickets</dt><dd className="font-semibold">{done.quantity} × {selected?.name}</dd></div>
            <div className="flex justify-between"><dt className="text-[#a1a1aa]">Total paid</dt><dd className="font-semibold">{ngn(done.total)}</dd></div>
            <div className="flex justify-between"><dt className="text-[#a1a1aa]">Email</dt><dd className="font-semibold">{done.customerEmail}</dd></div>
          </dl>
          <button
            className="btn btn-ghost mt-5 w-full"
            onClick={async () => { await navigator.clipboard.writeText(done.reference).catch(() => {}); toast('Reference copied — keep it safe.') }}
          >
            <Copy size={16} aria-hidden /> Copy reference
          </button>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button className="btn btn-primary" onClick={() => navigate('/my-tickets')}>
            View My Tickets
          </button>
          <Link className="btn btn-ghost" to="/">Browse more events</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="py-8">
      <Link to={admin ? `/${admin.slug}` : '/'} className="text-sm font-bold text-white hover:underline">
        ← {admin ? `More from ${admin.displayName}` : 'All events'}
      </Link>
      <section className="group relative mt-4 overflow-hidden rounded-2xl border border-white/10">
        <EventCover ev={ev} className="h-[340px] sm:h-[440px]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/94 via-black/45 to-transparent" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0fbf5f] px-3.5 py-1.5 text-[13px] font-extrabold text-[#04150a]">
            <CalendarDays size={14} aria-hidden /> {fmtDate(ev.startsAt)} · {fmtTime(ev.startsAt)}
          </span>
          <h1 className="mt-3 max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-5xl">{ev.title}</h1>
          <p className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-[#d4d4d8]">
            <span className="flex items-center gap-1.5"><MapPin size={15} className="text-[#0fbf5f]" aria-hidden /> {ev.venue}, {ev.city}</span>
            {admin && (
              <Link to={`/${admin.slug}`} className="flex items-center gap-2.5 text-[15px] font-bold text-white transition hover:text-[#0fbf5f]">
                <Avatar name={admin.displayName} logoUrl={admin.logoUrl} size={52} width={80} rounded="xl" />
                <span>by {presentedBy(admin)}</span>
                <BadgeCheck size={15} className="text-[#0fbf5f]" aria-hidden />
              </Link>
            )}
          </p>
          <a href="#buy" className="btn btn-primary btn-pill mt-5">Get Tickets</a>
        </div>
      </section>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.15fr_.85fr]">
        <div>
          <div className="card p-6 sm:p-8">
            <h2 className="text-xl font-bold text-white">About this event</h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-[#d4d4d8]">{ev.description}</p>
          </div>

          <h2 className="mt-8 text-[22px] font-bold tracking-tight text-white">Ticket Types</h2>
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
                  className={`card w-full p-5 text-left ${active ? '!border-[#0fbf5f] ring-1 ring-[#0fbf5f]/50' : ''} ${st !== 'open' ? 'opacity-60' : 'card-hover cursor-pointer'}`}
                >
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-lg font-extrabold">{c.name}</span>
                    <span className="text-lg font-extrabold text-[#0fbf5f]">{ngn(c.price)}</span>
                  </span>
                  {c.description && <span className="mt-1 block text-sm text-[#a1a1aa]">{c.description}</span>}
                  <span className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-[#a1a1aa]">
                    <span className="chip">
                      {st === 'open' ? `${left} left` : st === 'soldout' ? 'Sold out' : st === 'soon' ? `Opens ${fmtDateTime(c.saleStart)}` : 'Sales closed'}
                    </span>
                    {c.saleEnd && st === 'open' && <span className="chip"><Clock size={12} aria-hidden /> Until {fmtDate(c.saleEnd)}</span>}
                    <span className="chip">Max {c.maxPerOrder} per order</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Purchase flow */}
        <aside id="buy" className="scroll-mt-24 lg:sticky lg:top-24 lg:self-start">
          <form onSubmit={submit} className="card p-6" aria-label="Buy tickets">
            <h2 className="flex items-center gap-2 text-xl font-extrabold"><Ticket className="text-white" aria-hidden /> Buy tickets</h2>
            {!selected ? (
              <p className="mt-3 text-sm text-[#a1a1aa]">Tickets are not on sale for this event yet.</p>
            ) : !isCustomer ? (
              <div className="mt-4">
                <p className="text-sm leading-relaxed text-[#a1a1aa]">
                  {currentUser
                    ? 'You are signed in with an organiser account. Sign up or log in as a customer to buy tickets — your QR will be emailed to you and saved under My Tickets.'
                    : 'Sign up with your email to buy this ticket. You will pay the organiser by bank transfer, upload your screenshot, and get your QR ticket by email once they approve.'}
                </p>
                <Link to="/signup" state={{ from: `/event/${ev.slug}` }} className="btn btn-primary mt-5 w-full">Sign up to buy</Link>
                <Link to="/login" state={{ from: `/event/${ev.slug}` }} className="btn btn-ghost mt-2.5 w-full">Login</Link>
                <p className="mt-4 flex items-center justify-between rounded-2xl bg-[#1a1a1a] p-4 text-base">
                  <span className="text-[#a1a1aa]">{selected.name}</span>
                  <strong className="text-[#0fbf5f]">{ngn(selected.price)}</strong>
                </p>
              </div>
            ) : (
              <>
                <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#1a1a1a] p-4">
                  <div>
                    <p className="font-extrabold">{selected.name}</p>
                    <p className="text-sm text-[#a1a1aa]">{ngn(selected.price)} each</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" className="icon-btn !h-10 !w-10" aria-label="Decrease quantity"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus size={16} aria-hidden /></button>
                    <span className="w-8 text-center text-lg font-extrabold" aria-live="polite">{qty}</span>
                    <button type="button" className="icon-btn !h-10 !w-10" aria-label="Increase quantity"
                      onClick={() => setQty((q) => Math.min(maxQty, q + 1))}><Plus size={16} aria-hidden /></button>
                  </div>
                </div>
                <p className="mt-3 flex justify-between text-base"><span className="text-[#a1a1aa]">Total</span><strong className="text-xl text-[#0fbf5f]">{ngn(total)}</strong></p>

                <div className="mt-5 space-y-4">
                  <Field label="Full name">
                    <input className="input" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" placeholder="Your full name" />
                  </Field>
                  <Field label="Email">
                    <input className="input" type="email" value={email} readOnly required autoComplete="email" placeholder="you@example.com" />
                  </Field>
                  <Field label="Phone (WhatsApp)">
                    <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required autoComplete="tel" placeholder="0803 000 0000" />
                  </Field>
                </div>

                <div className="mt-6 rounded-2xl border border-white/15 bg-[#141414] p-4">
                  <h3 className="flex items-center gap-3 text-lg font-extrabold">
                    {admin
                      ? <Avatar name={admin.displayName} logoUrl={admin.logoUrl} size={56} width={86} rounded="xl" />
                      : <Landmark size={18} className="text-white" aria-hidden />}
                    Pay by bank transfer
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#a1a1aa]">
                    Transfer <strong className="text-white">{ngn(total)}</strong> to{' '}
                    <strong className="text-white">by {presentedBy(admin) || 'the organiser'}</strong>’s account below, then upload your proof.
                  </p>
                  {admin?.bankAccountNumber ? (
                    <dl className="mt-3 space-y-1.5 text-sm">
                      <div className="flex justify-between gap-2"><dt className="text-[#a1a1aa]">Bank</dt><dd className="font-bold">{admin.bankName}</dd></div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#a1a1aa]">Account number</dt>
                        <dd className="flex items-center gap-1.5 font-mono font-bold">
                          {admin.bankAccountNumber}
                          <button type="button" className="text-white" aria-label="Copy account number"
                            onClick={async () => { await navigator.clipboard.writeText(admin.bankAccountNumber).catch(() => {}); toast('Account number copied.') }}>
                            <Copy size={14} aria-hidden />
                          </button>
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2"><dt className="text-[#a1a1aa]">Account name</dt><dd className="font-bold">{admin.bankAccountName}</dd></div>
                    </dl>
                  ) : (
                    <p className="mt-2 text-sm font-semibold text-white">This organiser has not added bank details yet — contact them before paying.</p>
                  )}
                </div>

                <div className="mt-5">
                  <span className="label">Payment screenshot</span>
                  <input ref={fileRef} type="file" accept="image/*" className="sr-only" aria-label="Upload payment proof"
                    onChange={(e) => void onProof(e.target.files?.[0])} />
                  {proofUrl ? (
                    <div className="overflow-hidden rounded-2xl border border-white/10">
                      <img src={proofUrl} alt="Your payment proof" className="max-h-56 w-full object-contain bg-white" />
                      <div className="flex items-center justify-between gap-2 bg-[#1a1a1a] px-4 py-2.5 text-sm">
                        <span className="min-w-0 truncate font-semibold">{proofName || 'Proof uploaded'}</span>
                        <button type="button" className="shrink-0 font-bold text-white" onClick={() => fileRef.current?.click()}>Change</button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => fileRef.current?.click()}
                      className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-white/20 bg-[#141414] px-4 py-7 text-sm font-semibold text-[#a1a1aa] transition hover:border-[#0a0a0a] hover:text-white">
                      <Upload size={22} aria-hidden /> Upload payment screenshot
                      <span className="text-xs font-normal">Image, up to 5MB</span>
                    </button>
                  )}
                </div>

                <button className="btn btn-primary mt-6 w-full" disabled={submitting || saleState(selected) !== 'open'}>
                  {submitting ? 'Submitting…' : `Submit order · ${ngn(total)}`}
                </button>
                <p className="mt-3 text-center text-xs leading-relaxed text-[#a1a1aa]">
                  Your order stays <strong>pending</strong> until {admin?.displayName} verifies the transfer.
                  Then your QR ticket is emailed to you and saved under My Tickets.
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
      <p className="eyebrow text-center text-white">Order lookup</p>
      <h1 className="mt-2 text-center font-extrabold tracking-tight text-white text-5xl">Find my ticket</h1>
      <p className="mx-auto mt-3 max-w-md text-center leading-relaxed text-[#a1a1aa]">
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
              <p className="mt-1 text-sm text-[#a1a1aa]">
                {result.order.quantity} × {cat?.name ?? 'Ticket'} · {ngn(result.order.total)} · {admin?.displayName}
              </p>
              {ev && <p className="mt-1 flex items-center gap-1.5 text-sm text-[#a1a1aa]"><CalendarDays size={14} aria-hidden /> {fmtDateTime(ev.startsAt)} · {ev.venue}, {ev.city}</p>}
            </div>
            <StatusPill status={result.order.status} />
          </div>

          {result.order.status === 'pending' && (
            <div className="mt-5 flex gap-3 rounded-2xl bg-[#1a1a1a] p-4 text-sm leading-relaxed text-[#e4e4e7]">
              <Clock className="mt-0.5 shrink-0" size={18} aria-hidden />
              <p>Payment verification is pending with {admin?.displayName}. Your QR ticket will appear here once approved — check back soon.</p>
            </div>
          )}
          {result.order.status === 'rejected' && (
            <div className="mt-5 flex gap-3 rounded-2xl bg-[#1a1a1a] p-4 text-sm leading-relaxed text-white">
              <XCircle className="mt-0.5 shrink-0" size={18} aria-hidden />
              <p>This order was rejected{result.order.rejectReason ? `: ${result.order.rejectReason}` : '.'} Contact {admin?.displayName} if you believe this is a mistake.</p>
            </div>
          )}
          {result.order.status === 'approved' && (
            <div className="mt-6 space-y-4">
              {result.tickets.map((t, i) => (
                <div key={t.id} className="card flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:text-left">
                  <QrImage value={t.code} size={150} label={`QR ticket ${i + 1} of ${result.tickets.length}, code ${t.code}`} />
                  <div>
                    <p className="label">Ticket {i + 1} of {result.tickets.length} · {cat?.name}</p>
                    <p className="font-mono text-lg font-extrabold">{t.code}</p>
                    <p className="mt-1 text-sm text-[#a1a1aa]">{result.order.customerName}</p>
                    <div className="mt-2"><StatusPill status={t.status} /></div>
                    <p className="mt-2 text-xs text-[#a1a1aa]">
                      {t.status === 'used' ? 'Already checked in — this QR cannot be used again.' : 'Show this QR at the entrance. Each ticket admits one person, once.'}
                    </p>
                  </div>
                </div>
              ))}
              {result.tickets.length === 0 && <p className="text-sm text-[#a1a1aa]">Approved — tickets are being generated. Refresh in a moment.</p>}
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
      <p className="eyebrow text-white">{eyebrow}</p>
      <h1 className="mt-2 font-extrabold tracking-tight text-white text-5xl">{title}</h1>
      <div className="mt-6 space-y-5 leading-relaxed text-[#e4e4e7]">{children}</div>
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
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#1a1a1a] text-white">{s.icon}</span>
            <div>
              <h2 className="font-extrabold">{i + 1}. {s.title}</h2>
              <p className="mt-1 text-[15px] text-[#a1a1aa]">{s.body}</p>
            </div>
          </div>
        ))}
      </div>
      <p>Run events? Create your account and publish on your own page — or reach out via the <Link className="font-bold text-white hover:underline" to="/contact">contact page</Link>.</p>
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
      <p>Organiser accounts are created by the platform Super Admin. Organisers are responsible for accurate event details, correct bank information, timely verification, and honouring approved tickets. Accounts that misuse the platform may be suspended.</p>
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
          <Mail className="text-white" aria-hidden />
          <h2 className="mt-2 font-extrabold">Email</h2>
          <p className="mt-1 text-sm text-[#a1a1aa]">hello@thetakeover.fun</p>
        </div>
        <div className="card p-5">
          <Phone className="text-white" aria-hidden />
          <h2 className="mt-2 font-extrabold">Organisers on the platform</h2>
          <p className="mt-1 text-sm text-[#a1a1aa]">{state.admins.filter((a) => a.role !== 'customer').length} independent organisers, each reachable via their page.</p>
        </div>
      </div>
      {sent ? (
        <div className="card flex items-center gap-3 p-6 font-semibold text-white">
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
      <p className="eyebrow text-white">404</p>
      <h1 className="mt-2 font-extrabold tracking-tight text-white text-5xl">{title}</h1>
      <p className="mt-3 leading-relaxed text-[#a1a1aa]">{body}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn btn-primary">Browse events</Link>
        <Link to="/order-lookup" className="btn btn-ghost">Find my ticket</Link>
      </div>
    </div>
  )
}
