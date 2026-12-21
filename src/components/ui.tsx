import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  CalendarDays, LayoutDashboard, LogOut, MapPin, Search, ShieldCheck, Ticket, X,
} from 'lucide-react'
import { useStore } from '../store'
import type { EventItem } from '../types'
import { fmtDate, fmtTime, initials, ngn } from '../utils'

export function Logo({ inverse = false }: { inverse?: boolean }) {
  const { state } = useStore()
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label={`${state.settings.platformName} home`}>
      <span className={`flex h-11 w-11 items-center justify-center ${inverse ? 'bg-white text-black' : 'bg-black text-white'}`}>
        <Ticket size={21} aria-hidden />
      </span>
      <span className="leading-none">
        <span className="display block text-[21px]">{state.settings.platformName}</span>
        <span className={`mono mt-0.5 block text-[10px] font-bold uppercase tracking-[.18em] ${inverse ? 'text-[#a3a3a3]' : 'text-[#5c5c5c]'}`}>thetakeover.fun</span>
      </span>
    </Link>
  )
}

export function Header() {
  const { currentUser, logout, toast } = useStore()
  const navigate = useNavigate()
  return (
    <header className="sticky top-0 z-40 border-b-2 border-black bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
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
    <footer className="mt-24 bg-black text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-3 sm:px-6">
        <div>
          <Logo inverse />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#c9c9c9]">
            One platform, many independent organisers. Every event, payment and ticket is tied to its organiser.
          </p>
          {demo && <span className="chip mt-3">Demo mode — sample data, stored in your browser</span>}
        </div>
        <nav aria-label="Platform">
          <h3 className="label">Platform</h3>
          <ul className="space-y-2 text-sm font-semibold">
            <li><Link className="hover:underline hover:underline-offset-4" to="/">Browse events</Link></li>
            <li><Link className="hover:underline hover:underline-offset-4" to="/how-it-works">How it works</Link></li>
            <li><Link className="hover:underline hover:underline-offset-4" to="/order-lookup">Find my ticket</Link></li>
            <li><Link className="hover:underline hover:underline-offset-4" to="/login">Organiser login</Link></li>
          </ul>
        </nav>
        <nav aria-label="Legal">
          <h3 className="label">Legal</h3>
          <ul className="space-y-2 text-sm font-semibold">
            <li><Link className="hover:underline hover:underline-offset-4" to="/terms">Terms</Link></li>
            <li><Link className="hover:underline hover:underline-offset-4" to="/privacy">Privacy</Link></li>
            <li><Link className="hover:underline hover:underline-offset-4" to="/contact">Contact</Link></li>
          </ul>
          <p className="mono mt-6 text-xs text-[#8a8a8a]">© {new Date().getFullYear()} {state.settings.platformName} · thetakeover.fun</p>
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
        <div className="bg-black px-4 py-2.5 text-center text-sm font-semibold text-white" role="status">
          Scheduled maintenance is on — ticket sales may be paused briefly.
        </div>
      )}
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6">{children}</main>
      <Footer />
    </div>
  )
}

export function EventCover({ ev, className = 'h-52' }: { ev: EventItem; className?: string }) {
  if (ev.flyerUrl) {
    return (
      <div className={`${className} relative w-full overflow-hidden bg-black`}>
        <img src={ev.flyerUrl} alt={`${ev.title} flyer`} className="h-full w-full object-cover grayscale transition duration-500 group-hover:scale-[1.03] group-hover:grayscale-0" loading="lazy" />
      </div>
    )
  }
  const variant = [...ev.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 4
  const light = variant === 1 || variant === 2
  return (
    <div className={`${className} poster-pattern${variant ? `-${variant}` : ''} relative flex w-full flex-col justify-between overflow-hidden p-5`} aria-hidden>
      <div className="flex items-start justify-between">
        <span className={`mono text-[11px] font-bold uppercase tracking-[.18em] ${light ? 'text-black' : 'text-white'}`}>
          {new Date(ev.startsAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
        </span>
        <Ticket size={22} className={light ? 'text-black' : 'text-white'} />
      </div>
      <span className={`display text-3xl leading-[.92] ${light ? 'text-black' : 'text-white'}`}>{ev.title}</span>
    </div>
  )
}

export function EventCard({ ev }: { ev: EventItem }) {
  const { state } = useStore()
  const admin = state.admins.find((a) => a.id === ev.adminId)
  const cats = state.categories.filter((c) => c.eventId === ev.id)
  const from = cats.length ? Math.min(...cats.map((c) => c.price)) : null
  const d = new Date(ev.startsAt)
  return (
    <article className="group">
      <Link to={`/event/${ev.slug}`} className="block" aria-label={ev.title}>
        <div className="overflow-hidden rounded-lg">
          <EventCover ev={ev} />
        </div>
        <div className="flex gap-4 pt-4">
          <div className="shrink-0 text-center">
            <span className="display block text-3xl leading-none">{d.getDate()}</span>
            <span className="mono block text-[11px] font-bold uppercase tracking-widest text-[#5c5c5c]">
              {d.toLocaleDateString('en-GB', { month: 'short' })}
            </span>
          </div>
          <div className="min-w-0 flex-1 border-l border-[#e3e3e3] pl-4">
            <h3 className="text-[17px] font-bold leading-snug tracking-tight group-hover:underline group-hover:underline-offset-4">{ev.title}</h3>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-[#5c5c5c]">
              <MapPin size={14} aria-hidden /> {ev.venue}, {ev.city}
            </p>
            <p className="mt-0.5 text-sm text-[#5c5c5c]">{fmtTime(ev.startsAt)} · {admin?.displayName ?? 'Organiser'}</p>
            {from !== null && <p className="mono mt-2 text-sm font-bold">FROM {ngn(from)}</p>}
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
  return <img src={src} width={size} height={size} alt={label ?? `QR code for ticket ${value}`} className="border border-black" />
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
      {hint && <p className="mt-1 text-xs text-[#5c5c5c]">{hint}</p>}
    </div>
  )
}

export function Stat({ label, value, sub, icon }: { label: string; value: string; sub?: string; icon?: ReactNode }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="label !mb-0">{label}</span>
        {icon && <span className="flex h-9 w-9 items-center justify-center border border-black bg-black text-white">{icon}</span>}
      </div>
      <p className="display mt-3 text-4xl">{value}</p>
      {sub && <p className="mt-1 text-sm text-[#5c5c5c]">{sub}</p>}
    </div>
  )
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center border-2 border-black bg-white text-black">
        <Search size={24} aria-hidden />
      </span>
      <h3 className="display mt-5 text-2xl">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#5c5c5c]">{body}</p>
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
        <p className="eyebrow">{subtitle}</p>
        <h1 className="display mt-2 text-5xl sm:text-6xl">{title}</h1>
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
