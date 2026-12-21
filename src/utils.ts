export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))

export const slugify = (s: string | null | undefined) =>
  (s ?? '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)

export const RESERVED_SLUGS = new Set([
  'login', 'signup', 'sign-up', 'register', 'super-admin', 'dashboard', 'event', 'order-lookup', 'lookup', 'how-it-works',
  'terms', 'privacy', 'contact', 'admin', 'api', 'assets', 'checkout', 'scanner',
])

export const ngn = (n: number | null | undefined) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n || 0)

export const fmtDate = (iso: string | null | undefined) => {
  const d = new Date(iso ?? '')
  if (isNaN(d.getTime())) return iso ?? ''
  return d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}
export const fmtTime = (iso: string | null | undefined) => {
  const d = new Date(iso ?? '')
  if (isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })
}
export const fmtDateTime = (iso: string | null | undefined) => `${fmtDate(iso)} · ${fmtTime(iso)}`

export const toLocalInput = (iso: string | null | undefined) => {
  const d = new Date(iso ?? '')
  if (isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const rand = (len: number) => {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  let out = ''
  const buf = new Uint32Array(len)
  crypto.getRandomValues(buf)
  for (let i = 0; i < len; i++) out += chars[buf[i] % chars.length]
  return out
}
export const orderReference = () => `TKO-${rand(6)}`
export const ticketCode = () => `TKT-${rand(4)}-${rand(4)}`

export const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(new Error('Could not read that file.'))
    r.readAsDataURL(file)
  })

export const GRADIENTS = [
  'linear-gradient(135deg,#4f46e5,#9333ea 45%,#db2777 75%,#f97316)',
  'linear-gradient(135deg,#0ea5e9,#4f46e5 55%,#9333ea)',
  'linear-gradient(135deg,#f97316,#db2777 55%,#7c3aed)',
  'linear-gradient(135deg,#059669,#0ea5e9 55%,#4f46e5)',
  'linear-gradient(135deg,#111111,#4f46e5 60%,#db2777)',
  'linear-gradient(135deg,#db2777,#f97316 55%,#facc15)',
]

/** Presented-by name for an organiser: brand name if set, else account name. */
export const presentedBy = (u: { brandName?: string; displayName?: string } | null | undefined) =>
  (u?.brandName?.trim() || u?.displayName?.trim() || '')

export const initials = (name: string | null | undefined) =>
  (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'
