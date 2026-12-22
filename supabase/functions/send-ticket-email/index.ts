// send-ticket-email — emails QR ticket(s) to the customer when an organiser
// approves their order. Invoked from the app on approval with { orderId }.
//
// Email providers (first configured provider wins):
//   1. Brevo (preferred, free tier available):
//        BREVO_API_KEY          Brevo transactional API key
//        TICKET_EMAIL_FROM      verified sender, e.g. "tickets@thetakeover.fun"
//                               or "The Takeover <tickets@thetakeover.fun>"
//        TICKET_EMAIL_SENDER_NAME  optional display name (default "The Takeover")
//                               TICKET_EMAIL_FROM_NAME is also accepted.
//   2. Resend fallback (only used when BREVO_API_KEY is not set):
//        RESEND_API_KEY         Resend API key
//        TICKET_EMAIL_FROM      e.g. "The Takeover <tickets@thetakeover.fun>"
//                               (defaults to Resend's onboarding sender)
//
// Set these in Supabase Dashboard -> Edge Functions -> Secrets, or with
// `supabase secrets set`. SUPABASE_URL / SUPABASE_ANON_KEY /
// SUPABASE_SERVICE_ROLE_KEY are injected automatically by the Edge Functions
// runtime. The service-role key never leaves this function.
//
// Without a configured provider the function returns
// { sent: false, reason: 'email_not_configured' } and the app tells the admin
// the QR is still available in the customer's account + order lookup.

import { createClient } from 'jsr:@supabase/supabase-js@2'
import QRCode from 'npm:qrcode@1.5.4'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const escapeHtml = (value: unknown) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

