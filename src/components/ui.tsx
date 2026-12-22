import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  CalendarDays, LayoutDashboard, LogOut, MapPin, Menu, Plus, Search, ShieldCheck, Ticket, Upload, User, X,
} from 'lucide-react'
import { useStore } from '../store'
import type { EventItem } from '../types'
import { fmtDate, fmtTime, initials, ngn, presentedBy } from '../utils'

/** Organiser logo / profile picture, falling back to initials. */
export function Avatar({ name, logoUrl, size = 44, width, rounded = 'xl', className = '' }: {
  name: string; logoUrl?: string; size?: number; width?: number; rounded?: 'full' | 'xl'; className?: string
}) {
  const radius = rounded === 'full' ? 'rounded-full' : 'rounded-2xl'
  const tileWidth = width ?? size
  if (logoUrl) {
    // Logos are never cropped: object-contain inside a white tile with padding,
    // so dark/wide logos stay fully visible and legible on the black theme.
    return (
      <span className={`${radius} inline-flex shrink-0 items-center justify-center overflow-hidden border border-white/20 bg-white shadow-[0_2px_14px_rgba(0,0,0,.45)] ${className}`}
        style={{ width: tileWidth, height: size, padding: Math.max(3, Math.round(size * 0.09)) }}>
        <img src={logoUrl} alt={`${name} logo`} width={tileWidth} height={size}
          className="h-full w-full object-contain" loading="lazy" />
      </span>
    )
  }
  return (
    <span aria-hidden className={`${radius} flex shrink-0 items-center justify-center border border-white/10 bg-[rgba(15,191,95,.14)] font-extrabold text-[#0fbf5f] ${className}`}
      style={{ width: tileWidth, height: size, fontSize: Math.max(11, Math.round(size * 0.36)) }}>
      {initials(name)}
    </span>
  )
}

/** Upload/change/remove an organiser logo (stored in the avatars bucket,
 *  inline-image fallback if storage is unavailable). */
export function LogoUpload({ value, onChange, name, label = 'Logo / profile picture' }: {
  value: string; onChange: (url: string) => void; name: string; label?: string
}) {
  const { uploadImage, toast } = useStore()
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  return (
    <div>
      <span className="label">{label}</span>
      <input ref={ref} type="file" accept="image/*" className="sr-only" aria-label={`Upload ${label.toLowerCase()}`}
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          setBusy(true)
          try { onChange(await uploadImage(file, 'avatars')); toast('Logo uploaded — press Save to publish it.') }
          catch (err) { toast(err instanceof Error ? err.message : 'Upload failed.', 'error') }
          finally { setBusy(false) }
        }} />
      <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#141414] p-4">
        <Avatar name={name || 'Organiser'} logoUrl={value} size={76} width={120} rounded="xl" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">{value ? 'Logo set' : 'No logo yet'}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#a1a1aa]">
            People will recognise you by this on your page, event cards and checkout. Wide or square logos both fit — the full logo is shown, never cropped. Up to 5MB.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => ref.current?.click()}>
              <Upload size={14} aria-hidden /> {busy ? 'Uploading…' : value ? 'Change logo' : 'Upload logo'}
            </button>
            {value && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => onChange('')}>
                Remove
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export function Logo() {
  const { state } = useStore()
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label={`${state.settings.platformName} home`}>
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0fbf5f] text-[#04150a]">
        <Ticket size={20} aria-hidden />
      </span>
      <span className="leading-none">
        <span className="block text-[19px] font-extrabold tracking-tight text-white">{state.settings.platformName}</span>
        <span className="mt-0.5 block text-[11px] font-medium text-[#a1a1aa]">thetakeover.fun</span>
      </span>
    </Link>
  )
}

const NAV = [
  { to: '/', label: 'Events', end: true },
  { to: '/how-it-works', label: 'How it works', end: false },
  { to: '/order-lookup', label: 'Find my ticket', end: false },
  { to: '/contact', label: 'Contact', end: false },
]

