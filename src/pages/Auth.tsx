import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, ShieldCheck, Ticket, User } from 'lucide-react'
import { useStore } from '../store'
import { Field } from '../components/ui'

export function LoginPage() {
  const { login, currentUser, demo, toast } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (currentUser) {
    return <Navigate to={currentUser.role === 'super_admin' ? '/super-admin' : '/dashboard'} replace />
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const err = await login(username, password)
    setBusy(false)
    if (err) { setError(err); return }
    toast('Welcome back.')
    const from = (location.state as { from?: string } | null)?.from
    navigate(from ?? (username.trim().toLowerCase() === 'oganto' ? '/super-admin' : '/dashboard'))
  }

  const fillDemo = (u: string, p: string) => { setUsername(u); setPassword(p); setError('') }

  return (
    <div className="mx-auto max-w-md py-14">
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-[#ff6b4a] to-[#e91e63] text-white shadow-lg shadow-pink-500/25">
          <Ticket size={26} aria-hidden />
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Organiser login</h1>
        <p className="mt-2 text-[#7a5c6b]">Super Admin and event admins sign in with their username. Customers don’t need an account — use <Link className="font-bold text-[#b0124f] hover:underline" to="/order-lookup">order lookup</Link> for tickets.</p>
      </div>
      <form onSubmit={submit} className="card mt-8 space-y-4 p-6">
        <Field label="Username">
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#b08d9c]" size={18} aria-hidden />
            <input className="input !pl-11" value={username} onChange={(e) => setUsername(e.target.value)}
              autoComplete="username" required placeholder="e.g. eksubro" />
          </div>
        </Field>
        <Field label="Password">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#b08d9c]" size={18} aria-hidden />
            <input className="input !pl-11 !pr-12" type={show ? 'text' : 'password'} value={password}
              onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required placeholder="Your password" />
            <button type="button" className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#7a5c6b] hover:bg-[#fff1f2]"
              onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
            </button>
          </div>
        </Field>
        {error && <p className="rounded-2xl bg-[#fef2f2] px-4 py-3 text-sm font-semibold text-[#b42318]" role="alert">{error}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="flex items-center justify-center gap-1.5 text-xs text-[#7a5c6b]">
          <ShieldCheck size={14} aria-hidden /> Admin accounts are created by the Super Admin only.
        </p>
      </form>
      {demo && (
        <div className="card mt-5 p-5">
          <p className="label">Demo accounts — tap to fill</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-ghost btn-sm" onClick={() => fillDemo('oganto', 'takeover123')}>Super Admin · oganto</button>
            <button className="btn btn-ghost btn-sm" onClick={() => fillDemo('eksubro', 'blogger123')}>EKSUbro</button>
            <button className="btn btn-ghost btn-sm" onClick={() => fillDemo('campusvibes', 'blogger123')}>Campus Vibes</button>
            <button className="btn btn-ghost btn-sm" onClick={() => fillDemo('lagosnights', 'blogger123')}>Lagos Nights</button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#7a5c6b]">
            Demo passwords: Super Admin <code className="font-mono font-bold">takeover123</code>, bloggers <code className="font-mono font-bold">blogger123</code>.
            Demo data lives only in this browser.
          </p>
        </div>
      )}
    </div>
  )
}

export function RequireRole({ role, children }: { role: 'super_admin' | 'admin'; children: ReactNode }) {
  const { currentUser, loading } = useStore()
  const location = useLocation()
  if (loading) {
    return <div className="mx-auto max-w-md py-20"><div className="skeleton h-40" aria-label="Loading session" /></div>
  }
  if (!currentUser) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (currentUser.status === 'suspended') {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <h1 className="text-3xl font-extrabold">Account suspended</h1>
        <p className="mt-3 text-[#7a5c6b]">Your organiser account has been suspended by the Super Admin. Your public page stays visible, but dashboard access and sales are paused.</p>
        <Link to="/" className="btn btn-primary mt-6">Back to events</Link>
      </div>
    )
  }
  if (role === 'super_admin' && currentUser.role !== 'super_admin') return <Navigate to="/dashboard" replace />
  if (role === 'admin' && currentUser.role === 'super_admin') return <Navigate to="/super-admin" replace />
  return <>{children}</>
}
