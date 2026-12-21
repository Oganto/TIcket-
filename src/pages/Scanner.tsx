import { useEffect, useRef, useState } from 'react'
import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser'
import { Camera, CameraOff, CheckCircle2, Keyboard, ScanLine, XCircle } from 'lucide-react'
import { useStore } from '../store'
import type { CheckInResult } from '../types'
import { Field } from '../components/ui'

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
        toast('Valid ticket — checked in.')
        if (navigator.vibrate) navigator.vibrate(120)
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
    ? 'bg-[rgba(15,191,95,.14)] text-white border-[rgba(15,191,95,.5)]'
    : result?.kind === 'already_used' || result?.kind === 'unpaid'
      ? 'bg-[#1a1a1a] text-[#e4e4e7] border-white/20'
      : 'bg-[rgba(248,113,113,.12)] text-white border-[rgba(248,113,113,.45)]'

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
          <p className="mt-3 text-xs text-[#a1a1aa]">Demo: try <code className="font-mono font-bold">TKT-DEMO-0001</code> as EKSUbro (valid), then scan it again to see “already used”.</p>
        </form>

        {result && (
          <div className={`card border p-6 ${resultStyle}`} role="status" aria-live="polite">
            <div className="flex items-start gap-3">
              {result.kind === 'valid'
                ? <CheckCircle2 size={30} aria-hidden className="shrink-0" />
                : <XCircle size={30} aria-hidden className="shrink-0" />}
              <div>
                <h3 className="text-xl font-extrabold capitalize">{result.kind.replace('_', ' ')}</h3>
                <p className="mt-1 leading-relaxed">{result.message}</p>
                {'ticket' in result && result.ticket && (
                  <p className="mt-2 font-mono text-sm font-bold">{result.ticket.code}</p>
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
