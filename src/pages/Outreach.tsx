// Admin only: trial users who have not paid. Shows when each of the three emails was sent or is scheduled, with preview and manual send.
// The server checks the admin list, so anyone else sees "Admins only".
import { useEffect, useState } from 'react'

type Status = { state: 'sent' | 'scheduled' | 'due' | 'paused' | 'skipped'; at?: string; reason?: string }
type Row = {
  email: string
  name: string
  plan: string
  createdAt: string
  planExpiresAt: string | null
  daysLeft: number | null
  signedInDevices: number
  optOut: boolean
  emails: Record<Template, Status>
}
type Template = 'welcome' | 'checkin' | 'ending'
const ORDER: Template[] = ['welcome', 'checkin', 'ending']
const LABEL: Record<Template, string> = { welcome: 'Welcome', checkin: 'Day-2 check-in', ending: 'Trial ending + credits' }
const when = (d?: string) =>
  d
    ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }) + ' IST'
    : ''
const statusText = (st: Status) =>
  st.state === 'sent'
    ? `Sent ${when(st.at)}`
    : st.state === 'scheduled'
      ? `Scheduled ${when(st.at)}`
      : st.state === 'due'
        ? 'Sending in the next 10 minutes'
        : st.state === 'paused'
          ? `Would send ${when(st.at)} (automation is off)`
          : `Not sending: ${st.reason || ''}`

