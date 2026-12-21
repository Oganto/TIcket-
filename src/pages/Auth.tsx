import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail, ShieldCheck, Ticket, User } from 'lucide-react'
import { useStore } from '../store'
import { Field } from '../components/ui'

export const homeForRole = (role?: string | null) =>
  role === 'super_admin' ? '/super-admin' : role === 'admin' ? '/dashboard' : '/my-tickets'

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
    return <Navigate to={homeForRole(currentUser.role)} replace />
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error: err, role } = await login(username, password)
    setBusy(false)
    if (err) { setError(err); return }
    toast('Welcome back.')
    const from = (location.state as { from?: string } | null)?.from
    navigate(from ?? homeForRole(role))
  }

  const fillDemo = (u: string, p: string) => { setUsername(u); setPassword(p); setError('') }

  return (
    <div className="mx-auto max-w-md py-14">
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0fbf5f] text-[#04150a]">
          <Ticket size={26} aria-hidden />
        </span>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-white">Login</h1>
        <p className="mt-2 text-[#a1a1aa]">Customers sign in with email. Organisers use their username.</p>
      </div>
      <form onSubmit={submit} className="card mt-8 space-y-4 p-6">
        <Field label="Email or organiser username">
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8b8b93]" size={18} aria-hidden />
            <input className="input !pl-11" value={username} onChange={(e) => setUsername(e.target.value)}
              autoComplete="username" required placeholder="you@example.com" />
          </div>
        </Field>
        <Field label="Password">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8b8b93]" size={18} aria-hidden />
            <input className="input !pl-11 !pr-12" type={show ? 'text' : 'password'} value={password}
              onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required placeholder="Your password" />
            <button type="button" className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#a1a1aa] hover:bg-[#1a1a1a]"
              onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
            </button>
          </div>
        </Field>
        {error && <p className="rounded-2xl bg-[#1a1a1a] px-4 py-3 text-sm font-semibold text-white" role="alert">{error}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Logging in…' : 'Login'}</button>
        <p className="text-center text-sm text-[#a1a1aa]">
          New here? <Link className="font-bold text-[#0fbf5f] hover:underline" to="/signup">Sign up</Link>
        </p>
        <p className="flex items-center justify-center gap-1.5 text-xs text-[#a1a1aa]">
          <ShieldCheck size={14} aria-hidden /> Your events, orders and tickets stay private to your account.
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
            <button className="btn btn-ghost btn-sm" onClick={() => fillDemo('adaeze@example.com', 'customer123')}>Customer · Adaeze</button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#a1a1aa]">
            Demo passwords: Super Admin <code className="font-mono font-bold">takeover123</code>, bloggers <code className="font-mono font-bold">blogger123</code>, customer <code className="font-mono font-bold">customer123</code>.
            Demo data lives only in this browser.
          </p>
        </div>
      )}
    </div>
  )
}

export function SignupPage() {
  const { registerCustomer, currentUser, toast } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (currentUser) return <Navigate to={homeForRole(currentUser.role)} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (password !== confirmPassword) { setError('Passwords do not match.'); return }
    setBusy(true)
    const { error: err, ready } = await registerCustomer({ name, email, password })
    setBusy(false)
    if (err) { setError(err); return }
    if (ready) {
      toast('Account created. Pick an event and get your tickets.')
      const from = (location.state as { from?: string } | null)?.from
      navigate(from ?? '/')
    } else {
      toast('Account created. Log in to continue.')
      navigate('/login')
    }
  }

  return (
    <div className="mx-auto max-w-md py-14">
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0fbf5f] text-[#04150a]">
          <Ticket size={26} aria-hidden />
        </span>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-white">Sign up</h1>
        <p className="mt-2 text-[#a1a1aa]">
          Create your customer account to buy tickets. Your QR tickets are emailed to you
          and saved under My Tickets once the organiser approves your payment.
        </p>
      </div>
      <form onSubmit={submit} className="card mt-8 space-y-4 p-6">
        <Field label="Full name">
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8b8b93]" size={18} aria-hidden />
            <input className="input !pl-11" value={name} onChange={(e) => setName(e.target.value)}
              autoComplete="name" required placeholder="Your full name" />
          </div>
        </Field>
        <Field label="Email" hint="Your QR tickets will be sent to this email.">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8b8b93]" size={18} aria-hidden />
            <input className="input !pl-11" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              autoComplete="email" required placeholder="you@example.com" />
          </div>
        </Field>
        <Field label="Password">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8b8b93]" size={18} aria-hidden />
            <input className="input !pl-11 !pr-12" type={show ? 'text' : 'password'} value={password}
              onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required minLength={6} placeholder="At least 6 characters" />
            <button type="button" className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#a1a1aa] hover:bg-[#1a1a1a]"
              onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
            </button>
          </div>
        </Field>
        <Field label="Confirm password">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8b8b93]" size={18} aria-hidden />
            <input className="input !pl-11" type={show ? 'text' : 'password'} value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" required placeholder="Repeat your password" />
          </div>
        </Field>
        {error && <p className="rounded-2xl bg-[#1a1a1a] px-4 py-3 text-sm font-semibold text-white" role="alert">{error}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Creating account…' : 'Sign up'}</button>
        <p className="text-center text-sm text-[#a1a1aa]">
          Already have an account? <Link className="font-bold text-[#0fbf5f] hover:underline" to="/login">Login</Link>
        </p>
        <p className="text-center text-xs text-[#8b8b93]">Organiser accounts are created by the Super Admin — public sign-up is for ticket buyers.</p>
      </form>
    </div>
  )
}

export function RequireRole({ role, children }: { role: 'super_admin' | 'admin' | 'customer'; children: ReactNode }) {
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
        <p className="mt-3 text-[#a1a1aa]">Your account has been suspended by the Super Admin. Contact the platform team for help.</p>
        <Link to="/" className="btn btn-primary mt-6">Back to events</Link>
      </div>
    )
  }
  if (currentUser.role !== role) return <Navigate to={homeForRole(currentUser.role)} replace />
  return <>{children}</>
}
