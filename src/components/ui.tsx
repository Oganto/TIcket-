import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  CalendarDays, LayoutDashboard, LogOut, MapPin, Search, ShieldCheck, Ticket, X,
} from 'lucide-react'
import { useStore } from '../store'
import type { EventItem } from '../types'
import { fmtDate, fmtTime, initials, ngn } from '../utils'

export function Logo() {
  const { state } = useStore()
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label={`${state.settings.platformName} home`}>
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff6b4a] to-[#e91e63] text-white shadow-lg shadow-pink-500/25">
        <Ticket size={20} aria-hidden />
      </span>
      <span className="leading-none">
        <span className="block text-[17px] font-extrabold tracking-tight">{state.settings.platformName}</span>
        <span className="block text-[10px] font-bold uppercase tracking-[.22em] text-[#b0124f]">thetakeover.fun</span>
      </span>
    </Link>
  )
}

export function Header() {
  const { currentUser, logout, toast } = useStore()
  const navigate = useNavigate()
  return (
    <header className="sticky top-0 z-40 border-b border-[#f3dde2]/80 bg-[#fff9f2]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Logo />
        <nav className="pill-bar hidden md:flex" aria-label="Main">
          <NavLink to="/" end className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}>Events</NavLink>
          <NavLink to="/how-it-works" className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}>How it works</NavLink>
          <NavLink to="/order-lookup" className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}>Find my ticket</NavLink>
        </nav>
        <div className="flex items-center gap-2">
          {currentUser ? (
            <>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => navigate(currentUser.role === 'super_admin' ? '/super-admin' : '/dashboard')}
              >
                {currentUser.role === 'super_admin' ? <ShieldCheck size={16} aria-hidden /> : <LayoutDashboard size={16} aria-hidden />}
                <span className="hidden sm:inline">Dashboard</span>
              </button>
              <button
                className="icon-btn" aria-label={`Log out ${currentUser.displayName}`} title="Log out"
                onClick={async () => { await logout(); toast('Logged out. See you soon.', 'info'); navigate('/') }}
              >
                <LogOut size={18} aria-hidden />
              </button>
            </>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm">Organiser login</Link>
          )}
        </div>
      </div>
      <nav className="pill-bar mx-4 mb-3 md:hidden" aria-label="Main mobile">
        <NavLink to="/" end className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}>Events</NavLink>
        <NavLink to="/how-it-works" className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}>How it works</NavLink>
        <NavLink to="/order-lookup" className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}>Find my ticket</NavLink>
        <NavLink to="/contact" className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}>Contact</NavLink>
      </nav>
    </header>
  )
}

export function Footer() {
  const { state, demo } = useStore()
  return (
    <footer className="mt-20 border-t border-[#f3dde2] bg-white/70">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#7a5c6b]">
            One platform, many independent organisers. Every event, payment and ticket is tied to its organiser.
          </p>
          {demo && <span className="chip mt-3">Demo mode — sample data, stored in your browser</span>}
        </div>
        <nav aria-label="Platform">
          <h3 className="label">Platform</h3>
          <ul className="space-y-2 text-sm font-semibold">
            <li><Link className="hover:text-[#e91e63]" to="/">Browse events</Link></li>
            <li><Link className="hover:text-[#e91e63]" to="/how-it-works">How it works</Link></li>
            <li><Link className="hover:text-[#e91e63]" to="/order-lookup">Find my ticket</Link></li>
            <li><Link className="hover:text-[#e91e63]" to="/login">Organiser login</Link></li>
          </ul>
        </nav>
        <nav aria-label="Legal">
          <h3 className="label">Legal</h3>
          <ul className="space-y-2 text-sm font-semibold">
            <li><Link className="hover:text-[#e91e63]" to="/terms">Terms</Link></li>
            <li><Link className="hover:text-[#e91e63]" to="/privacy">Privacy</Link></li>
            <li><Link className="hover:text-[#e91e63]" to="/contact">Contact</Link></li>
          </ul>
          <p className="mt-4 text-xs text-[#7a5c6b]">© {new Date().getFullYear()} {state.settings.platformName} · thetakeover.fun</p>
        </nav>
      </div>
    </footer>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  const { state } = useStore()
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="skip-link">Skip to content</a>
      <Header />
      {state.settings.maintenance && (
        <div className="bg-[#fff7e6] px-4 py-2.5 text-center text-sm font-semibold text-[#9a6200]" role="status">
          Scheduled maintenance is on — ticket sales may be paused briefly.
        </div>
      )}
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4">{children}</main>
      <Footer />
    </div>
  )
}