const base = () => import.meta.env.VITE_AUTH_URL as string
const headers = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('datapro_token') || ''}`,
})
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

export default function Outreach() {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [auto, setAuto] = useState<{ enabled: boolean; startedAt: string | null } | null>(null)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<{ to: string; subject: string; html: string } | null>(null)
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState('')

  const load = async () => {
    try {
      const r = await fetch(`${base()}/api/admin/outreach/users`, { headers: headers() })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Could not load')
      setRows(d.users)
      setAuto(d.settings)
    } catch (e: any) {
      setError(e.message || 'Could not load')
    }
  }
  useEffect(() => {
    void load()
  }, [])

  const call = async (email: string, template: Template, dryRun: boolean) => {
    setBusy(email + template)
    setNote('')
    try {
      const r = await fetch(`${base()}/api/admin/outreach/send`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ email, template, dryRun }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Failed')
      if (dryRun) setPreview({ to: d.to, subject: d.subject, html: d.html })
      else {
        setNote(`Sent "${LABEL[template]}" to ${d.to}.`)
        void load()
      }
    } catch (e: any) {
      setNote(e.message || 'Failed')
    } finally {
      setBusy('')
    }
  }

  const toggleAuto = async () => {
    if (!auto) return
    const next = !auto.enabled
    const msg = next
      ? 'Switch ON automatic emails? From now on, people on an active trial get the welcome, check-in and trial-ending emails by themselves.'
      : 'Switch OFF automatic emails? Nothing will be sent until you switch it on again.'
    if (!window.confirm(msg)) return
    const r = await fetch(`${base()}/api/admin/outreach/settings`, { method: 'POST', headers: headers(), body: JSON.stringify({ enabled: next }) })
    if (r.ok) {
      setNote(next ? 'Automatic emails are ON.' : 'Automatic emails are OFF.')
      void load()
    } else setNote('Could not change the setting')
  }
  const toggleOptOut = async (u: Row) => {
    await fetch(`${base()}/api/admin/outreach/optout`, { method: 'POST', headers: headers(), body: JSON.stringify({ email: u.email, optOut: !u.optOut }) })
    void load()
  }

  const send = (u: Row, t: Template) => {
    if (window.confirm(`Send "${LABEL[t]}" to ${u.email}? This emails a real person and cannot be undone.`)) void call(u.email, t, false)
  }

  const card = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 16 }
  const btn = {
    background: 'rgba(124,58,237,0.25)',
    border: '1px solid #7c3aed',
    color: 'white',
    borderRadius: 8,
    padding: '8px 12px',
    fontSize: '0.85rem',
    fontWeight: 600,
    cursor: 'pointer',
  } as const

  if (error)
    return (
      <div className="p-8" style={{ color: 'white' }}>
        {error === 'Admins only' ? 'This page is for admins only.' : error}
      </div>
    )
  return (
    <div className="p-8 max-w-3xl mx-auto" style={{ display: 'grid', gap: 14 }}>
      <div>
        <h1 style={{ color: 'white', fontSize: '1.6rem', fontWeight: 800, margin: 0 }}>Trial emails</h1>
        <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.88rem' }}>
          Sent from contact@thegodstool.com. Replies come to the same address. Each email goes to each person once.
        </div>
      </div>
      {auto && (
        <div style={{ ...card, display: 'grid', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ color: 'white', fontWeight: 700 }}>
              Automatic sending: {auto.enabled ? 'ON' : 'OFF'}
              {auto.enabled && auto.startedAt ? <span style={{ fontWeight: 400, color: 'rgba(255,255,255,0.55)' }}> since {when(auto.startedAt)}</span> : null}
            </div>
            <button style={auto.enabled ? btn : { ...btn, background: '#7c3aed' }} onClick={toggleAuto}>
              {auto.enabled ? 'Switch off' : 'Switch on'}
            </button>
          </div>
          <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.84rem', lineHeight: 1.55 }}>
            Welcome: about 5 minutes after sign-up (only for people who sign up after you switch on). Check-in: 2 days after sign-up. Trial ending: 3 days
            before the trial ends. The last two go out between 9 am and 7 pm IST. Only people on an active trial with no subscription are emailed.
          </div>
        </div>
      )}
      {note && <div style={{ ...card, color: 'white' }}>{note}</div>}
      {!rows && <div style={{ color: 'rgba(255,255,255,0.6)' }}>Loading…</div>}
      {rows?.length === 0 && <div style={{ color: 'rgba(255,255,255,0.6)' }}>Nobody to show.</div>}
      {rows
        ?.slice()
        .sort((a, b) => Number(b.plan === 'trial') - Number(a.plan === 'trial'))
        .map(u => (
          <div key={u.email} style={{ ...card, opacity: u.plan === 'trial' ? 1 : 0.8 }}>
            <div style={{ color: 'white', fontWeight: 700 }}>{u.email}</div>
            <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.83rem', margin: '2px 0 10px' }}>
              {u.name ? `${u.name} · ` : ''}plan: {u.plan} · joined {day(u.createdAt)}
              {u.daysLeft != null && u.plan === 'trial' ? ` · ${u.daysLeft} trial day${u.daysLeft === 1 ? '' : 's'} left` : ''} · {u.signedInDevices} device
              {u.signedInDevices === 1 ? '' : 's'} signed in
              {u.optOut ? ' · opted out' : ''}
            </div>
            <div style={{ display: 'grid', gap: 8 }}>
              {ORDER.map(t => {
                const st = u.emails[t]
                return (
                  <div key={t} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ minWidth: 150 }}>
                      <div style={{ color: 'white', fontSize: '0.88rem', fontWeight: 600 }}>{LABEL[t]}</div>
                      <div style={{ color: st.state === 'sent' ? '#6ee7b7' : 'rgba(255,255,255,0.55)', fontSize: '0.78rem' }}>{statusText(st)}</div>
                    </div>
                    <button style={btn} onClick={() => call(u.email, t, true)} disabled={!!busy}>
                      Preview
                    </button>
                    {st.state !== 'sent' && !u.optOut && (
                      <button style={{ ...btn, background: '#7c3aed' }} onClick={() => send(u, t)} disabled={!!busy}>
                        Send now
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            <div style={{ marginTop: 10 }}>
              <button style={{ ...btn, background: 'transparent', fontWeight: 500 }} onClick={() => toggleOptOut(u)}>
                {u.optOut ? 'Allow emails again' : 'Do not email this person'}
              </button>
            </div>
          </div>
        ))}
      {preview && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 100000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}
          onClick={() => setPreview(null)}
        >
          <div style={{ background: '#fff', borderRadius: 12, width: 'min(640px,100%)', height: '86vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: '10px 14px', color: '#222', fontSize: '0.85rem', borderBottom: '1px solid #ddd' }}>
              To: {preview.to}<br />Subject: {preview.subject}
            </div>
            <iframe title="Email preview" sandbox="" srcDoc={preview.html} style={{ flex: 1, border: 0 }} />
            <button style={{ ...btn, margin: 10 }} onClick={() => setPreview(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  )
}
