import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { supabase, supabaseEnabled, internalEmail } from './supabase'
import { seedState } from './seed'
import type {
  AdminStatus, AdminUser, CheckInResult, EventItem, Order, PlatformSettings, Role,
  PlatformState, Ticket, TicketCategory,
} from './types'
import { RESERVED_SLUGS, fileToDataUrl, orderReference, slugify, ticketCode, uid } from './utils'

const LS_KEY = 'thetakeover-platform-v2'

export interface EmailSearchResult {
  user: AdminUser | null
  searchedEmail: string
  matchedEmail: string | null
  isTypoMatch: boolean
  suggestionEmail: string | null
}

// Common email-domain typos -> the domain people usually mean. Used only when
// an exact promote-search finds nothing: we then also try the corrected
// spelling (typed gamil.com, account is gmail.com) and the typo spellings
// (typed gmail.com, account was registered as gamil.com), and surface any
// match with a warning instead of a bare "no account".
const DOMAIN_TYPOS: Record<string, string[]> = {
  'gmail.com': ['gamil.com', 'gmial.com', 'gmal.com', 'gmai.com', 'gnail.com', 'gmaill.com', 'gmail.co', 'gmail.con', 'gmail.cm', 'gmail.comm'],
  'yahoo.com': ['yaho.com', 'yahooo.com', 'yhaoo.com', 'yahoo.co', 'yahoo.con'],
  'hotmail.com': ['hotmial.com', 'hotmal.com', 'hotmaill.com', 'hotmail.co', 'hotmail.con'],
  'outlook.com': ['outlok.com', 'outllook.com', 'outlook.co', 'outlook.con'],
  'icloud.com': ['icoud.com', 'icloud.co', 'icloud.con'],
}

function emailTypoCandidates(email: string): { candidates: string[]; suggestion: string | null } {
  const at = email.lastIndexOf('@')
  if (at < 1) return { candidates: [], suggestion: null }
  const local = email.slice(0, at)
  const domain = email.slice(at + 1)
  const candidates: string[] = []
  let suggestion: string | null = null
  const add = (d: string) => {
    const candidate = `${local}@${d}`
    if (d !== domain && !candidates.includes(candidate)) candidates.push(candidate)
  }
  for (const [canonical, typos] of Object.entries(DOMAIN_TYPOS)) {
    if (typos.includes(domain)) {
      // Typed a typo domain: the account is probably under the correct one.
      suggestion = `${local}@${canonical}`
      add(canonical)
    }
    if (domain === canonical) {
      // Typed the correct domain: the account may have registered with a typo.
      typos.forEach(add)
    }
  }
  // Generic TLD slips for any other domain, e.g. example.con -> example.com.
  const tldFix = domain.replace(/\.(con|cm|cmo|comm|om)$/, '.com').replace(/\.(ney|nt)$/, '.net')
  if (tldFix !== domain) {
    suggestion = suggestion ?? `${local}@${tldFix}`
    add(tldFix)
  }
  return { candidates, suggestion }
}

export interface AdminInput {
  displayName: string; username: string; email: string; slug: string; bio: string
  logoUrl: string; brandName: string
  bankName: string; bankAccountNumber: string; bankAccountName: string; password?: string
}
export type EventInput = Omit<EventItem, 'id' | 'adminId' | 'createdAt'>
export type CategoryInput = Omit<TicketCategory, 'id' | 'adminId'>
export interface OrderInput {
  eventId: string; categoryId: string; customerName: string; customerEmail: string
  customerPhone: string; quantity: number; proofUrl: string
}

interface StoreApi {
  state: PlatformState
  loading: boolean
  demo: boolean
  currentUser: AdminUser | null
  toast: (msg: string, kind?: 'success' | 'error' | 'info') => void
  confirm: (title: string, body: string, confirmLabel?: string) => Promise<boolean>
  login: (identifier: string, password: string) => Promise<{ error: string | null; role: Role | null }>
  registerCustomer: (input: { name: string; email: string; password: string }) => Promise<{ error: string | null; ready: boolean }>
  logout: () => Promise<void>
  saveAdmin: (input: AdminInput, id?: string) => Promise<string | null>
  searchUserByEmail: (email: string) => Promise<EmailSearchResult>
  promoteToAdmin: (email: string) => Promise<{ error: string | null; user: AdminUser | null }>
  demoteAdmin: (id: string) => Promise<string | null>
  ensureOrganiserRow: () => Promise<void>
  deleteAdmin: (id: string) => Promise<void>
  setAdminStatus: (id: string, status: AdminStatus) => Promise<void>
  updateProfile: (id: string, patch: Partial<AdminUser>) => Promise<string | null>
  saveEvent: (adminId: string, input: EventInput, id?: string) => Promise<string | null>
  deleteEvent: (id: string) => Promise<void>
  saveCategory: (adminId: string, input: CategoryInput, id?: string) => Promise<string | null>
  deleteCategory: (id: string) => Promise<void>
  createOrder: (input: OrderInput) => Promise<Order>
  approveOrder: (id: string) => Promise<{ emailed: boolean; emailNote: string }>
  resendTicketEmail: (orderId: string) => Promise<{ emailed: boolean; emailNote: string }>
  rejectOrder: (id: string, reason: string) => Promise<void>
  lookupOrder: (reference: string, email: string) => Promise<{ order: Order; tickets: Ticket[] } | null>
  checkIn: (code: string, opts: { adminId: string; eventId?: string }) => Promise<CheckInResult>
  saveSettings: (patch: Partial<PlatformSettings>) => Promise<void>
  uploadImage: (file: File, bucket: 'flyers' | 'payment-proofs' | 'avatars') => Promise<string>
  updateAvatar: (logoUrl: string) => Promise<string | null>
  resetDemo: () => void
  refresh: () => Promise<void>
}

const Ctx = createContext<StoreApi | null>(null)
export const useStore = () => {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore outside provider')
  return v
}

function loadDemo(): PlatformState {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as PlatformState
      if (parsed && Array.isArray(parsed.admins) && Array.isArray(parsed.events)) return parsed
    }
  } catch { /* fall through to seed */ }
  return seedState()
}

const emptyState = (): PlatformState => ({
  admins: [], events: [], categories: [], orders: [], tickets: [],
  settings: seedState().settings, sessionUserId: null,
})

