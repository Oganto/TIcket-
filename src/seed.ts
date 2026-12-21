import type { PlatformState } from './types'
import { GRADIENTS } from './utils'

const now = '2026-12-21T12:00:00.000Z'

export function seedState(): PlatformState {
  return {
    sessionUserId: null,
    settings: {
      platformName: 'The Takeover',
      maintenance: false,
      commissionPercent: 0,
      adminRegistrationNote:
        'Public sign-up creates a customer account. Organiser accounts are created only by the Super Admin.',
    },
    admins: [
      {
        id: 'super-1', username: 'oganto', email: 'oganto@thetakeover.fun', displayName: 'Oganto (Super Admin)',
        slug: 'oganto', role: 'super_admin', status: 'active', bio: 'Platform owner.',
        logoUrl: '', brandName: '', bankName: '', bankAccountNumber: '', bankAccountName: '', password: 'takeover123', createdAt: now,
      },
      {
        id: 'admin-eksu', username: 'eksubro', email: 'eksubro@example.com', displayName: 'EKSUbro Media',
        slug: 'eksubro', role: 'admin', status: 'active',
        bio: 'Campus events, parties and student experiences around EKSU.',
        logoUrl: '', brandName: 'Abdomazine TV', bankName: 'GTBank', bankAccountNumber: '0123456789', bankAccountName: 'EKSUBRO MEDIA', password: 'blogger123', createdAt: now,
      },
      {
        id: 'admin-campus', username: 'campusvibes', email: 'campusvibes@example.com', displayName: 'Campus Vibes NG',
        slug: 'campus-vibes', role: 'admin', status: 'active',
        bio: 'The loudest campus nights in the South-West.',
        logoUrl: '', brandName: '', bankName: 'Access Bank', bankAccountNumber: '0987654321', bankAccountName: 'CAMPUS VIBES NG', password: 'blogger123', createdAt: now,
      },
      {
        id: 'admin-lagos', username: 'lagosnights', email: 'lagosnights@example.com', displayName: 'Lagos Nights',
        slug: 'lagos-nights', role: 'admin', status: 'active',
        bio: 'Curated Lagos nightlife, concerts and after-parties.',
        logoUrl: '', brandName: '', bankName: 'Zenith Bank', bankAccountNumber: '1010101010', bankAccountName: 'LAGOS NIGHTS LTD', password: 'blogger123', createdAt: now,
      },
      {
        id: 'cust-adaeze', username: 'adaeze', email: 'adaeze@example.com', displayName: 'Adaeze Okafor',
        slug: '', role: 'customer', status: 'active', bio: '',
        logoUrl: '', brandName: '', bankName: '', bankAccountNumber: '', bankAccountName: '', password: 'customer123', createdAt: now,
      },
    ],
    events: [
      {
        id: 'ev-takeover', adminId: 'admin-eksu', title: 'The Takeover: Homecoming Night', slug: 'the-takeover-homecoming-night',
        description: 'The flagship campus night returns. Two DJs, hypeman battles, and the biggest dance floor EKSU has seen this session. Dress to be seen — doors close once capacity is reached.',
        startsAt: '2027-01-16T20:00:00', venue: 'Club Luna', city: 'Ado Ekiti', flyerUrl: '', gradient: GRADIENTS[0], status: 'published', createdAt: now,
      },
      {
        id: 'ev-freshers', adminId: 'admin-eksu', title: 'Freshers Welcome Rave', slug: 'freshers-welcome-rave',
        description: 'A proper welcome for the new intake: music, games, giveaways and a chance to meet your people before lectures swallow your calendar.',
        startsAt: '2027-01-30T18:00:00', venue: 'EKSU Main Auditorium', city: 'Ado Ekiti', flyerUrl: '', gradient: GRADIENTS[4], status: 'published', createdAt: now,
      },
      {
        id: 'ev-rave', adminId: 'admin-campus', title: 'Neon Campus Rave 2.0', slug: 'neon-campus-rave-2',
        description: 'Glow paint, UV lights and back-to-back Afrobeats and Amapiano sets until 2am. First 100 entries get a free glow kit.',
        startsAt: '2027-02-06T21:00:00', venue: 'Pavilion Grounds', city: 'Ibadan', flyerUrl: '', gradient: GRADIENTS[2], status: 'published', createdAt: now,
      },
      {
        id: 'ev-comedy', adminId: 'admin-campus', title: 'Campus Comedy Night Live', slug: 'campus-comedy-night-live',
        description: 'Five comedians, one stage, zero mercy. Hosted by your favourite campus MC with surprise guest appearances.',
        startsAt: '2027-02-13T19:00:00', venue: 'Student Union Hall', city: 'Ibadan', flyerUrl: '', gradient: GRADIENTS[5], status: 'published', createdAt: now,
      },
      {
        id: 'ev-lagos', adminId: 'admin-lagos', title: 'Lagos Nights: Rooftop Sessions', slug: 'lagos-nights-rooftop-sessions',
        description: 'Sunset to midnight on the rooftop — live band early, DJ late, skyline all night. Smart casual, strictly 18+.',
        startsAt: '2027-02-20T17:00:00', venue: 'Skyline Rooftop, VI', city: 'Lagos', flyerUrl: '', gradient: GRADIENTS[1], status: 'published', createdAt: now,
      },
      {
        id: 'ev-draft', adminId: 'admin-lagos', title: 'Secret Warehouse Party (Draft)', slug: 'secret-warehouse-party',
        description: 'Unpublished draft — only visible in the Lagos Nights dashboard.',
        startsAt: '2027-03-06T22:00:00', venue: 'TBA', city: 'Lagos', flyerUrl: '', gradient: GRADIENTS[3], status: 'draft', createdAt: now,
      },
    ],
    categories: [
      { id: 'cat-1', adminId: 'admin-eksu', eventId: 'ev-takeover', name: 'Regular', description: 'General entry', price: 3000, quantity: 500, saleStart: '2026-12-21T00:00:00', saleEnd: '2027-01-16T18:00:00', maxPerOrder: 5 },
      { id: 'cat-2', adminId: 'admin-eksu', eventId: 'ev-takeover', name: 'VIP', description: 'VIP lounge + fast-track entry', price: 10000, quantity: 100, saleStart: '2026-12-21T00:00:00', saleEnd: '2027-01-16T18:00:00', maxPerOrder: 4 },
      { id: 'cat-3', adminId: 'admin-eksu', eventId: 'ev-takeover', name: 'Table of 5', description: 'Reserved table, seats 5', price: 50000, quantity: 20, saleStart: '2026-12-21T00:00:00', saleEnd: '2027-01-15T23:59:00', maxPerOrder: 2 },
      { id: 'cat-4', adminId: 'admin-eksu', eventId: 'ev-freshers', name: 'Regular', description: 'General entry', price: 1500, quantity: 800, saleStart: '2026-12-21T00:00:00', saleEnd: '2027-01-30T16:00:00', maxPerOrder: 5 },
      { id: 'cat-5', adminId: 'admin-campus', eventId: 'ev-rave', name: 'Early Bird', description: 'Limited early price', price: 2500, quantity: 200, saleStart: '2026-12-21T00:00:00', saleEnd: '2027-01-20T23:59:00', maxPerOrder: 5 },
      { id: 'cat-6', adminId: 'admin-campus', eventId: 'ev-rave', name: 'Regular', description: 'General entry', price: 4000, quantity: 600, saleStart: '2026-12-21T00:00:00', saleEnd: '2027-02-06T19:00:00', maxPerOrder: 5 },
      { id: 'cat-7', adminId: 'admin-campus', eventId: 'ev-comedy', name: 'Regular', description: 'General seating', price: 2000, quantity: 400, saleStart: '2026-12-21T00:00:00', saleEnd: '2027-02-13T17:00:00', maxPerOrder: 6 },
      { id: 'cat-8', adminId: 'admin-lagos', eventId: 'ev-lagos', name: 'Regular', description: 'Rooftop entry', price: 15000, quantity: 250, saleStart: '2026-12-21T00:00:00', saleEnd: '2027-02-20T15:00:00', maxPerOrder: 4 },
      { id: 'cat-9', adminId: 'admin-lagos', eventId: 'ev-lagos', name: 'VIP Cabana', description: 'Private cabana + bottle service', price: 100000, quantity: 10, saleStart: '2026-12-21T00:00:00', saleEnd: '2027-02-19T23:59:00', maxPerOrder: 1 },
    ],
    orders: [
      {
        id: 'ord-1', reference: 'TKO-DEMO01', adminId: 'admin-eksu', eventId: 'ev-takeover', categoryId: 'cat-1', customerId: 'cust-adaeze',
        customerName: 'Adaeze Okafor', customerEmail: 'adaeze@example.com', customerPhone: '08031234567',
        quantity: 2, unitPrice: 3000, total: 6000, status: 'approved', proofUrl: '', rejectReason: '', createdAt: '2026-12-20T14:20:00',
      },
      {
        id: 'ord-2', reference: 'TKO-DEMO02', adminId: 'admin-eksu', eventId: 'ev-takeover', categoryId: 'cat-2', customerId: null,
        customerName: 'Tunde Bakare', customerEmail: 'tunde@example.com', customerPhone: '08059876543',
        quantity: 1, unitPrice: 10000, total: 10000, status: 'pending', proofUrl: '', rejectReason: '', createdAt: '2026-12-21T09:05:00',
      },
      {
        id: 'ord-3', reference: 'TKO-DEMO03', adminId: 'admin-campus', eventId: 'ev-rave', categoryId: 'cat-5', customerId: null,
        customerName: 'Funmi Adeyemi', customerEmail: 'funmi@example.com', customerPhone: '07031112222',
        quantity: 3, unitPrice: 2500, total: 7500, status: 'approved', proofUrl: '', rejectReason: '', createdAt: '2026-12-19T18:40:00',
      },
      {
        id: 'ord-4', reference: 'TKO-DEMO04', adminId: 'admin-lagos', eventId: 'ev-lagos', categoryId: 'cat-8', customerId: null,
        customerName: 'Chidi Eze', customerEmail: 'chidi@example.com', customerPhone: '08123334444',
        quantity: 2, unitPrice: 15000, total: 30000, status: 'pending', proofUrl: '', rejectReason: '', createdAt: '2026-12-21T11:15:00',
      },
      {
        id: 'ord-5', reference: 'TKO-DEMO05', adminId: 'admin-campus', eventId: 'ev-comedy', categoryId: 'cat-7', customerId: null,
        customerName: 'Bola Ahmed', customerEmail: 'bola@example.com', customerPhone: '09055556666',
        quantity: 2, unitPrice: 2000, total: 4000, status: 'rejected', proofUrl: '', rejectReason: 'Transfer amount did not match the order total.', createdAt: '2026-12-18T10:00:00',
      },
    ],
    tickets: [
      { id: 'tkt-1', code: 'TKT-DEMO-0001', orderId: 'ord-1', adminId: 'admin-eksu', eventId: 'ev-takeover', categoryId: 'cat-1', status: 'valid', checkedInAt: '', createdAt: '2026-12-20T15:00:00' },
      { id: 'tkt-2', code: 'TKT-DEMO-0002', orderId: 'ord-1', adminId: 'admin-eksu', eventId: 'ev-takeover', categoryId: 'cat-1', status: 'valid', checkedInAt: '', createdAt: '2026-12-20T15:00:00' },
      { id: 'tkt-3', code: 'TKT-DEMO-0003', orderId: 'ord-3', adminId: 'admin-campus', eventId: 'ev-rave', categoryId: 'cat-5', status: 'valid', checkedInAt: '', createdAt: '2026-12-19T19:00:00' },
      { id: 'tkt-4', code: 'TKT-DEMO-0004', orderId: 'ord-3', adminId: 'admin-campus', eventId: 'ev-rave', categoryId: 'cat-5', status: 'used', checkedInAt: '2026-12-19T21:30:00', createdAt: '2026-12-19T19:00:00' },
      { id: 'tkt-5', code: 'TKT-DEMO-0005', orderId: 'ord-3', adminId: 'admin-campus', eventId: 'ev-rave', categoryId: 'cat-5', status: 'valid', checkedInAt: '', createdAt: '2026-12-19T19:00:00' },
    ],
  }
}
