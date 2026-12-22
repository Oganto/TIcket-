import { useEffect, useRef, useState } from 'react'
import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser'
import { AlertTriangle, Camera, CameraOff, CheckCircle2, Keyboard, ScanLine, XCircle } from 'lucide-react'
import { useStore } from '../store'
import type { CheckInResult } from '../types'
import { Field } from '../components/ui'
import { fmtDateTime } from '../utils'

export default function Scanner({ adminId }: { adminId: string }) {
  const { state, checkIn, toast } = useStore()
  const videoRef = useRef<HTMLVideoElement>(null)
  const controlsRef = useRef<IScannerControls | null>(null)
  const busyRef = useRef(false)
  const [scanning, setScanning] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [manual, setManual] = useState('')
  const [eventId, setEventId] = useState('')
  const [result, setResult] = useState<CheckInResult | null>(null)
  const myEvents = state.events.filter((e) => e.adminId === adminId)

  const stop = () => {
    controlsRef.current?.stop()
    controlsRef.current = null
    setScanning(false)
  }

  useEffect(() => stop, [])

  const validate = async (code: string) => {
    if (busyRef.current) return
    busyRef.current = true
    try {
      const res = await checkIn(code, { adminId, eventId: eventId || undefined })
      setResult(res)
      if (res.kind === 'valid') {
        toast('Valid — admit 1 person.')
        if (navigator.vibrate) navigator.vibrate(150)
      } else if (res.kind === 'already_used') {
        toast('ALREADY USED — do not admit.', 'error')
        // Long, unmistakable buzz for a duplicate QR at the gate.
        if (navigator.vibrate) navigator.vibrate([300, 100, 300, 100, 300])
      } else {
        toast(res.message, 'error')
        if (navigator.vibrate) navigator.vibrate([80, 60, 80])
      }
    } finally {
      // Brief lock so one QR in frame is not validated repeatedly.
      setTimeout(() => { busyRef.current = false }, 1600)
    }
  }

  const start = async () => {
    setCameraError('')
    setResult(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera is not available in this browser. Use manual code entry below.')
      return
    }
    try {
      const reader = new BrowserQRCodeReader()
      setScanning(true)
      controlsRef.current = await reader.decodeFromVideoDevice(undefined, videoRef.current!, (res) => {
        if (res) void validate(res.getText())
      })
    } catch (e) {
      setScanning(false)
      setCameraError(
        e instanceof Error && /permission|notallowed/i.test(e.name + e.message)
          ? 'Camera permission was denied. Allow camera access in your browser settings, or use manual code entry below.'
          : 'Could not start the camera on this device. Use manual code entry below.',
      )
    }
  }

  const resultStyle = result?.kind === 'valid'
    ? 'bg-[rgba(15,191,95,.16)] text-white border-[#0fbf5f]'
    : result?.kind === 'already_used'
      ? 'bg-[#450a0a] text-white border-[#ef4444] shadow-[0_0_0_2px_rgba(239,68,68,.45)]'
      : result?.kind === 'unpaid'
        ? 'bg-[#1a1a1a] text-[#e4e4e7] border-white/20'
        : 'bg-[rgba(248,113,113,.12)] text-white border-[rgba(248,113,113,.45)]'
  const resultHeading = result?.kind === 'valid'
    ? 'ADMIT 1 PERSON'
    : result?.kind === 'already_used'
      ? 'ALREADY USED — DO NOT ADMIT'
      : result?.kind.replace('_', ' ')

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="card p-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><ScanLine className="text-white" aria-hidden /> Camera scanner</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#a1a1aa]">
          Point the camera at a customer’s QR ticket. Valid tickets are marked used immediately and can never be admitted twice.
        </p>
        <div className="mt-4">
          <Field label="Restrict to event (optional)">
            <select className="input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              <option value="">Any of my events</option>
              {myEvents.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
            </select>
          </Field>
        </div>
        <div className="relative mt-4 overflow-hidden rounded-2xl border border-white/10 bg-black">
          <video ref={videoRef} className="aspect-[4/3] w-full object-cover" muted playsInline aria-label="Camera preview for QR scanning" />
          {!scanning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-white">
              <CameraOff size={34} aria-hidden />
              <p className="text-sm font-semibold">Camera is off</p>
            </div>
          )}
          {scanning && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
              <div className="h-52 w-52 rounded-2xl border-2 border-[#0fbf5f] shadow-[0_0_0_999px_rgba(0,0,0,.25)]" />
            </div>
          )}
        </div>
        {cameraError && <p className="mt-3 rounded-2xl bg-[#1a1a1a] px-4 py-3 text-sm font-semibold text-white" role="alert">{cameraError}</p>}
        {scanning ? (
          <button className="btn btn-danger mt-4 w-full" onClick={stop}><CameraOff size={16} aria-hidden /> Stop camera</button>
        ) : (
          <button className="btn btn-primary mt-4 w-full" onClick={() => void start()}><Camera size={16} aria-hidden /> Start camera</button>
        )}
      </section>

      <section className="space-y-5">
        <form
          className="card p-6"
          onSubmit={(e) => { e.preventDefault(); void validate(manual); setManual('') }}
        >
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><Keyboard className="text-white" aria-hidden /> Manual code entry</h2>
          <p className="mt-1.5 text-sm text-[#a1a1aa]">No camera, cracked screen, dead battery — type the ticket code printed under the QR.</p>
          <div className="mt-4">
            <Field label="Ticket code">
              <input className="input font-mono uppercase" value={manual} onChange={(e) => setManual(e.target.value)}
                placeholder="TKT-XXXX-XXXX" required autoComplete="off" />
            </Field>
          </div>
          <button className="btn btn-primary mt-4 w-full">Validate & check in</button>
        </form>

        {result && (
          <div className={`card border-2 p-6 ${resultStyle}`} role="alert" aria-live="assertive">
            <div className="flex items-start gap-3">
              {result.kind === 'valid'
                ? <CheckCircle2 size={34} aria-hidden className="shrink-0 text-[#0fbf5f]" />
                : result.kind === 'already_used'
                  ? <AlertTriangle size={34} aria-hidden className="shrink-0 text-[#ef4444]" />
                  : <XCircle size={30} aria-hidden className="shrink-0" />}
              <div className="min-w-0">
                <h3 className={`font-extrabold ${result.kind === 'valid' || result.kind === 'already_used' ? 'text-2xl tracking-tight' : 'text-xl capitalize'}`}>{resultHeading}</h3>
                <p className="mt-1 leading-relaxed">{result.message}</p>
                {'ticket' in result && result.ticket && (
                  <p className="mt-3 font-mono text-base font-bold tracking-wide">{result.ticket.code}</p>
                )}
                {'details' in result && result.details && (
                  <dl className="mt-3 space-y-1 text-sm">
                    {result.details.eventTitle && <div className="flex gap-2"><dt className="shrink-0 font-semibold opacity-70">Event</dt><dd className="font-bold">{result.details.eventTitle}</dd></div>}
                    {result.details.categoryName && <div className="flex gap-2"><dt className="shrink-0 font-semibold opacity-70">Ticket</dt><dd className="font-bold">{result.details.categoryName}</dd></div>}
                    {result.details.customerName && <div className="flex gap-2"><dt className="shrink-0 font-semibold opacity-70">Customer</dt><dd className="font-bold">{result.details.customerName}</dd></div>}
                    {result.kind === 'already_used' && result.details.checkedInAt && (
                      <div className="flex gap-2"><dt className="shrink-0 font-semibold opacity-70">First checked in</dt><dd className="font-bold">{fmtDateTime(result.details.checkedInAt)}</dd></div>
                    )}
                  </dl>
                )}
                {result.kind === 'already_used' && (
                  <p className="mt-3 rounded-xl bg-[#ef4444] px-3 py-2 text-sm font-extrabold text-white">
                    Duplicate QR — one code admits one person, once. The first scan already entered.
                  </p>
                )}
                {result.kind === 'valid' && (
                  <p className="mt-3 rounded-xl bg-[#0fbf5f] px-3 py-2 text-sm font-extrabold text-black">
                    This QR is now used. It cannot admit anyone else.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <section className="card p-6">
          <h2 className="text-lg font-extrabold">What the scanner checks</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#a1a1aa]">
            <li>The ticket exists and belongs to you (tenant isolation).</li>
            <li>It is for the selected event, if you restricted scanning.</li>
            <li>Its order was approved as paid — pending orders have no valid ticket.</li>
            <li>It has not already been used. First scan wins, every time.</li>
          </ul>
        </section>
      </section>
    </div>
  )
}