/* ---------- Friendly errors (never show raw schema/PostgREST text) ---------- */
export function friendlyError(raw: string | null | undefined, fallback = 'Something went wrong. Please try again.'): string {
  const msg = (raw ?? '').trim()
  if (!msg) return fallback
  if (/schema cache|could not find the .* column|column .* does not exist|relation .* does not exist|42703|42P01|PGRST204|PGRST205/i.test(msg)) {
    console.error('Database schema mismatch:', msg)
    return 'The database needs its one-time update before this can save. '
      + 'Run supabase/align-live-schema.sql in the Supabase SQL Editor, then try again — nothing you typed is lost.'
  }
  if (/row-level security|violates row-level|permission denied|42501/i.test(msg)) {
    console.error('RLS/permission error:', msg)
    return 'You do not have permission to do that with this account. '
      + 'If this is your own event/order, log out and back in; the Super Admin can also check your role.'
  }
  if (/duplicate key|unique constraint|23505/i.test(msg)) {
    return 'That name/link is already taken. Change it slightly and try again.'
  }
  if (/foreign key|23503/i.test(msg)) {
    console.error('FK error:', msg)
    return 'This is linked to another record that no longer exists. Refresh the page and try again.'
  }
  if (/check constraint|23514/i.test(msg)) {
    console.error('Check constraint error:', msg)
    return 'One of the values is not allowed. Check the fields and try again.'
  }
  if (/failed to fetch|network|load failed/i.test(msg)) {
    return 'Network problem — check your connection and try again.'
  }
  if (/jwt|session|not authenticated|invalid claim/i.test(msg)) {
    return 'Your session has expired. Log in again and retry.'
  }
  // Short, human messages from our own validation pass through unchanged.
  if (msg.length <= 160 && !/postgres|supabase|pgrst|sql/i.test(msg)) return msg
  console.error('Unhandled error:', msg)
  return fallback
}
const errText = (e: unknown, fallback?: string) =>
  friendlyError(e instanceof Error ? e.message : typeof e === 'string' ? e : null, fallback)

/* ---------- Supabase row mappers ---------- */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any
const str = (v: Row, fallback = ''): string => (typeof v === 'string' && v.trim() ? v : fallback)
const mapAdmin = (p: Row, a: Row | undefined): AdminUser => {
  // Live profiles rows may lack username/status/display_name (older trigger
  // schema: full_name + is_active, display_name null). Never let undefined
  // reach the UI — that crashed the header initials after the DB clear.
  const email = str(a?.email) || str(p?.email)
  const username = str(p?.username) || (email ? email.split('@')[0] : 'user')
  const role = (['super_admin', 'admin', 'customer'].includes(p?.role) ? p.role : 'customer') as Role
  return {
    id: p.id, username, email,
    displayName: str(a?.display_name) || str(p?.display_name) || str(p?.full_name) || username,
    slug: str(a?.slug) || (role === 'customer' ? '' : username), role,
    status: p?.status === 'suspended' || p?.is_active === false ? 'suspended' : 'active',
    bio: str(a?.bio),
    logoUrl: str(a?.logo_url) || str(a?.avatar_url) || str(p?.avatar_url) || str(p?.logo_url),
    brandName: str(a?.brand_name) || str(p?.brand_name),
    bankName: str(a?.bank_name), bankAccountNumber: str(a?.bank_account_number),
    bankAccountName: str(a?.bank_account_name), createdAt: str(p?.created_at),
  }
}
const mapEvent = (r: Row): EventItem => ({
  id: r.id, adminId: r.admin_id, title: str(r.title, 'Untitled event'), slug: str(r.slug),
  description: str(r.description), startsAt: str(r.starts_at), venue: str(r.venue), city: str(r.city),
  flyerUrl: str(r.flyer_url), gradient: str(r.gradient),
  status: r.status === 'published' ? 'published' : 'draft', createdAt: str(r.created_at),
})
const mapCategory = (r: Row): TicketCategory => ({
  id: r.id, adminId: r.admin_id, eventId: r.event_id, name: str(r.name, 'Ticket'),
  description: str(r.description), price: Number(r.price) || 0, quantity: Number(r.quantity) || 0,
  saleStart: str(r.sale_start), saleEnd: str(r.sale_end), maxPerOrder: Number(r.max_per_order) || 5,
})
const mapOrder = (r: Row): Order => ({
  id: r.id, reference: str(r.reference), adminId: r.admin_id, eventId: r.event_id, categoryId: r.category_id,
  customerId: r.customer_id ?? null, customerName: str(r.customer_name), customerEmail: str(r.customer_email),
  customerPhone: str(r.customer_phone), quantity: Number(r.quantity) || 0,
  unitPrice: Number(r.unit_price) || 0, total: Number(r.total) || 0,
  status: ['pending', 'approved', 'rejected'].includes(r.status) ? r.status : 'pending',
  proofUrl: str(r.proof_url), rejectReason: str(r.reject_reason), createdAt: str(r.created_at),
})
const mapTicket = (r: Row): Ticket => ({
  id: r.id, code: str(r.code), orderId: r.order_id, adminId: r.admin_id, eventId: r.event_id,
  categoryId: r.category_id, status: ['valid', 'used', 'void'].includes(r.status) ? r.status : 'valid',
  checkedInAt: str(r.checked_in_at), createdAt: str(r.created_at),
})

