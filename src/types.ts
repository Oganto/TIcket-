export type Role = 'super_admin' | 'admin' | 'customer'
export type AdminStatus = 'active' | 'suspended'
export type EventStatus = 'draft' | 'published'
export type OrderStatus = 'pending' | 'approved' | 'rejected'
export type TicketStatus = 'valid' | 'used' | 'void'

export interface AdminUser {
  id: string
  username: string
  email: string
  displayName: string
  slug: string
  role: Role
  status: AdminStatus
  bio: string
  /** Organiser logo image URL ('' = show initials). Shown on organiser page,
   *  event cards/detail, checkout and admin lists. */
  logoUrl: string
  /** Optional presented-by brand name, shown as "by <brandName>"
   *  (e.g. "by Abdomazine TV"). '' = fall back to displayName. */
  brandName: string
  bankName: string
  bankAccountNumber: string
  bankAccountName: string
  /** Demo mode only. Never stored in Supabase mode (Supabase Auth owns passwords). */
  password?: string
  createdAt: string
}

export interface EventItem {
  id: string
  adminId: string
  title: string
  slug: string
  description: string
  startsAt: string
  venue: string
  city: string
  flyerUrl: string
  gradient: string
  status: EventStatus
  createdAt: string
}

export interface TicketCategory {
  id: string
  adminId: string
  eventId: string
  name: string
  description: string
  price: number
  quantity: number
  saleStart: string
  saleEnd: string
  maxPerOrder: number
}

export interface Order {
  id: string
  reference: string
  adminId: string
  eventId: string
  categoryId: string
  customerId: string | null
  customerName: string
  customerEmail: string
  customerPhone: string
  quantity: number
  unitPrice: number
  total: number
  status: OrderStatus
  proofUrl: string
  rejectReason: string
  createdAt: string
}

export interface Ticket {
  id: string
  code: string
  orderId: string
  adminId: string
  eventId: string
  categoryId: string
  status: TicketStatus
  checkedInAt: string
  createdAt: string
}

export interface PlatformSettings {
  platformName: string
  maintenance: boolean
  commissionPercent: number
  adminRegistrationNote: string
}

export interface PlatformState {
  /** All profiles (super_admin, organiser admins, customers); filter by role. */
  admins: AdminUser[]
  events: EventItem[]
  categories: TicketCategory[]
  orders: Order[]
  tickets: Ticket[]
  settings: PlatformSettings
  sessionUserId: string | null
}

export interface CheckInDetails {
  eventTitle?: string
  categoryName?: string
  customerName?: string
  /** First successful check-in time (ISO), for duplicate-scan alerts. */
  checkedInAt?: string
}

export type CheckInResult =
  | { kind: 'valid'; ticket: Ticket; message: string; details?: CheckInDetails }
  | { kind: 'already_used'; ticket?: Ticket; message: string; details?: CheckInDetails }
  | { kind: 'wrong_event'; ticket?: Ticket; message: string; details?: CheckInDetails }
  | { kind: 'unpaid'; message: string }
  | { kind: 'not_found'; message: string }
  | { kind: 'invalid'; message: string }