export function Header() {
  const { currentUser, logout, toast } = useStore()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const dash = currentUser?.role === 'super_admin' ? '/super-admin' : currentUser?.role === 'admin' ? '/dashboard' : '/my-tickets'
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#050505]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}
              className={({ isActive }) => `rounded-full px-4 py-2.5 text-sm font-semibold transition ${isActive ? 'text-[#0fbf5f]' : 'text-[#a1a1aa] hover:text-white'}`}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {currentUser ? (
            <>
              <button className="btn btn-primary btn-sm btn-pill hidden sm:inline-flex" onClick={() => navigate(dash)}>
                {currentUser.role === 'super_admin' ? <ShieldCheck size={16} aria-hidden /> : currentUser.role === 'admin' ? <LayoutDashboard size={16} aria-hidden /> : <Ticket size={16} aria-hidden />}
                {currentUser.role === 'customer' ? 'My Tickets' : 'Dashboard'}
              </button>
              <button className="icon-btn !h-11 !w-auto !rounded-2xl px-1" aria-label={`Account: ${currentUser.displayName}. Open ${currentUser.role === 'customer' ? 'My Tickets' : 'dashboard'}`} title={currentUser.displayName}
                onClick={() => navigate(dash)}>
                <Avatar name={currentUser.displayName} logoUrl={currentUser.logoUrl} size={38} width={56} rounded="xl" />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm btn-pill hidden sm:inline-flex">Login</Link>
              <Link to="/signup" className="btn btn-primary btn-sm btn-pill">Sign up</Link>
            </>
          )}
          <button className="icon-btn lg:hidden" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
            <Menu size={19} aria-hidden />
          </button>
        </div>
      </div>
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-black/70" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="drawer-panel absolute right-0 top-0 flex h-full w-[min(320px,85vw)] flex-col border-l border-white/10 bg-[#0a0a0a] p-5">
            <div className="flex items-center justify-between">
              <Logo />
              <button className="icon-btn" aria-label="Close menu" onClick={() => setOpen(false)}><X size={18} aria-hidden /></button>
            </div>
            <nav className="mt-8 flex flex-col gap-1" aria-label="Menu">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)}
                  className={({ isActive }) => `rounded-xl px-4 py-3.5 text-base font-bold transition ${isActive ? 'bg-[#141414] text-[#0fbf5f]' : 'text-white hover:bg-[#141414]'}`}>
                  {n.label}
                </NavLink>
              ))}
              {currentUser ? (
                <>
                  <Link to={dash} onClick={() => setOpen(false)} className="rounded-xl px-4 py-3.5 text-base font-bold text-white hover:bg-[#141414]">{currentUser.role === 'customer' ? 'My Tickets' : 'Dashboard'}</Link>
                  <button className="rounded-xl px-4 py-3.5 text-left text-base font-bold text-white hover:bg-[#141414]"
                    onClick={async () => { setOpen(false); await logout(); toast('Logged out. See you soon.', 'info'); navigate('/') }}>
                    <span className="flex items-center gap-2"><LogOut size={17} aria-hidden /> Log out</span>
                  </button>
                </>
              ) : (
                <>
                  <Link to="/signup" onClick={() => setOpen(false)} className="btn btn-primary mt-4 w-full">Sign up</Link>
                  <Link to="/login" onClick={() => setOpen(false)} className="btn btn-ghost mt-2 w-full">Login</Link>
                </>
              )}
            </nav>
            <p className="mt-auto text-xs leading-relaxed text-[#a1a1aa]">Events from independent organisers. Unique QR tickets, verified at the door.</p>
          </div>
        </div>
      )}
    </header>
  )
}