// Accept either "tickets@example.com" or "The Takeover <tickets@example.com>".
const parseSender = (raw: string | undefined, fallbackName: string) => {
  const value = raw?.trim() ?? ''
  const match = value.match(/^(.*?)\s*<\s*([^<>\s]+@[^<>\s]+)\s*>$/)
  if (match) return { name: match[1].replace(/^"|"$/g, '').trim() || fallbackName, email: match[2] }
  if (/^[^\s@]+@[^\s@]+$/.test(value)) return { name: fallbackName, email: value }
  return null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ sent: false, reason: 'method_not_allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const brevoKey = Deno.env.get('BREVO_API_KEY')?.trim()
  const resendKey = Deno.env.get('RESEND_API_KEY')?.trim()
  const senderName =
    Deno.env.get('TICKET_EMAIL_SENDER_NAME')?.trim() ||
    Deno.env.get('TICKET_EMAIL_FROM_NAME')?.trim() ||
    'The Takeover'
  const configuredFrom = Deno.env.get('TICKET_EMAIL_FROM')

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

  // Brevo is preferred. Resend remains a fallback only when Brevo is absent,
  // so a Brevo failure never risks sending the same tickets twice.
  const provider = brevoKey ? 'brevo' : resendKey ? 'resend' : null
  if (!provider) return json({ sent: false, reason: 'email_not_configured' })

  const sender = parseSender(
    configuredFrom ?? (provider === 'resend' ? 'The Takeover <onboarding@resend.dev>' : undefined),
    senderName,
  )
  if (!sender) return json({ sent: false, reason: 'email_sender_not_configured' })

  const [{ data: event }, { data: category }, { data: tickets }, { data: organiser }, { data: organiserProfile }] =
    await Promise.all([
      admin.from('events').select('title, starts_at, venue, city, slug').eq('id', order.event_id).maybeSingle(),
      admin.from('ticket_categories').select('name').eq('id', order.category_id).maybeSingle(),
      admin.from('tickets').select('code, status').eq('order_id', order.id).neq('status', 'void').order('created_at'),
      admin.from('admins').select('brand_name, display_name, logo_url').eq('id', order.admin_id).maybeSingle(),
      admin.from('profiles').select('brand_name, display_name, avatar_url').eq('id', order.admin_id).maybeSingle(),
    ])
  if (!tickets?.length) return json({ sent: false, reason: 'no_tickets' }, 409)

  const attachments = []
  for (const t of tickets) {
    const png: Uint8Array = await QRCode.toBuffer(t.code, { width: 720, margin: 2 })
    let binary = ''
    png.forEach((b) => { binary += String.fromCharCode(b) })
    attachments.push({ filename: `${t.code}.png`, content: btoa(binary) })
  }

  const eventTitle = event?.title ?? 'Event'
  const categoryName = category?.name ?? 'Ticket'
  const brandName = (organiser?.brand_name || organiserProfile?.brand_name || '').trim()
  const organiserName = brandName || (organiser?.display_name || organiserProfile?.display_name || '').trim()
  const byline = organiserName ? `by ${organiserName}` : ''
  const logoUrl = (organiser?.logo_url || organiserProfile?.avatar_url || '').trim()
  const safeLogoUrl = /^https:\/\//i.test(logoUrl) ? logoUrl : ''
  const customerName = String(order.customer_name ?? '').trim()
  const firstName = customerName.split(/\s+/)[0] || 'there'
  const startsAt = event?.starts_at ? new Date(event.starts_at) : null
  const whenDate = startsAt && !isNaN(startsAt.getTime())
    ? startsAt.toLocaleDateString('en-GB', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos',
      })
    : ''
  const whenTime = startsAt && !isNaN(startsAt.getTime())
    ? startsAt.toLocaleTimeString('en-GB', {
        hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos',
      })
    : ''
  const when = [whenDate, whenTime ? `${whenTime} (Africa/Lagos)` : ''].filter(Boolean).join(' · ')
  const venue = [event?.venue, event?.city].filter(Boolean).join(', ')
  const plural = tickets.length > 1
  const subject = `Your ticket${plural ? 's are' : ' is'} confirmed — ${eventTitle}`
  const preheader = `${eventTitle}${whenDate ? ` · ${whenDate}` : ''} — your QR code${plural ? 's are' : ' is'} attached. One QR admits one person, once.`
  const e = escapeHtml

  const detailRow = (label: string, value: string) => value
    ? `<tr>
        <td style="padding:10px 0;border-bottom:1px solid #26262b;font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:#a1a1aa;vertical-align:top;width:34%;">${e(label)}</td>
        <td style="padding:10px 0 10px 16px;border-bottom:1px solid #26262b;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.45;color:#ffffff;vertical-align:top;">${e(value)}</td>
      </tr>`
    : ''

  const stubs = tickets.map((t, i) => `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px;border-collapse:separate;background-color:#111113;border:1px solid #2a2a30;border-radius:16px;">
      <tr>
        <td style="padding:18px 20px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:bold;letter-spacing:1.6px;text-transform:uppercase;color:#0fbf5f;">Ticket ${i + 1} of ${tickets.length} · Admits 1 person</td>
              <td align="right" style="font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:#a1a1aa;">Single use</td>
            </tr>
          </table>
          <div style="margin-top:10px;font-family:'Courier New',Courier,monospace;font-size:24px;font-weight:bold;letter-spacing:1px;color:#ffffff;">${e(t.code)}</div>
          <div style="margin-top:6px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#a1a1aa;">${e(categoryName)} · QR image attached: <span style="color:#ffffff;">${e(t.code)}.png</span></div>
        </td>
      </tr>
      <tr><td style="border-top:2px dashed #2a2a30;padding:12px 20px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#a1a1aa;">Show this QR at the entrance. After the first scan it is marked used and cannot admit anyone else.</td></tr>
    </table>`).join('')

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(subject)}</title></head>
<body style="margin:0;padding:0;background-color:#050505;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${e(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#050505;">
    <tr><td align="center" style="padding:28px 14px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;border-collapse:separate;background-color:#0a0a0c;border:1px solid #26262b;border-radius:20px;overflow:hidden;">
        <tr>
          <td style="padding:24px 28px;border-bottom:1px solid #26262b;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
              <td style="font-family:Arial,Helvetica,sans-serif;">
                <span style="display:inline-block;background-color:#0fbf5f;color:#000000;font-size:13px;font-weight:bold;padding:7px 10px;border-radius:8px;">&#127903;</span>
                <span style="font-size:20px;font-weight:bold;color:#ffffff;vertical-align:middle;">&nbsp;The Takeover</span>
                <div style="margin-top:4px;font-size:12px;color:#a1a1aa;">thetakeover.fun</div>
              </td>
              <td align="right" style="font-family:Arial,Helvetica,sans-serif;">
                <span style="display:inline-block;background-color:#0fbf5f;color:#000000;font-size:11px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;padding:7px 12px;border-radius:999px;">&#10003; Confirmed</span>
              </td>
            </tr></table>
          </td>
        </tr>
        <tr><td style="padding:30px 28px 8px;font-family:Arial,Helvetica,sans-serif;">
          <h1 style="margin:0;font-size:30px;line-height:1.15;color:#ffffff;">You&rsquo;re in, ${e(firstName)}.</h1>
          <p style="margin:14px 0 0;font-size:16px;line-height:1.6;color:#d4d4d8;">Your payment has been approved and your QR ticket${plural ? 's are' : ' is'} ready. Save this email — your QR code${plural ? 's are' : ' is'} attached as PNG image${plural ? 's' : ''}.</p>
          ${safeLogoUrl ? `<div style="margin-top:20px;"><img src="${e(safeLogoUrl)}" alt="${e(organiserName)}" width="140" style="display:block;max-width:140px;height:auto;background-color:#ffffff;border-radius:12px;padding:8px;"></div>` : ''}
          <h2 style="margin:24px 0 0;font-size:24px;line-height:1.25;color:#ffffff;">${e(eventTitle)}</h2>
          ${byline ? `<p style="margin:6px 0 0;font-size:14px;font-weight:bold;color:#0fbf5f;">${e(byline)}</p>` : ''}
        </td></tr>
        <tr><td style="padding:14px 28px 6px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${detailRow('Date & time', when)}
            ${detailRow('Venue', venue)}
            ${detailRow('Ticket', `${order.quantity} × ${categoryName}`)}
            ${detailRow('Order', String(order.reference ?? ''))}
            ${detailRow('Name', customerName)}
          </table>
        </td></tr>
        <tr><td style="padding:22px 28px 4px;font-family:Arial,Helvetica,sans-serif;">
          <h3 style="margin:0 0 14px;font-size:13px;letter-spacing:1.6px;text-transform:uppercase;color:#a1a1aa;">Your QR ticket${plural ? 's' : ''}</h3>
          ${stubs}
        </td></tr>
        <tr><td style="padding:10px 28px 4px;font-family:Arial,Helvetica,sans-serif;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#111113;border:1px solid #2a2a30;border-radius:16px;">
            <tr><td style="padding:18px 20px;">
              <div style="font-size:15px;font-weight:bold;color:#ffffff;">Before you arrive</div>
              <ul style="margin:10px 0 0;padding-left:18px;font-size:14px;line-height:1.65;color:#d4d4d8;">
                <li>Save or screenshot your QR code${plural ? 's' : ''} now, in case network is poor at the gate.</li>
                <li>Arrive early and turn your screen brightness all the way up for scanning.</li>
                <li><strong style="color:#ffffff;">1 QR = 1 person, once.</strong> The first scan wins — after that, the code is flagged as already used.</li>
                <li>Do not share your QR screenshot with anyone. If someone else scans it first, you will not be admitted with the same code.</li>
              </ul>
            </td></tr>
          </table>
        </td></tr>
        <tr><td align="center" style="padding:24px 28px 8px;font-family:Arial,Helvetica,sans-serif;">
          <a href="https://thetakeover.fun/my-tickets" style="display:inline-block;background-color:#0fbf5f;color:#000000;font-size:15px;font-weight:bold;text-decoration:none;padding:14px 28px;border-radius:999px;">View My Tickets</a>
          <p style="margin:14px 0 0;font-size:13px;line-height:1.6;color:#a1a1aa;">You can also open your tickets anytime at <a href="https://thetakeover.fun/my-tickets" style="color:#0fbf5f;">thetakeover.fun/my-tickets</a>.</p>
        </td></tr>
        <tr><td style="padding:22px 28px 28px;border-top:1px solid #26262b;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.65;color:#a1a1aa;">
          Need help with this order? Reply to this email or contact the organiser through <a href="https://thetakeover.fun" style="color:#0fbf5f;">thetakeover.fun</a> and quote order <strong style="color:#ffffff;">${e(order.reference)}</strong>.<br>
          The Takeover · One platform, many independent organisers.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`

  const text = [
    'THE TAKEOVER — TICKET CONFIRMED',
    '',
    `You're in, ${firstName}.`,
    `Your payment has been approved and your QR ticket${plural ? 's are' : ' is'} ready. Your QR code${plural ? 's are' : ' is'} attached as PNG image${plural ? 's' : ''} — save this email.`,
    '',
    eventTitle,
    byline,
    when ? `Date & time: ${when}` : '',
    venue ? `Venue: ${venue}` : '',
    `Ticket: ${order.quantity} x ${categoryName}`,
    `Order: ${order.reference}`,
    customerName ? `Name: ${customerName}` : '',
    '',
    `YOUR QR TICKET${plural ? 'S' : ''}`,
    ...tickets.map((t, i) => `Ticket ${i + 1} of ${tickets.length} (admits 1 person, single use): ${t.code} — QR attached as ${t.code}.png`),
    '',
    'BEFORE YOU ARRIVE',
    `- Save or screenshot your QR code${plural ? 's' : ''} now, in case network is poor at the gate.`,
    '- Arrive early and turn your screen brightness all the way up for scanning.',
    '- 1 QR = 1 person, once. The first scan wins — after that, the code is flagged as already used.',
    '- Do not share your QR screenshot with anyone. If someone else scans it first, you will not be admitted with the same code.',
    '',
    'View your tickets anytime: https://thetakeover.fun/my-tickets',
    '',
    `Need help? Reply to this email or contact the organiser through thetakeover.fun and quote order ${order.reference}.`,
    'The Takeover · thetakeover.fun',
  ].filter((line, index, lines) => line || (index > 0 && lines[index - 1])).join('\n')

  const res = provider === 'brevo'
    ? await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': brevoKey!,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender,
          to: [{ email: order.customer_email, name: order.customer_name || undefined }],
          subject,
          htmlContent: html,
          textContent: text,
          attachment: attachments.map(({ filename, content }) => ({ name: filename, content })),
          tags: ['ticket-qr'],
        }),
      })
    : await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: `${sender.name} <${sender.email}>`,
          to: [order.customer_email],
          subject,
          html,
          text,
          attachments,
        }),
      })

  if (!res.ok) {
    console.error(`${provider} email error`, res.status, await res.text())
    return json({ sent: false, reason: 'email_provider_error', provider }, 502)
  }
  return json({ sent: true, provider, to: order.customer_email, tickets: tickets.length })
})
