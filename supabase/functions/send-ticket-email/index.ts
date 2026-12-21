// send-ticket-email — emails QR ticket(s) to the customer when an organiser
// approves their order. Invoked from the app on approval with { orderId }.
//
// Setup (Supabase Dashboard -> Edge Functions -> Secrets, or `supabase secrets set`):
//   RESEND_API_KEY   Resend API key (https://resend.com) — required to send
//   TICKET_EMAIL_FROM  e.g. "The Takeover <tickets@thetakeover.fun>"
//                      (domain must be verified in Resend; defaults to
//                      Resend's onboarding sender for testing)
// SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY are injected
// automatically by the Edge Functions runtime. The service-role key never
// leaves this function.
//
// Without RESEND_API_KEY the function returns { sent: false,
// reason: 'email_not_configured' } and the app tells the admin the QR is
// still available in the customer's account + order lookup.

import { createClient } from 'jsr:@supabase/supabase-js@2'
import QRCode from 'npm:qrcode@1.5.4'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ sent: false, reason: 'method_not_allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const resendKey = Deno.env.get('RESEND_API_KEY')
  const from = Deno.env.get('TICKET_EMAIL_FROM') ?? 'The Takeover <onboarding@resend.dev>'

  let orderId = ''
  try {
    orderId = (await req.json())?.orderId ?? ''
  } catch { /* handled below */ }
  if (!orderId) return json({ sent: false, reason: 'missing_order_id' }, 400)

  // Caller must be the organiser who owns the order, or the Super Admin.
  const authHeader = req.headers.get('Authorization') ?? ''
  const caller = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } })
  const { data: userData } = await caller.auth.getUser()
  if (!userData?.user) return json({ sent: false, reason: 'unauthenticated' }, 401)

  const admin = createClient(supabaseUrl, serviceKey)
  const [{ data: profile }, { data: order }] = await Promise.all([
    admin.from('profiles').select('id, role, status').eq('id', userData.user.id).maybeSingle(),
    admin.from('orders').select('*').eq('id', orderId).maybeSingle(),
  ])
  if (!order) return json({ sent: false, reason: 'order_not_found' }, 404)
  const isOwner = order.admin_id === userData.user.id
  const isSuper = profile?.role === 'super_admin' && profile?.status === 'active'
  if (!isOwner && !isSuper) return json({ sent: false, reason: 'forbidden' }, 403)
  if (order.status !== 'approved') return json({ sent: false, reason: 'order_not_approved' }, 409)

  if (!resendKey) return json({ sent: false, reason: 'email_not_configured' })

  const [{ data: event }, { data: category }, { data: tickets }] = await Promise.all([
    admin.from('events').select('title, starts_at, venue, city, slug').eq('id', order.event_id).maybeSingle(),
    admin.from('ticket_categories').select('name').eq('id', order.category_id).maybeSingle(),
    admin.from('tickets').select('code, status').eq('order_id', order.id).neq('status', 'void').order('created_at'),
  ])
  if (!tickets?.length) return json({ sent: false, reason: 'no_tickets' }, 409)

  const attachments = []
  for (const t of tickets) {
    const png: Uint8Array = await QRCode.toBuffer(t.code, { width: 720, margin: 2 })
    let binary = ''
    png.forEach((b) => { binary += String.fromCharCode(b) })
    attachments.push({ filename: `${t.code}.png`, content: btoa(binary) })
  }

  const when = event?.starts_at
    ? new Date(event.starts_at).toLocaleString('en-NG', { dateStyle: 'full', timeStyle: 'short' })
    : ''
  const codes = tickets.map((t) => `<li style="font-family:monospace;font-weight:bold">${t.code}</li>`).join('')
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#111">
      <h1 style="font-size:24px">Your ticket${tickets.length > 1 ? 's are' : ' is'} confirmed</h1>
      <p>Hi ${order.customer_name}, your payment was approved. Here ${tickets.length > 1 ? 'are your QR tickets' : 'is your QR ticket'} for:</p>
      <p style="font-size:18px"><strong>${event?.title ?? 'Event'}</strong><br>
      ${when}<br>${event?.venue ?? ''}${event?.city ? `, ${event.city}` : ''}<br>
      ${order.quantity} × ${category?.name ?? 'Ticket'} · Order ${order.reference}</p>
      <p>Ticket code${tickets.length > 1 ? 's' : ''}:</p>
      <ul>${codes}</ul>
      <p>Your QR code${tickets.length > 1 ? 's are' : ' is'} attached as PNG image${tickets.length > 1 ? 's' : ''} — show ${tickets.length > 1 ? 'each one' : 'it'} at the entrance. Each ticket admits one person, once.</p>
      <p>You can also view your tickets anytime at
        <a href="https://thetakeover.fun/my-tickets">thetakeover.fun/my-tickets</a>.</p>
      <p style="color:#666">The Takeover · thetakeover.fun</p>
    </div>`

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [order.customer_email],
      subject: `Your QR ticket${tickets.length > 1 ? 's' : ''} — ${event?.title ?? 'The Takeover'}`,
      html,
      attachments,
    }),
  })
  if (!res.ok) {
    console.error('Resend error', res.status, await res.text())
    return json({ sent: false, reason: 'email_provider_error' }, 502)
  }
  return json({ sent: true, to: order.customer_email, tickets: tickets.length })
})