export function Footer() {
  const { state, demo, toast } = useStore()
  const [email, setEmail] = useState('')
  const words = ['Concerts', 'Campus nights', 'Comedy', 'Rooftop sessions', 'Raves', 'Homecoming', 'Festivals', 'After-parties']
  return (
    <footer className="mt-20 border-t border-white/10 bg-[#050505] text-white">
      <div className="overflow-hidden border-b border-white/10 py-4" aria-hidden>
        <div className="ticker-track flex w-max">
          {Array.from({ length: 2 }).map((_, k) => (
            <span key={k} className="flex items-center">
              {words.map((w) => (
                <span key={w} className="flex items-center text-sm font-extrabold uppercase tracking-[.18em]">
                  <span className="px-5">{w}</span><Plus size={15} className="text-[#0fbf5f]" />
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#a1a1aa]">
            One platform, many independent organisers. Every event, payment and ticket is tied to its organiser.
          </p>
          {demo && <span className="chip mt-3">Demo mode — sample data, stored in your browser</span>}
        </div>
        <nav aria-label="Platform">
          <h3 className="label">Platform</h3>
          <ul className="space-y-2.5 text-sm font-semibold">
            <li><Link className="text-[#d4d4d8] transition hover:text-[#0fbf5f]" to="/">Browse events</Link></li>
            <li><Link className="text-[#d4d4d8] transition hover:text-[#0fbf5f]" to="/how-it-works">How it works</Link></li>
            <li><Link className="text-[#d4d4d8] transition hover:text-[#0fbf5f]" to="/order-lookup">Find my ticket</Link></li>
            <li><Link className="text-[#d4d4d8] transition hover:text-[#0fbf5f]" to="/signup">Sign up</Link></li>
            <li><Link className="text-[#d4d4d8] transition hover:text-[#0fbf5f]" to="/login">Login</Link></li>
          </ul>
        </nav>
        <nav aria-label="Legal">
          <h3 className="label">Legal</h3>
          <ul className="space-y-2.5 text-sm font-semibold">
            <li><Link className="text-[#d4d4d8] transition hover:text-[#0fbf5f]" to="/terms">Terms</Link></li>
            <li><Link className="text-[#d4d4d8] transition hover:text-[#0fbf5f]" to="/privacy">Privacy</Link></li>
            <li><Link className="text-[#d4d4d8] transition hover:text-[#0fbf5f]" to="/contact">Contact</Link></li>
          </ul>
          <p className="mt-6 text-xs text-[#8b8b93]">© {new Date().getFullYear()} {state.settings.platformName} · thetakeover.fun</p>
        </nav>
        <div>
          <h3 className="label">Never miss a night</h3>
          <p className="text-sm leading-relaxed text-[#a1a1aa]">Get new events from organisers on the platform.</p>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (email.trim()) { toast('You are on the list.'); setEmail('') } }}>
            <label className="sr-only" htmlFor="newsletter-email">Email address</label>
            <input id="newsletter-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com" className="input min-w-0 flex-1" />
            <button className="btn btn-primary shrink-0 px-4" type="submit">Subscribe</button>
          </form>
        </div>
      </div>
    </footer>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  const { state } = useStore()
  return (
    <div className="flex min-h-screen flex-col bg-[#050505]">
      <a href="#main" className="skip-link">Skip to content</a>
      <Header />
      {state.settings.maintenance && (
        <div className="bg-[#0fbf5f] px-4 py-2.5 text-center text-sm font-bold text-[#04150a]" role="status">
          Scheduled maintenance is on — ticket sales may be paused briefly.
        </div>
      )}
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6">{children}</main>
      <Footer />
    </div>
  )
}

export function EventCover({ ev, className = 'aspect-[4/3]' }: { ev: EventItem; className?: string }) {
  if (ev.flyerUrl) {
    return (
      <div className={`${className} relative w-full overflow-hidden bg-[#141414]`}>
        <img src={ev.flyerUrl} alt={`${ev.title} flyer`} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" loading="lazy" />
      </div>
    )
  }
  return (
    <div className={`${className} relative flex w-full flex-col justify-between overflow-hidden p-5 text-white`}
      style={{ background: ev.gradient || 'linear-gradient(135deg,#06281a,#0fbf5f)' }} aria-hidden>
      <div className="flex items-start justify-between">
        <span className="rounded-full bg-black/45 px-3 py-1 text-[11px] font-bold uppercase tracking-[.14em] text-white">
          {ev.startsAt && !isNaN(+new Date(ev.startsAt)) ? new Date(ev.startsAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : 'Soon'}
        </span>
        <Ticket size={22} className="text-white" />
      </div>
      <span className="text-3xl font-extrabold leading-[1.02] tracking-tight text-white">{ev.title}</span>
    </div>
  )
}

export function EventCard({ ev, wide = false }: { ev: EventItem; wide?: boolean }) {
  const { state } = useStore()
  const admin = state.admins.find((a) => a.id === ev.adminId)
  const cats = state.categories.filter((c) => c.eventId === ev.id)
  const from = cats.length ? Math.min(...cats.map((c) => c.price)) : null
  return (
    <article className={`group ${wide ? 'w-[86vw] max-w-[560px] shrink-0 sm:w-[520px]' : ''}`}>
      <Link to={`/event/${ev.slug}`} className="card card-hover block overflow-hidden" aria-label={ev.title}>
        <EventCover ev={ev} className={wide ? 'aspect-[16/9]' : 'aspect-[4/3]'} />
        <div className="p-5">
          <h3 className="text-lg font-bold leading-snug tracking-tight text-white transition group-hover:text-[#0fbf5f]">{ev.title}</h3>
          <p className="mt-2.5 flex items-center gap-2 text-sm text-[#a1a1aa]">
            <CalendarDays size={15} className="shrink-0 text-[#0fbf5f]" aria-hidden />
            {fmtDate(ev.startsAt)} · {fmtTime(ev.startsAt)}
          </p>
          <p className="mt-1.5 flex items-center gap-2 text-sm text-[#a1a1aa]">
            <MapPin size={15} className="shrink-0 text-[#0fbf5f]" aria-hidden />
            <span className="truncate">{ev.venue}, {ev.city}</span>
          </p>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
            {from !== null
              ? <p className="shrink-0 text-[15px] font-semibold text-white">From {ngn(from)}</p>
              : <p className="shrink-0 text-[15px] font-semibold text-[#a1a1aa]">Tickets soon</p>}
            <p className="flex min-w-0 items-center gap-2.5 text-sm font-semibold text-[#d4d4d8]">
              {admin && <Avatar name={admin.displayName} logoUrl={admin.logoUrl} size={44} width={68} rounded="xl" />}
              <span className="truncate">by {presentedBy(admin) || 'Organiser'}</span>
            </p>
          </div>
        </div>
      </Link>
    </article>
  )
}

export function QrImage({ value, size = 180, label }: { value: string; size?: number; label?: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let alive = true
    import('qrcode')
      .then((m) => m.default.toDataURL(value, { width: size * 2, margin: 1, color: { dark: '#000000', light: '#ffffff' } }))
      .then((url) => { if (alive) setSrc(url) })
      .catch(() => { if (alive) setSrc('') })
    return () => { alive = false }
  }, [value, size])
  if (!src) return <div className="skeleton" style={{ width: size, height: size }} aria-label="Loading QR code" />
  return <img src={src} width={size} height={size} alt={label ?? `QR code for ticket ${value}`} className="rounded-xl bg-white p-1" />
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`modal-panel card max-h-[92vh] w-full overflow-y-auto rounded-b-none bg-[#141414] p-6 sm:rounded-b-2xl ${wide ? 'max-w-2xl' : 'max-w-lg'}`}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-white">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={18} aria-hidden /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <span className="label">{label}</span>
      {children}
      {hint && <p className="mt-1 text-xs text-[#8b8b93]">{hint}</p>}
    </div>
  )
}

export function Stat({ label, value, sub, icon }: { label: string; value: string; sub?: string; icon?: ReactNode }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="label !mb-0">{label}</span>
        {icon && <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[rgba(15,191,95,.14)] text-[#0fbf5f]">{icon}</span>}
      </div>
      <p className="mt-3 text-4xl font-extrabold tracking-tight text-white">{value}</p>
      {sub && <p className="mt-1 text-sm text-[#a1a1aa]">{sub}</p>}
    </div>
  )
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[rgba(15,191,95,.14)] text-[#0fbf5f]">
        <Search size={24} aria-hidden />
      </span>
      <h3 className="mt-5 text-2xl font-extrabold tracking-tight text-white">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#a1a1aa]">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Skeletons({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card overflow-hidden p-0">
          <div className="skeleton !rounded-none aspect-[4/3]" />
          <div className="space-y-3 p-5">
            <div className="skeleton h-5 w-4/5" />
            <div className="skeleton h-4 w-2/3" />
            <div className="skeleton h-4 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function StatusPill({ status }: { status: string }) {
  const safe = status ?? 'pending'
  return <span className={`status status-${safe}`}>{safe.replace('_', ' ')}</span>
}

export function DashboardShell({
  title, subtitle, nav, children,
}: {
  title: string; subtitle: string
  nav: { to: string; label: string; icon: ReactNode; badge?: number }[]
  children: ReactNode
}) {
  return (
    <div className="py-8">
      <div className="rise">
        <p className="eyebrow">{subtitle}</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">{title}</h1>
      </div>
      <nav className="pill-bar mt-6" aria-label="Dashboard">
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to.endsWith('/dashboard') || n.to.endsWith('/super-admin')}
            className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}>
            {n.icon}{n.label}
            {!!n.badge && <span className="pill-badge">{n.badge}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="mt-6">{children}</div>
    </div>
  )
}