interface Toast { id: number; msg: string; kind: 'success' | 'error' | 'info' }

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PlatformState>(() => (supabaseEnabled ? emptyState() : loadDemo()))
  const [loading, setLoading] = useState(supabaseEnabled)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [confirmState, setConfirmState] = useState<{ title: string; body: string; label: string } | null>(null)
  const confirmResolver = useRef<((v: boolean) => void) | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state

  const toast = useCallback((msg: string, kind: Toast['kind'] = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, msg, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }, [])

  const confirm = useCallback((title: string, body: string, label = 'Confirm') =>
    new Promise<boolean>((resolve) => {
      confirmResolver.current = resolve
      setConfirmState({ title, body, label })
    }), [])

  const commit = useCallback((next: PlatformState) => {
    setState(next)
    if (!supabaseEnabled) {
      try { localStorage.setItem(LS_KEY, JSON.stringify(next)) } catch { /* storage full: keep in-memory */ }
    }
  }, [])
  const patch = useCallback((fn: (s: PlatformState) => PlatformState) => commit(fn(stateRef.current)), [commit])

  const refresh = useCallback(async () => {
    if (!supabase) return
    const [profiles, admins, events, categories, orders, tickets, settings] = await Promise.all([
      supabase.from('profiles').select('*'),
      supabase.from('admins').select('*'),
      supabase.from('events').select('*').order('starts_at'),
      supabase.from('ticket_categories').select('*'),
      supabase.from('orders').select('*').order('created_at', { ascending: false }),
      supabase.from('tickets').select('*').order('created_at', { ascending: false }),
      supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle(),
    ])
    const adminRows = (admins.data ?? []) as Row[]
    setState((s) => ({
      ...s,
      admins: ((profiles.data ?? []) as Row[]).map((p) => mapAdmin(p, adminRows.find((a) => a.id === p.id))),
      events: ((events.data ?? []) as Row[]).map(mapEvent),
      categories: ((categories.data ?? []) as Row[]).map(mapCategory),
      orders: ((orders.data ?? []) as Row[]).map(mapOrder),
      tickets: ((tickets.data ?? []) as Row[]).map(mapTicket),
      settings: settings.data
        ? {
            platformName: str(settings.data.platform_name, 'The Takeover'), maintenance: settings.data.maintenance === true,
            commissionPercent: Number(settings.data.commission_percent ?? 0),
            adminRegistrationNote: settings.data.admin_registration_note ?? '',
          }
        : s.settings,
    }))
  }, [])

  useEffect(() => {
    if (!supabase) return
    let alive = true
    ;(async () => {
      const { data } = await supabase.auth.getSession()
      if (!alive) return
      setState((s) => ({ ...s, sessionUserId: data.session?.user.id ?? null }))
      await refresh()
      if (alive) setLoading(false)
    })()
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setState((s) => ({ ...s, sessionUserId: session?.user.id ?? null }))
      void refresh()
    })
    return () => { alive = false; sub.subscription.unsubscribe() }
  }, [refresh])

  const currentUser = state.admins.find((a) => a.id === state.sessionUserId) ?? null

  const login: StoreApi['login'] = async (identifier, password) => {
    const id = identifier.trim().toLowerCase()
    if (!id || !password) return { error: 'Enter your email (or organiser username) and password.', role: null }
    if (supabase) {
      // Customers sign in with their real email. Organisers/Super Admin keep
      // username login via the hidden internal email.
      const email = id.includes('@') ? id : internalEmail(id)
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) return { error: 'Invalid email/username or password.', role: null }
      let { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle()
      if (!profile && data.user.email && !data.user.email.endsWith('@thetakeover.local')) {
        // Self-heal: a customer who signed up before customer-accounts.sql was
        // run has an auth account but no profile. Create it now (RLS forces
        // role='customer'); if the SQL still has not run, this fails quietly.
        const meta = (data.user.user_metadata ?? {}) as Record<string, string>
        const username = `${data.user.email.split('@')[0].replace(/[^a-z0-9_]/g, '') || 'customer'}_${data.user.id.slice(0, 6)}`
        const { error: insErr } = await supabase.from('profiles').insert({
          id: data.user.id, username, role: 'customer', status: 'active',
          email: data.user.email, display_name: meta.display_name ?? '',
        })
        if (!insErr) {
          const again = await supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle()
          profile = again.data
        }
      }
      if (!profile) {
        await supabase.auth.signOut()
        return { error: 'Your account exists but is not activated yet. Please contact the platform team, then log in again.', role: null }
      }
      if (profile.status === 'suspended') {
        await supabase.auth.signOut()
        return { error: 'This account has been suspended. Contact the Super Admin.', role: null }
      }
      await refresh()
      return { error: null, role: profile.role as Role }
    }
    const user = stateRef.current.admins.find(
      (a) => a.username.toLowerCase() === id || a.email.toLowerCase() === id,
    )
    if (!user || user.password !== password) return { error: 'Invalid email/username or password.', role: null }
    if (user.status === 'suspended') return { error: 'This account has been suspended. Contact the Super Admin.', role: null }
    patch((s) => ({ ...s, sessionUserId: user.id }))
    return { error: null, role: user.role }
  }

  const logout = async () => {
    if (supabase) await supabase.auth.signOut()
    patch((s) => ({ ...s, sessionUserId: null }))
  }

  const validateAdminInput = (input: AdminInput, excludeId?: string): string | null => {
    const s = stateRef.current
    if (!input.displayName.trim()) return 'Display name is required.'
    if (!/^[a-z0-9_]{3,30}$/.test(input.username.trim().toLowerCase()))
      return 'Username must be 3–30 characters: lowercase letters, numbers or underscores.'
    const slug = slugify(input.slug || input.username)
    if (!slug) return 'A public slug is required.'
    if (RESERVED_SLUGS.has(slug)) return `"${slug}" is reserved by the platform. Choose another slug.`
    if (s.admins.some((a) => a.id !== excludeId && a.username.toLowerCase() === input.username.trim().toLowerCase()))
      return 'That username is already taken.'
    if (s.admins.some((a) => a.id !== excludeId && a.role !== 'customer' && a.slug === slug)) return 'That public slug is already taken.'
    if (input.email && !/^\S+@\S+\.\S+$/.test(input.email)) return 'Enter a valid contact email.'
    if (input.bankAccountNumber && !/^\d{10}$/.test(input.bankAccountNumber.replace(/\s/g, '')))
      return 'Bank account number should be 10 digits.'
    return null
  }


  // Public sign-up is ALWAYS a customer account (email + password).
  // Organiser/admin accounts: user signs up first, then the Super Admin
  // promotes them by email (promoteToAdmin). Super Admin promoted by owner.
  const registerCustomer: StoreApi['registerCustomer'] = async ({ name, email, password }) => {
    const cleanEmail = email.trim().toLowerCase()
    if (!name.trim()) return { error: 'Enter your full name.', ready: false }
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) return { error: 'Enter a valid email address.', ready: false }
    if (!password || password.length < 6) return { error: 'Choose a password of at least 6 characters.', ready: false }
    if (supabase) {
      try {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail, password,
          options: { data: { display_name: name.trim() } },
        })
        if (error || !data.user) {
          const msg = error?.message ?? 'Could not create your account.'
          return { error: /already|registered|exists/i.test(msg) ? 'That email already has an account. Try logging in instead.' : msg, ready: false }
        }
        if (!data.session) return { error: null, ready: false } // email confirmation pending
        const username = `${cleanEmail.split('@')[0].replace(/[^a-z0-9_]/g, '') || 'customer'}_${data.user.id.slice(0, 6)}`
        // RLS (supabase/customer-accounts.sql) forces role='customer'. Until
        // that SQL is run this insert may fail — the auth account still
        // exists and login self-heals the profile once the SQL is in.
        let { error: pErr } = await supabase.from('profiles').insert({
          id: data.user.id, username, role: 'customer', status: 'active',
          email: cleanEmail, display_name: name.trim(),
        })
        if (pErr && /email|display_name|column|schema cache/i.test(pErr.message)) {
          const retry = await supabase.from('profiles')
            .insert({ id: data.user.id, username, role: 'customer', status: 'active' })
          pErr = retry.error
        }
        if (pErr) {
          const { data: existing } = await supabase.from('profiles').select('id').eq('id', data.user.id).maybeSingle()
          if (!existing) {
            await supabase.auth.signOut()
            return { error: null, ready: false }
          }
        }
        await refresh()
        return { error: null, ready: true }
      } catch (e) {
        return { error: errText(e, 'Could not create your account.'), ready: false }
      }
    }
    if (stateRef.current.admins.some((a) => a.email.toLowerCase() === cleanEmail))
      return { error: 'That email already has an account. Try logging in instead.', ready: false }
    const customer: AdminUser = {
      id: uid(), username: cleanEmail.split('@')[0], email: cleanEmail, displayName: name.trim(), slug: '',
      role: 'customer', status: 'active', bio: '', logoUrl: '', brandName: '', bankName: '', bankAccountNumber: '',
      bankAccountName: '', password, createdAt: new Date().toISOString(),
    }
    patch((st) => ({ ...st, admins: [...st.admins, customer], sessionUserId: customer.id }))
    return { error: null, ready: true }
  }

  const saveAdmin: StoreApi['saveAdmin'] = async (input, id) => {
    // Admins are never created with a password by the Super Admin: the user
    // signs up first (customer), then Super Admin promotes them by email.
    if (!id) return 'This user must sign up first. Then search their email and press “Promote to admin”.'
    const err = validateAdminInput(input, id)
    if (err) return err
    const slug = slugify(input.slug || input.username)
    const username = input.username.trim().toLowerCase()
    if (supabase) {
      try {
        const userId = id
        const row = {
          id: userId, slug, display_name: input.displayName.trim(), email: input.email.trim(), bio: input.bio.trim(),
          logo_url: input.logoUrl ?? '', brand_name: (input.brandName ?? '').trim(),
          bank_name: input.bankName.trim(), bank_account_number: input.bankAccountNumber.replace(/\s/g, ''),
          bank_account_name: input.bankAccountName.trim(),
        }
        const { error: aErr } = await supabase.from('admins').upsert(row)
        if (aErr) return friendlyError(aErr.message, 'Could not save admin.')
        await supabase.from('profiles')
          .update({ username, avatar_url: row.logo_url, brand_name: row.brand_name }).eq('id', id)
        await refresh()
        return null
      } catch (e) {
        return errText(e, 'Could not save admin.')
      }
    }
    if (id) {
      patch((s) => ({
        ...s,
        admins: s.admins.map((a) => a.id === id
          ? { ...a, ...input, username, slug, password: input.password ? input.password : a.password }
          : a),
      }))
    } else {
      if (!input.password || input.password.length < 6) return 'Set a password of at least 6 characters for the new admin.'
      const admin: AdminUser = {
        id: uid(), username, email: input.email.trim(), displayName: input.displayName.trim(), slug,
        role: 'admin', status: 'active', bio: input.bio.trim(), logoUrl: input.logoUrl ?? '', brandName: (input.brandName ?? '').trim(), bankName: input.bankName.trim(),
        bankAccountNumber: input.bankAccountNumber.replace(/\s/g, ''), bankAccountName: input.bankAccountName.trim(),
        password: input.password, createdAt: new Date().toISOString(),
      }
      patch((s) => ({ ...s, admins: [...s.admins, admin] }))
    }
    return null
  }


  const uniqueSlug = (base: string, excludeId?: string): string => {
    const root = slugify(base) || 'organiser'
    let slug = RESERVED_SLUGS.has(root) ? `${root}-events` : root
    let n = 2
    while (stateRef.current.admins.some((a) => a.id !== excludeId && a.role !== 'customer' && a.slug === slug)) {
      slug = `${root}-${n++}`
    }
    return slug
  }

  const searchUserByEmail: StoreApi['searchUserByEmail'] = async (rawEmail) => {
    const email = rawEmail.trim().toLowerCase()
    const empty: EmailSearchResult = { user: null, searchedEmail: email, matchedEmail: null, isTypoMatch: false, suggestionEmail: null }
    if (!email) return empty
    const lookupExact = async (candidate: string): Promise<AdminUser | null> => {
      if (supabase) {
        // Escape ilike wildcards so _ / % in an email cannot match other accounts.
        const pattern = candidate.replace(/[\\%_]/g, (ch) => `\\${ch}`)
        const { data: profile } = await supabase.from('profiles').select('*').ilike('email', pattern).maybeSingle()
        if (!profile) return null
        const { data: adminRow } = await supabase.from('admins').select('*').eq('id', profile.id).maybeSingle()
        return mapAdmin(profile, adminRow ?? undefined)
      }
      return stateRef.current.admins.find((a) => a.email.toLowerCase() === candidate) ?? null
    }
    const exact = await lookupExact(email)
    if (exact) return { user: exact, searchedEmail: email, matchedEmail: exact.email, isTypoMatch: false, suggestionEmail: null }
    // No exact account: try common domain-typo spellings before giving up,
    // so a gamil.com/gmail.com mix-up shows the real account with a warning
    // instead of wrongly saying the user never signed up.
    const { candidates, suggestion } = emailTypoCandidates(email)
    for (const candidate of candidates) {
      const user = await lookupExact(candidate)
      if (user) return { user, searchedEmail: email, matchedEmail: user.email, isTypoMatch: true, suggestionEmail: suggestion }
    }
    return { ...empty, suggestionEmail: suggestion }
  }

  const promoteToAdmin: StoreApi['promoteToAdmin'] = async (rawEmail) => {
    const email = rawEmail.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(email)) return { error: 'Enter the email address they signed up with.', user: null }
    const { user: found } = await searchUserByEmail(email)
    if (!found) return { error: 'No account with that email. This user must sign up first, then you can promote them.', user: null }
    if (found.role === 'super_admin') return { error: 'That account is already the Super Admin.', user: found }
    if (found.role === 'admin') return { error: 'That user is already an admin.', user: found }
    const slug = found.slug && !RESERVED_SLUGS.has(found.slug) ? uniqueSlug(found.slug, found.id)
      : uniqueSlug(found.displayName || email.split('@')[0], found.id)
    if (supabase) {
      const { error } = await supabase.from('profiles').update({ role: 'admin', status: 'active' }).eq('id', found.id)
      if (error) return { error: friendlyError(error.message, 'Could not promote this user. Try again.'), user: null }
      const { error: aErr } = await supabase.from('admins').upsert({
        id: found.id, slug, display_name: found.displayName, email: found.email, bio: found.bio,
        logo_url: found.logoUrl, brand_name: found.brandName,
        bank_name: found.bankName, bank_account_number: found.bankAccountNumber, bank_account_name: found.bankAccountName,
      })
      if (aErr) return { error: friendlyError(aErr.message, 'Role updated but the organiser page could not be created. Press Promote again.'), user: null }
      await refresh()
      return { error: null, user: { ...found, role: 'admin', slug } }
    }
    patch((st) => ({
      ...st,
      admins: st.admins.map((a) => (a.id === found.id ? { ...a, role: 'admin' as const, slug, status: 'active' as const } : a)),
    }))
    return { error: null, user: { ...found, role: 'admin', slug } }
  }

  const demoteAdmin: StoreApi['demoteAdmin'] = async (id) => {
    const target = stateRef.current.admins.find((a) => a.id === id)
    if (!target) return 'Admin not found.'
    if (target.role === 'super_admin') return 'The Super Admin cannot be demoted here.'
    if (supabase) {
      const { error } = await supabase.from('profiles').update({ role: 'customer' }).eq('id', id)
      if (error) return friendlyError(error.message, 'Could not demote this admin. Try again.')
      await supabase.from('admins').delete().eq('id', id)
      await refresh()
      return null
    }
    patch((st) => ({
      ...st,
      admins: st.admins.map((a) => (a.id === id ? { ...a, role: 'customer' as const, slug: '' } : a)),
    }))
    return null
  }

  // Super Admin is also an organiser: make sure they have an admins row
  // (public slug + bank details) so they can create events like any admin.
  const ensureOrganiserRow: StoreApi['ensureOrganiserRow'] = async () => {
    const me = stateRef.current.admins.find((a) => a.id === stateRef.current.sessionUserId)
    if (!me || me.role === 'customer') return
    if (!supabase) {
      if (!me.slug) patch((st) => ({ ...st, admins: st.admins.map((a) => (a.id === me.id ? { ...a, slug: uniqueSlug(a.displayName || a.username, a.id) } : a)) }))
      return
    }
    const slug = me.slug && !RESERVED_SLUGS.has(me.slug) ? me.slug : uniqueSlug(me.displayName || me.username, me.id)
    const { error } = await supabase.from('admins').upsert({
      id: me.id, slug, display_name: me.displayName, email: me.email, bio: me.bio,
      logo_url: me.logoUrl, brand_name: me.brandName,
      bank_name: me.bankName, bank_account_number: me.bankAccountNumber, bank_account_name: me.bankAccountName,
    }, { ignoreDuplicates: true })
    if (!error) await refresh()
  }

  const deleteAdmin = async (id: string) => {
    if (supabase) {
      await supabase.from('admins').delete().eq('id', id)
      await supabase.from('profiles').delete().eq('id', id)
      await refresh()
      return
    }
    patch((s) => ({
      ...s,
      admins: s.admins.filter((a) => a.id !== id),
      events: s.events.filter((e) => e.adminId !== id),
      categories: s.categories.filter((c) => c.adminId !== id),
      orders: s.orders.filter((o) => o.adminId !== id),
      tickets: s.tickets.filter((t) => t.adminId !== id),
    }))
  }

  const setAdminStatus = async (id: string, status: AdminStatus) => {
    if (supabase) {
      const { error } = await supabase.from('profiles').update({ status }).eq('id', id)
      if (error) throw new Error(friendlyError(error.message))
      await refresh()
      return
    }
    patch((s) => ({ ...s, admins: s.admins.map((a) => (a.id === id ? { ...a, status } : a)) }))
  }

  const updateProfile: StoreApi['updateProfile'] = async (id, patchObj) => {
    const me = stateRef.current.admins.find((a) => a.id === id)
    if (!me) return 'Account not found.'
    const merged = { ...me, ...patchObj }
    const err = validateAdminInput(merged, id)
    if (err) return err
    const slug = slugify(merged.slug)
    if (supabase) {
      const { error } = await supabase.from('admins').upsert({
        id, slug, display_name: merged.displayName, email: merged.email, bio: merged.bio,
        logo_url: merged.logoUrl ?? '', brand_name: (merged.brandName ?? '').trim(),
        bank_name: merged.bankName, bank_account_number: merged.bankAccountNumber.replace(/\s/g, ''),
        bank_account_name: merged.bankAccountName,
      })
      if (error) return friendlyError(error.message, 'Could not save your profile. Try again.')
      // Keep the profile copy in sync (header avatar + presented-by name).
      await supabase.from('profiles')
        .update({ avatar_url: merged.logoUrl ?? '', brand_name: (merged.brandName ?? '').trim(), display_name: merged.displayName })
        .eq('id', id)
      await refresh()
      return null
    }
    patch((s) => ({ ...s, admins: s.admins.map((a) => (a.id === id ? { ...merged, slug } : a)) }))
    return null
  }

  const saveEvent: StoreApi['saveEvent'] = async (adminId, input, id) => {
    if (!input.title.trim()) return 'Event title is required.'
    if (!input.startsAt) return 'Event date and time are required.'
    if (!input.venue.trim() || !input.city.trim()) return 'Venue and city are required.'
    const slug = slugify(input.slug || input.title)
    if (!slug) return 'A valid event slug is required.'
    if (stateRef.current.events.some((e) => e.id !== id && e.slug === slug))
      return 'Another event already uses that slug. Tweak the title or slug.'
    if (supabase) {
      const row = {
        admin_id: adminId, title: input.title.trim(), slug, description: input.description,
        starts_at: new Date(input.startsAt).toISOString(), venue: input.venue, city: input.city,
        flyer_url: input.flyerUrl, gradient: input.gradient, status: input.status,
      }
      const { error } = id
        ? await supabase.from('events').update(row).eq('id', id)
        : await supabase.from('events').insert(row)
      if (error) return friendlyError(error.message, 'Could not save this event. Try again.')
      await refresh()
      return null
    }
    if (id) {
      patch((s) => ({ ...s, events: s.events.map((e) => (e.id === id ? { ...e, ...input, slug } : e)) }))
    } else {
      const ev: EventItem = { ...input, slug, id: uid(), adminId, createdAt: new Date().toISOString() }
      patch((s) => ({ ...s, events: [...s.events, ev] }))
    }
    return null
  }

  const deleteEvent = async (id: string) => {
    if (supabase) {
      const { error } = await supabase.from('events').delete().eq('id', id)
      if (error) throw new Error(friendlyError(error.message))
      await refresh()
      return
    }
    patch((s) => ({
      ...s,
      events: s.events.filter((e) => e.id !== id),
      categories: s.categories.filter((c) => c.eventId !== id),
      orders: s.orders.filter((o) => o.eventId !== id),
      tickets: s.tickets.filter((t) => t.eventId !== id),
    }))
  }

  const saveCategory: StoreApi['saveCategory'] = async (adminId, input, id) => {
    if (!input.name.trim()) return 'Category name is required.'
    if (!(input.price >= 0)) return 'Price must be zero or more.'
    if (!(input.quantity > 0)) return 'Quantity must be at least 1.'
    if (!(input.maxPerOrder > 0)) return 'Max per order must be at least 1.'
    if (input.saleStart && input.saleEnd && new Date(input.saleEnd) <= new Date(input.saleStart))
      return 'Sale end must be after sale start.'
    if (supabase) {
      const row = {
        admin_id: adminId, event_id: input.eventId, name: input.name.trim(), description: input.description,
        price: input.price, quantity: input.quantity,
        sale_start: input.saleStart ? new Date(input.saleStart).toISOString() : null,
        sale_end: input.saleEnd ? new Date(input.saleEnd).toISOString() : null,
        max_per_order: input.maxPerOrder,
      }
      const { error } = id
        ? await supabase.from('ticket_categories').update(row).eq('id', id)
        : await supabase.from('ticket_categories').insert(row)
      if (error) return friendlyError(error.message, 'Could not save this ticket category. Try again.')
      await refresh()
      return null
    }
    if (id) {
      patch((s) => ({ ...s, categories: s.categories.map((c) => (c.id === id ? { ...c, ...input } : c)) }))
    } else {
      const cat: TicketCategory = { ...input, id: uid(), adminId }
      patch((s) => ({ ...s, categories: [...s.categories, cat] }))
    }
    return null
  }

  const deleteCategory = async (id: string) => {
    if (supabase) {
      const { error } = await supabase.from('ticket_categories').delete().eq('id', id)
      if (error) throw new Error(friendlyError(error.message))
      await refresh()
      return
    }
    patch((s) => ({ ...s, categories: s.categories.filter((c) => c.id !== id) }))
  }

  const createOrder: StoreApi['createOrder'] = async (input) => {
    const s = stateRef.current
    const ev = s.events.find((e) => e.id === input.eventId)
    const cat = s.categories.find((c) => c.id === input.categoryId)
    if (!ev || ev.status !== 'published') throw new Error('This event is not on sale.')
    if (!cat || cat.eventId !== ev.id) throw new Error('Choose a ticket category.')
    const now = Date.now()
    if (cat.saleStart && now < new Date(cat.saleStart).getTime()) throw new Error('Sales have not opened for this category yet.')
    if (cat.saleEnd && now > new Date(cat.saleEnd).getTime()) throw new Error('Sales have closed for this category.')
    if (input.quantity < 1 || input.quantity > cat.maxPerOrder)
      throw new Error('That quantity is not available for this category. Please reduce the number of tickets and try again.')
    const sold = s.orders
      .filter((o) => o.categoryId === cat.id && o.status !== 'rejected')
      .reduce((n, o) => n + o.quantity, 0)
    if (sold + input.quantity > cat.quantity) throw new Error('That quantity is not available for this category. Please reduce the number of tickets and try again.')
    if (!input.customerName.trim()) throw new Error('Enter your full name.')
    if (!/^\S+@\S+\.\S+$/.test(input.customerEmail)) throw new Error('Enter a valid email address.')
    if (input.customerPhone.replace(/\D/g, '').length < 10) throw new Error('Enter a valid phone number.')
    if (!input.proofUrl) throw new Error('Upload your payment proof to submit this order.')

    const me = stateRef.current.admins.find((a) => a.id === stateRef.current.sessionUserId)
    const order: Order = {
      id: uid(), reference: orderReference(), adminId: ev.adminId, eventId: ev.id, categoryId: cat.id,
      customerId: me?.role === 'customer' ? me.id : null,
      customerName: input.customerName.trim(), customerEmail: input.customerEmail.trim().toLowerCase(),
      customerPhone: input.customerPhone.trim(), quantity: input.quantity, unitPrice: cat.price,
      total: cat.price * input.quantity, status: 'pending', proofUrl: input.proofUrl,
      rejectReason: '', createdAt: new Date().toISOString(),
    }
    if (supabase) {
      // No .select() here: anon customers have no SELECT policy on orders
      // (by design — lookup goes through the lookup_order RPC), so an
      // insert-returning would be blocked by RLS. The id is client-generated.
      const row = {
        id: order.id,
        reference: order.reference, admin_id: order.adminId, event_id: order.eventId, category_id: order.categoryId,
        customer_id: order.customerId,
        customer_name: order.customerName, customer_email: order.customerEmail, customer_phone: order.customerPhone,
        quantity: order.quantity, unit_price: order.unitPrice, total: order.total,
        status: 'pending', proof_url: order.proofUrl,
      }
      let { error } = await supabase.from('orders').insert(row)
      if (error && /customer_id|column|schema cache/i.test(error.message)) {
        // customer-accounts.sql not run yet: keep checkout working without the link.
        const { customer_id: _omit, ...legacy } = row
        const retry = await supabase.from('orders').insert(legacy)
        error = retry.error
      }
      if (error) throw new Error(friendlyError(error.message, 'Could not submit your order. Try again.'))
      const saved = order
      const { error: payErr } = await supabase.from('payments').insert({
        order_id: saved.id, admin_id: saved.adminId, amount: saved.total,
        method: 'bank_transfer', proof_url: saved.proofUrl, status: 'pending',
      })
      if (payErr) console.warn('Payment record insert failed (order saved):', payErr.message)
      patch((st) => ({ ...st, orders: [saved, ...st.orders] }))
      return saved
    }
    patch((st) => ({ ...st, orders: [order, ...st.orders] }))
    return order
  }

  const sendTicketEmail = async (order: Order): Promise<{ emailed: boolean; emailNote: string }> => {
    if (!supabase) return { emailed: false, emailNote: 'Demo mode — no email sent. QR is in the customer account.' }
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('send-ticket-email', { body: { orderId: order.id } })
      if (data?.sent) return { emailed: true, emailNote: `QR ticket emailed to ${order.customerEmail}.` }
      let reason = typeof data?.reason === 'string' ? data.reason : ''
      let provider = typeof data?.provider === 'string' ? data.provider : ''
      if (fnErr) {
        try {
          const ctx = (fnErr as { context?: Response }).context
          if (ctx) {
            const body = await ctx.clone().json().catch(async () => ({ reason: (await ctx.clone().text()).slice(0, 160) }))
            if (typeof body?.reason === 'string' && body.reason) reason = body.reason
            else if (typeof body?.error === 'string' && body.error) reason = body.error
            else if (typeof body?.message === 'string' && body.message) reason = body.message
            if (typeof body?.provider === 'string' && body.provider) provider = body.provider
          }
        } catch { /* keep whatever reason we already have */ }
        if (!reason) reason = fnErr.message || 'send-ticket-email function not deployed/configured'
      }
      const detail = [reason, provider ? `provider: ${provider}` : ''].filter(Boolean).join(', ')
      return { emailed: false, emailNote: `Email not sent (${detail || 'unknown reason'}). QR is in the customer account.` }
    } catch (e) {
      const msg = e instanceof Error && e.message ? ` (${e.message})` : ''
      return { emailed: false, emailNote: `Email not sent${msg}. QR is in the customer account.` }
    }
  }

  const resendTicketEmail: StoreApi['resendTicketEmail'] = async (orderId) => {
    const order = stateRef.current.orders.find((o) => o.id === orderId)
    if (!order) throw new Error('Order not found.')
    if (order.status !== 'approved') return { emailed: false, emailNote: 'Only approved orders can have QR email resent.' }
    return sendTicketEmail(order)
  }

  const approveOrder: StoreApi['approveOrder'] = async (id) => {
    const order = stateRef.current.orders.find((o) => o.id === id)
    if (!order) throw new Error('Order not found.')
    if (order.status === 'approved') return { emailed: false, emailNote: 'Already approved.' }
    const existing = stateRef.current.tickets.filter((t) => t.orderId === id && t.status !== 'void')
    const needed = Math.max(0, order.quantity - existing.length)
    const fresh: Ticket[] = Array.from({ length: needed }, () => ({
      id: uid(), code: ticketCode(), orderId: order.id, adminId: order.adminId, eventId: order.eventId,
      categoryId: order.categoryId, status: 'valid' as const, checkedInAt: '', createdAt: new Date().toISOString(),
    }))
    if (supabase) {
      const { error } = await supabase.from('orders').update({ status: 'approved', reject_reason: '' }).eq('id', id)
      if (error) throw new Error(friendlyError(error.message, 'Could not approve this order. Try again.'))
      if (fresh.length) {
        const { error: tErr } = await supabase.from('tickets').insert(fresh.map((t) => ({
          id: t.id, code: t.code, order_id: t.orderId, admin_id: t.adminId, event_id: t.eventId,
          category_id: t.categoryId, status: 'valid',
        })))
        if (tErr) throw new Error(friendlyError(tErr.message, 'Order approved but QR tickets could not be issued. Approve again to retry.'))
      }
      await supabase.from('payments').update({ status: 'approved' }).eq('order_id', id)
      await refresh()
      return sendTicketEmail(order)
    }
    patch((s) => ({
      ...s,
      orders: s.orders.map((o) => (o.id === id ? { ...o, status: 'approved' as const, rejectReason: '' } : o)),
      tickets: [...fresh, ...s.tickets],
    }))
    return { emailed: false, emailNote: 'Demo mode — no email sent. QR is in the customer account.' }
  }

  const rejectOrder = async (id: string, reason: string) => {
    if (supabase) {
      const { error } = await supabase.from('orders')
        .update({ status: 'rejected', reject_reason: reason }).eq('id', id)
      if (error) throw new Error(friendlyError(error.message, 'Could not reject this order. Try again.'))
      await supabase.from('payments').update({ status: 'rejected' }).eq('order_id', id)
      await supabase.from('tickets').update({ status: 'void' }).eq('order_id', id).eq('status', 'valid')
      await refresh()
      return
    }
    patch((s) => ({
      ...s,
      orders: s.orders.map((o) => (o.id === id ? { ...o, status: 'rejected' as const, rejectReason: reason } : o)),
      tickets: s.tickets.map((t) => (t.orderId === id && t.status === 'valid' ? { ...t, status: 'void' as const } : t)),
    }))
  }

  const lookupOrder: StoreApi['lookupOrder'] = async (reference, email) => {
    const ref = reference.trim().toUpperCase()
    const em = email.trim().toLowerCase()
    if (supabase) {
      const { data, error } = await supabase.rpc('lookup_order', { p_reference: ref, p_email: em })
      if (error || !data) return null
      const payload = data as Row
      if (!payload.order) return null
      return {
        order: mapOrder(payload.order),
        tickets: ((payload.tickets ?? []) as Row[]).map(mapTicket),
      }
    }
    const order = stateRef.current.orders.find(
      (o) => o.reference.toUpperCase() === ref && o.customerEmail.toLowerCase() === em,
    )
    if (!order) return null
    return { order, tickets: stateRef.current.tickets.filter((t) => t.orderId === order.id && t.status !== 'void') }
  }

  const checkIn: StoreApi['checkIn'] = async (rawCode, opts) => {
    const code = rawCode.trim().toUpperCase()
    if (!code) return { kind: 'invalid', message: 'Enter or scan a ticket code.' }
    // Accept a full URL / JSON payload containing the code, as scanners may read either.
    const match = code.match(/TKT-[A-Z0-9]{4}-[A-Z0-9]{4}/)
    const lookup = match ? match[0] : code

    // Always read the freshest ticket row in Supabase mode: local state can be
    // stale at the gate, and a duplicate scan must show the first check-in.
    let ticket = stateRef.current.tickets.find((t) => t.code.toUpperCase() === lookup)
    if (supabase) {
      const { data } = await supabase.from('tickets').select('*').eq('code', lookup).maybeSingle()
      if (data) ticket = mapTicket(data)
    }
    if (!ticket) {
      const order = stateRef.current.orders.find((o) => o.reference.toUpperCase() === lookup)
      if (order && order.status === 'pending')
        return { kind: 'unpaid', message: `Order ${order.reference} is still pending payment verification. No ticket has been issued yet.` }
      if (order && order.status === 'rejected')
        return { kind: 'invalid', message: `Order ${order.reference} was rejected. This is not a valid ticket.` }
      return { kind: 'not_found', message: 'Ticket not found. Check the code and try again.' }
    }

    const enrich = async (t: Ticket) => {
      const st = stateRef.current
      let eventTitle = st.events.find((e) => e.id === t.eventId)?.title
      let categoryName = st.categories.find((c) => c.id === t.categoryId)?.name
      let customerName = st.orders.find((o) => o.id === t.orderId)?.customerName
      if (supabase && (!eventTitle || !categoryName || !customerName)) {
        const [ev, cat, ord] = await Promise.all([
          eventTitle ? Promise.resolve(null) : supabase.from('events').select('title').eq('id', t.eventId).maybeSingle(),
          categoryName ? Promise.resolve(null) : supabase.from('ticket_categories').select('name').eq('id', t.categoryId).maybeSingle(),
          customerName ? Promise.resolve(null) : supabase.from('orders').select('customer_name').eq('id', t.orderId).maybeSingle(),
        ])
        eventTitle = eventTitle || ev?.data?.title || undefined
        categoryName = categoryName || cat?.data?.name || undefined
        customerName = customerName || ord?.data?.customer_name || undefined
      }
      return { eventTitle, categoryName, customerName, checkedInAt: t.checkedInAt || undefined }
    }
    const alreadyUsed = async (t: Ticket): Promise<CheckInResult> => ({
      kind: 'already_used',
      ticket: t,
      details: await enrich(t),
      message: `This QR code has already been used${t.checkedInAt ? ` — first checked in ${new Date(t.checkedInAt).toLocaleString('en-NG', { timeZone: 'Africa/Lagos' })}` : ''}. One QR admits one person, once. Do not admit again.`,
    })

    if (ticket.adminId !== opts.adminId) {
      const me = stateRef.current.admins.find((a) => a.id === opts.adminId)
      if (me?.role !== 'super_admin')
        return { kind: 'wrong_event', ticket, details: await enrich(ticket), message: 'This ticket belongs to a different organiser.' }
    }
    if (opts.eventId && ticket.eventId !== opts.eventId)
      return { kind: 'wrong_event', ticket, details: await enrich(ticket), message: 'Wrong event — this ticket is for a different event.' }
    let order = stateRef.current.orders.find((o) => o.id === ticket!.orderId)
    if (!order && supabase) {
      const { data } = await supabase.from('orders').select('*').eq('id', ticket.orderId).maybeSingle()
      if (data) order = mapOrder(data)
    }
    if (order && order.status !== 'approved')
      return { kind: 'unpaid', message: 'This ticket’s order has not been approved as paid.' }
    if (ticket.status === 'void') return { kind: 'invalid', message: 'This ticket has been voided.' }
    if (ticket.status === 'used') return alreadyUsed(ticket)

    const usedAt = new Date().toISOString()
    if (supabase) {
      // Atomic single-use claim: only the scan that flips valid -> used wins.
      // .select() returns the updated row; 0 rows means another scan (or a
      // screenshot of the same QR) got there first — flag it, never admit.
      const { data: updated, error } = await supabase.from('tickets')
        .update({ status: 'used', checked_in_at: usedAt })
        .eq('id', ticket.id).eq('status', 'valid')
        .select('*')
      if (error) return { kind: 'invalid', message: friendlyError(error.message, 'Check-in failed. Try again.') }
      if (!updated?.length) {
        const { data: fresh } = await supabase.from('tickets').select('*').eq('id', ticket.id).maybeSingle()
        const freshTicket = fresh ? mapTicket(fresh) : ticket
        await refresh()
        if (freshTicket.status === 'used') return alreadyUsed(freshTicket)
        if (freshTicket.status === 'void') return { kind: 'invalid', message: 'This ticket has been voided.' }
        return { kind: 'invalid', message: 'Check-in could not be completed. Scan again.' }
      }
      ticket = mapTicket(updated[0])
      await supabase.from('checkins').insert({
        ticket_id: ticket.id, admin_id: ticket.adminId, event_id: ticket.eventId, scanned_by: opts.adminId,
      })
      await refresh()
    } else {
      patch((s) => ({
        ...s,
        tickets: s.tickets.map((t) => (t.id === ticket!.id ? { ...t, status: 'used' as const, checkedInAt: usedAt } : t)),
      }))
      ticket = { ...ticket, status: 'used', checkedInAt: usedAt }
    }
    return {
      kind: 'valid',
      ticket,
      details: await enrich(ticket),
      message: 'Valid ticket — checked in. Admit 1 person.',
    }
  }

  const saveSettings = async (patchObj: Partial<PlatformSettings>) => {
    const next = { ...stateRef.current.settings, ...patchObj }
    if (supabase) {
      const { error } = await supabase.from('platform_settings').upsert({
        id: 1, platform_name: next.platformName, maintenance: next.maintenance,
        commission_percent: next.commissionPercent, admin_registration_note: next.adminRegistrationNote,
      })
      if (error) throw new Error(friendlyError(error.message))
    }
    patch((s) => ({ ...s, settings: next }))
  }

  const uploadImage: StoreApi['uploadImage'] = async (file, bucket) => {
    if (file.size > 5 * 1024 * 1024) throw new Error('Image must be 5MB or smaller.')
    if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.')
    if (supabase) {
      const owner = stateRef.current.sessionUserId
      const path = `${bucket === 'avatars' && owner ? `${owner}/` : ''}${Date.now()}-${slugify(file.name.replace(/\.[^.]+$/, '')) || 'image'}-${uid().slice(0, 8)}.${file.name.split('.').pop() ?? 'jpg'}`
      const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: false })
      if (!error) {
        const { data } = supabase.storage.from(bucket).getPublicUrl(path)
        return data.publicUrl
      }
      // Bucket missing / policy not set yet: fall back to an inline image so the
      // flow still works, and tell the user via console for the operator.
      console.warn(`Storage upload to "${bucket}" failed, using inline image instead:`, error.message)
    }
    return fileToDataUrl(file)
  }

  // Profile picture / organiser logo for the signed-in account. Organisers
  // save through My page & bank (updateProfile); this covers customers and
  // keeps profiles.avatar_url in sync for admins too.
  const updateAvatar: StoreApi['updateAvatar'] = async (logoUrl) => {
    const me = stateRef.current.admins.find((a) => a.id === stateRef.current.sessionUserId)
    if (!me) return 'Log in first.'
    if (supabase) {
      const { error } = await supabase.from('profiles').update({ avatar_url: logoUrl }).eq('id', me.id)
      if (error) return friendlyError(error.message, 'Could not save your picture. Try again.')
      if (me.role !== 'customer') {
        await supabase.from('admins').update({ logo_url: logoUrl }).eq('id', me.id)
      }
      await refresh()
      return null
    }
    patch((st) => ({ ...st, admins: st.admins.map((a) => (a.id === me.id ? { ...a, logoUrl } : a)) }))
    return null
  }

  const resetDemo = () => {
    const fresh = seedState()
    commit(fresh)
  }

  const api: StoreApi = {
    state, loading, demo: !supabaseEnabled, currentUser, toast, confirm, login, registerCustomer, logout,
    saveAdmin, searchUserByEmail, promoteToAdmin, demoteAdmin, ensureOrganiserRow, deleteAdmin, setAdminStatus, updateProfile, saveEvent, deleteEvent,
    saveCategory, deleteCategory, createOrder, approveOrder, resendTicketEmail, rejectOrder, lookupOrder,
    checkIn, saveSettings, uploadImage, updateAvatar, resetDemo, refresh,
  }

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="fixed bottom-5 left-1/2 z-[90] flex w-[min(430px,calc(100vw-24px))] -translate-x-1/2 flex-col gap-2" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast rounded-xl border border-white/10 border-l-4 px-4 py-3.5 text-sm font-semibold ${
            t.kind === 'error' ? 'border-l-red-400 bg-[#1a1a1a] text-white' : 'border-l-[#0fbf5f] bg-[#1a1a1a] text-white'
          }`}>{t.msg}</div>
        ))}
      </div>
      {confirmState && (
        <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={confirmState.title}>
          <div className="modal-panel card w-full max-w-md p-6">
            <h2 className="text-lg font-extrabold">{confirmState.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#a1a1aa]">{confirmState.body}</p>
            <div className="mt-5 flex gap-3">
              <button className="btn btn-ghost flex-1" onClick={() => { confirmResolver.current?.(false); setConfirmState(null) }}>Cancel</button>
              <button className="btn btn-primary flex-1" autoFocus onClick={() => { confirmResolver.current?.(true); setConfirmState(null) }}>{confirmState.label}</button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  )
}
