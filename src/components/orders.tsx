import { useState } from 'react'
import { Check, Eye, ImageOff, Mail, X } from 'lucide-react'
import { useStore } from '../store'
import type { Order } from '../types'
import { fmtDateTime, ngn, presentedBy } from '../utils'
import { Avatar, Empty, Field, Modal, StatusPill } from './ui'

export function OrdersTable({ orders, showAdmin = false }: { orders: Order[]; showAdmin?: boolean }) {
  const { state, approveOrder, resendTicketEmail, rejectOrder, toast, confirm } = useStore()
  const [proof, setProof] = useState<Order | null>(null)
  const [rejecting, setRejecting] = useState<Order | null>(null)
  const [reason, setReason] = useState('')
  const [busyId, setBusyId] = useState('')

  if (orders.length === 0) {
    return <Empty title="No orders yet" body="Orders appear here as soon as customers check out and upload payment proof." />
  }

  const approve = async (o: Order) => {
    const ok = await confirm('Approve this order?', `Confirm you received ${ngn(o.total)} from ${o.customerName}. ${o.quantity} unique QR ticket${o.quantity > 1 ? 's' : ''} will be generated and emailed to ${o.customerEmail}.`, 'Approve & issue tickets')
    if (!ok) return
    setBusyId(o.id)
    try {
      const { emailNote } = await approveOrder(o.id)
      toast(`Order ${o.reference} approved — QR tickets issued. ${emailNote}`)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Approval failed.', 'error')
    } finally { setBusyId('') }
  }

  const resend = async (o: Order) => {
    setBusyId(o.id)
    try {
      const { emailed, emailNote } = await resendTicketEmail(o.id)
      toast(emailNote, emailed ? 'success' : 'error')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not resend QR email.', 'error')
    } finally { setBusyId('') }
  }

  const reject = async () => {
    if (!rejecting) return
    setBusyId(rejecting.id)
    try {
      await rejectOrder(rejecting.id, reason.trim() || 'Payment could not be verified.')
      toast(`Order ${rejecting.reference} rejected.`, 'info')
      setRejecting(null)
      setReason('')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Rejection failed.', 'error')
    } finally { setBusyId('') }
  }

  return (
    <>
      <div className="card table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Reference</th><th>Customer</th><th>Event</th>
              {showAdmin && <th>Organiser</th>}
              <th>Tickets</th><th>Total</th><th>Status</th><th>Proof</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => {
              const ev = state.events.find((e) => e.id === o.eventId)
              const cat = state.categories.find((c) => c.id === o.categoryId)
              const admin = state.admins.find((a) => a.id === o.adminId)
              return (
                <tr key={o.id}>
                  <td>
                    <span className="font-mono font-bold">{o.reference}</span>
                    <span className="block text-xs text-[#a1a1aa]">{fmtDateTime(o.createdAt)}</span>
                  </td>
                  <td>
                    <span className="font-semibold">{o.customerName}</span>
                    <span className="block text-xs text-[#a1a1aa]">{o.customerEmail}</span>
                    <span className="block text-xs text-[#a1a1aa]">{o.customerPhone}</span>
                  </td>
                  <td>{ev?.title ?? '—'}</td>
                  {showAdmin && (
                    <td>{admin ? (
                      <span className="flex items-center gap-2">
                        <Avatar name={admin.displayName} logoUrl={admin.logoUrl} size={42} width={64} rounded="xl" />
                        <span>by {presentedBy(admin)}</span>
                      </span>
                    ) : '—'}</td>
                  )}
                  <td>{o.quantity} × {cat?.name ?? 'Ticket'}</td>
                  <td className="font-bold">{ngn(o.total)}</td>
                  <td>
                    <StatusPill status={o.status} />
                    {o.status === 'rejected' && o.rejectReason && (
                      <span className="mt-1 block max-w-[180px] text-xs text-white">{o.rejectReason}</span>
                    )}
                  </td>
                  <td>
                    {o.proofUrl ? (
                      <button className="btn btn-ghost btn-sm" onClick={() => setProof(o)}>
                        <Eye size={15} aria-hidden /> View
                      </button>
                    ) : (
                      <span className="flex items-center gap-1 text-xs font-semibold text-[#a1a1aa]"><ImageOff size={14} aria-hidden /> None</span>
                    )}
                  </td>
                  <td>
                    {o.status === 'pending' ? (
                      <div className="flex gap-2">
                        <button className="btn btn-primary btn-sm" disabled={busyId === o.id} onClick={() => void approve(o)}>
                          <Check size={15} aria-hidden /> Approve
                        </button>
                        <button className="btn btn-danger btn-sm" disabled={busyId === o.id} onClick={() => setRejecting(o)}>
                          <X size={15} aria-hidden /> Reject
                        </button>
                      </div>
                    ) : o.status === 'approved' ? (
                      <div className="flex flex-wrap gap-2">
                        <button className="btn btn-ghost btn-sm" disabled={busyId === o.id} onClick={() => void resend(o)}>
                          <Mail size={15} aria-hidden /> Resend QR email
                        </button>
                        <button className="btn btn-danger btn-sm" disabled={busyId === o.id} onClick={() => setRejecting(o)}>Void / reject</button>
                      </div>
                    ) : (
                      <button className="btn btn-ghost btn-sm" disabled={busyId === o.id} onClick={() => void approve(o)}>Approve instead</button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {proof && (
        <Modal title={`Payment proof · ${proof.reference}`} onClose={() => setProof(null)} wide>
          <p className="mb-3 text-sm text-[#a1a1aa]">
            {proof.customerName} · {ngn(proof.total)} · {fmtDateTime(proof.createdAt)}. Check the amount, account name and date match before approving.
          </p>
          <a href={proof.proofUrl} target="_blank" rel="noreferrer" className="block" title="Open receipt full size">
            <img src={proof.proofUrl} alt={`Payment receipt for order ${proof.reference} — tap to open full size`} className="max-h-[65vh] w-full rounded-2xl border border-white/10 object-contain" />
          </a>
          <p className="mt-2 text-center text-xs text-[#a1a1aa]">Tap the receipt to open it full size in a new tab.</p>
          {proof.status === 'pending' && (
            <div className="mt-4 flex gap-3">
              <button className="btn btn-primary flex-1" onClick={() => { const o = proof; setProof(null); void approve(o) }}>
                <Check size={16} aria-hidden /> Approve & issue tickets
              </button>
              <button className="btn btn-danger flex-1" onClick={() => { setRejecting(proof); setProof(null) }}>
                <X size={16} aria-hidden /> Reject
              </button>
            </div>
          )}
        </Modal>
      )}

      {rejecting && (
        <Modal title={`Reject order ${rejecting.reference}?`} onClose={() => setRejecting(null)}>
          <p className="text-sm leading-relaxed text-[#a1a1aa]">
            The customer will see this reason on their order lookup page. Any QR tickets already issued for this order will be voided.
          </p>
          <div className="mt-4">
            <Field label="Reason">
              <textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Transfer amount did not match the order total." />
            </Field>
          </div>
          <div className="mt-5 flex gap-3">
            <button className="btn btn-ghost flex-1" onClick={() => setRejecting(null)}>Cancel</button>
            <button className="btn btn-danger flex-1" disabled={busyId === rejecting.id} onClick={() => void reject()}>Reject order</button>
          </div>
        </Modal>
      )}
    </>
  )
}

export function RevenueBars({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  if (data.length === 0) return <p className="text-sm text-[#a1a1aa]">No approved sales yet.</p>
  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.label}>
          <div className="mb-1 flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-semibold">{d.label}</span>
            <span className="shrink-0 font-bold">{ngn(d.value)}</span>
          </div>
          <div className="bar-track" role="img" aria-label={`${d.label}: ${ngn(d.value)}`}>
            <div className="bar-fill" style={{ width: `${Math.round((d.value / max) * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}