export function EventCover({ ev, className = 'h-44' }: { ev: EventItem; className?: string }) {
  if (ev.flyerUrl) {
    return <img src={ev.flyerUrl} alt={`${ev.title} flyer`} className={`${className} w-full object-cover`} loading="lazy" />
  }
  return (
    <div
      className={`${className} relative flex w-full items-end overflow-hidden p-4`}
      style={{ background: ev.gradient || 'linear-gradient(135deg,#ff6b4a,#e91e63)' }}
      aria-hidden
    >
      <Ticket className="absolute -right-4 -top-4 rotate-12 text-white/20" size={120} />
      <span className="relative text-lg font-extrabold leading-tight text-white drop-shadow">{ev.title}</span>
    </div>
  )
}

export function EventCard({ ev }: { ev: EventItem }) {
  const { state } = useStore()
  const admin = state.admins.find((a) => a.id === ev.adminId)
  const cats = state.categories.filter((c) => c.eventId === ev.id)
  const from = cats.length ? Math.min(...cats.map((c) => c.price)) : null
  return (
    <article className="card card-hover overflow-hidden">
      <Link to={`/event/${ev.slug}`} className="block" aria-label={ev.title}>
        <EventCover ev={ev} />
        <div className="p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#b0124f]">
            <CalendarDays size={14} aria-hidden /> {fmtDate(ev.startsAt)} · {fmtTime(ev.startsAt)}
          </div>
          <h3 className="mt-2 text-lg font-extrabold leading-snug">{ev.title}</h3>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#7a5c6b]">
            <MapPin size={15} aria-hidden /> {ev.venue}, {ev.city}
          </p>
          <div className="mt-4 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold text-[#4a2f3d]">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#fff1f2] text-[11px] font-extrabold text-[#b0124f]">
                {initials(admin?.displayName ?? '?')}
              </span>
              {admin?.displayName ?? 'Organiser'}
            </span>
            {from !== null && <span className="chip">From {ngn(from)}</span>}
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
      .then((m) => m.default.toDataURL(value, { width: size * 2, margin: 1, color: { dark: '#2e1a24', light: '#ffffff' } }))
      .then((url) => { if (alive) setSrc(url) })
      .catch(() => { if (alive) setSrc('') })
    return () => { alive = false }
  }, [value, size])
  if (!src) return <div className="skeleton" style={{ width: size, height: size }} aria-label="Loading QR code" />
  return <img src={src} width={size} height={size} alt={label ?? `QR code for ticket ${value}`} className="rounded-xl" />
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`modal-panel card max-h-[92vh] w-full overflow-y-auto rounded-b-none p-6 sm:rounded-b-[1.4rem] ${wide ? 'max-w-2xl' : 'max-w-lg'}`}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold">{title}</h2>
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
      {hint && <p className="mt-1 text-xs text-[#7a5c6b]">{hint}</p>}
    </div>
  )
}

export function Stat({ label, value, sub, icon }: { label: string; value: string; sub?: string; icon?: ReactNode }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="label !mb-0">{label}</span>
        {icon && <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fff1f2] text-[#b0124f]">{icon}</span>}
      </div>
      <p className="mt-2 text-2xl font-extrabold tracking-tight">{value}</p>
      {sub && <p className="mt-1 text-sm text-[#7a5c6b]">{sub}</p>}
    </div>
  )
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#fff1f2] text-[#b0124f]">
        <Search size={24} aria-hidden />
      </span>
      <h3 className="mt-4 text-lg font-extrabold">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#7a5c6b]">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Skeletons({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card overflow-hidden p-0">
          <div className="skeleton !rounded-none h-44" />
          <div className="space-y-3 p-5">
            <div className="skeleton h-4 w-1/2" />
            <div className="skeleton h-6 w-4/5" />
            <div className="skeleton h-4 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function StatusPill({ status }: { status: string }) {
  return <span className={`status status-${status}`}>{status.replace('_', ' ')}</span>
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
        <p className="eyebrow text-[#b0124f]">{subtitle}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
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
