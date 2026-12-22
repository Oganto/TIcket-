import { Link } from 'react-router-dom'
import { CalendarDays, Clock, Download, LogOut, MapPin, Ticket, XCircle } from 'lucide-react'
import { useRef, useState } from 'react'
import { useStore } from '../store'
import { Avatar, Empty, QrImage, StatusPill } from '../components/ui'
import { fmtDateTime, ngn, presentedBy } from '../utils'

export function MyTicketsPage() {
  const { state, currentUser, logout, toast, uploadImage, updateAvatar } = useStore()
  const avatarRef = useRef<HTMLInputElement>(null)
  const [avatarBusy, setAvatarBusy] = useState(false)
  const me = currentUser!
  const orders = state.orders
    .filter((o) => o.customerId === me.id || o.customerEmail.toLowerCase() === me.email.toLowerCase())
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))

  const downloadQr = async (code: string) => {
    try {
      const m = await import('qrcode')
      const url = await m.default.toDataURL(code, { width: 720, margin: 2, color: { dark: '#000000', light: '#ffffff' } })
      const a = document.createElement('a')
      a.href = url
      a.download = `${code}.png`
      a.click()
      toast('QR ticket downloaded.')
    } catch {
      toast('Could not download the QR. Screenshot it instead.', 'error')
    }
  }

  return (
    <div className="mx-auto max-w-3xl py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-4">
            <button type="button" className="rounded-2xl" disabled={avatarBusy}
              aria-label="Change your profile picture" title="Change profile picture"
              onClick={() => avatarRef.current?.click()}>
              <Avatar name={me.displayName} logoUrl={me.logoUrl} size={72} width={96} rounded="xl" />
            </button>
            <input ref={avatarRef} type="file" accept="image/*" className="sr-only" aria-label="Upload profile picture"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                setAvatarBusy(true)
                try {
                  const url = await uploadImage(file, 'avatars')
                  const err = await updateAvatar(url)
                  if (err) toast(err, 'error'); else toast('Profile picture saved.')
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'Upload failed.', 'error')
                } finally { setAvatarBusy(false) }
              }} />
            <div>
              <p className="eyebrow">My account · {me.email}</p>
              <p className="mt-1 text-xs text-[#a1a1aa]">{avatarBusy ? 'Uploading…' : 'Tap your picture to change it.'}</p>
            </div>
          </div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">My Tickets</h1>
          <p className="mt-2 text-[#a1a1aa]">Hi {me.displayName} — your orders and QR tickets live here. Approved tickets are also emailed to you.</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => void logout()}>
          <LogOut size={15} aria-hidden /> Log out
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="mt-8">
          <Empty
            title="No tickets yet"
            body="Browse events, pick your ticket, pay the organiser by bank transfer and upload your screenshot. Once they approve, your QR ticket appears here and in your email."
            action={<Link to="/" className="btn btn-primary"><Ticket size={16} aria-hidden /> Browse events</Link>}
          />
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {orders.map((o) => {
            const ev = state.events.find((e) => e.id === o.eventId)
            const cat = state.categories.find((c) => c.id === o.categoryId)
            const admin = state.admins.find((a) => a.id === o.adminId)
            const tickets = state.tickets.filter((t) => t.orderId === o.id && t.status !== 'void')
            return (
              <section key={o.id} className="card p-6" aria-label={`Order ${o.reference}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-4">
                    {admin && <Avatar name={admin.displayName} logoUrl={admin.logoUrl} size={52} width={80} rounded="xl" />}
                    <div className="min-w-0">
                    <p className="label">Order {o.reference}</p>
                    <h2 className="text-xl font-extrabold text-white">{ev?.title ?? 'Event'}</h2>
                    <p className="mt-1 text-sm text-[#a1a1aa]">
                      {o.quantity} × {cat?.name ?? 'Ticket'} · {ngn(o.total)} · by {presentedBy(admin) || 'Organiser'}
                    </p>
                    {ev && (
                      <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#a1a1aa]">
                        <span className="flex items-center gap-1.5"><CalendarDays size={14} className="text-[#0fbf5f]" aria-hidden /> {fmtDateTime(ev.startsAt)}</span>
                        <span className="flex items-center gap-1.5"><MapPin size={14} className="text-[#0fbf5f]" aria-hidden /> {ev.venue}, {ev.city}</span>
                      </p>
                    )}
                    </div>
                  </div>
                  <StatusPill status={o.status} />
                </div>

                {o.status === 'pending' && (
                  <div className="mt-5 flex gap-3 rounded-2xl bg-[#1a1a1a] p-4 text-sm leading-relaxed text-[#e4e4e7]">
                    <Clock className="mt-0.5 shrink-0 text-[#0fbf5f]" size={18} aria-hidden />
                    <p>Payment screenshot received — by {presentedBy(admin) || 'the organiser'} is verifying your transfer. Once approved, your QR ticket appears here and is emailed to {me.email}.</p>
                  </div>
                )}
                {o.status === 'rejected' && (
                  <div className="mt-5 flex gap-3 rounded-2xl bg-[#1a1a1a] p-4 text-sm leading-relaxed text-white">
                    <XCircle className="mt-0.5 shrink-0" size={18} aria-hidden />
                    <p>This order was rejected{o.rejectReason ? `: ${o.rejectReason}` : '.'} Contact by {presentedBy(admin) || 'the organiser'} if you believe this is a mistake.</p>
                  </div>
                )}
                {o.status === 'approved' && (
                  <div className="mt-6 space-y-4">
                    {tickets.map((t, i) => (
                      <div key={t.id} className="flex flex-col items-center gap-4 rounded-2xl border border-white/10 bg-[#141414] p-5 text-center sm:flex-row sm:text-left">
                        <QrImage value={t.code} size={150} label={`QR ticket ${i + 1} of ${tickets.length}, code ${t.code}`} />
                        <div>
                          <p className="label">Ticket {i + 1} of {tickets.length} · {cat?.name}</p>
                          <p className="font-mono text-lg font-extrabold text-white">{t.code}</p>
                          <p className="mt-1 text-sm text-[#a1a1aa]">{o.customerName}</p>
                          <div className="mt-2"><StatusPill status={t.status} /></div>
                          <p className="mt-2 text-xs text-[#a1a1aa]">
                            {t.status === 'used' ? 'Already checked in — this QR cannot be used again.' : 'Show this QR at the entrance. Each ticket admits one person, once.'}
                          </p>
                          <button className="btn btn-ghost btn-sm mt-3" onClick={() => void downloadQr(t.code)}>
                            <Download size={15} aria-hidden /> Download QR
                          </button>
                        </div>
                      </div>
                    ))}
                    {tickets.length === 0 && <p className="text-sm text-[#a1a1aa]">Approved — tickets are being generated. Refresh in a moment.</p>}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
