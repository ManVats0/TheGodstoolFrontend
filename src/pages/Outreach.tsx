// Admin only: trial users who have not paid, with a preview and a send button for two emails.
// The server checks the admin list, so anyone else sees "Admins only".
import { useEffect, useState } from 'react'

type Row = {
  email: string
  name: string
  plan: string
  createdAt: string
  planExpiresAt: string | null
  daysLeft: number | null
  signedInDevices: number
  sent: { template: string; sentAt: string }[]
}
type Template = 'checkin' | 'ending'
const LABEL: Record<Template, string> = { checkin: 'Trial check-in', ending: 'Trial ending + credits' }

const base = () => import.meta.env.VITE_AUTH_URL as string
const headers = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('datapro_token') || ''}`,
})
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

export default function Outreach() {
  const [rows, setRows] = useState<Row[] | null>(null)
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
        <h1 style={{ color: 'white', fontSize: '1.6rem', fontWeight: 800, margin: 0 }}>Trial outreach</h1>
        <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.88rem' }}>
          People on a trial or the free plan with no subscription. Each email can be sent once per person. Replies go to contact@thegodstool.com.
        </div>
      </div>
      {note && <div style={{ ...card, color: 'white' }}>{note}</div>}
      {!rows && <div style={{ color: 'rgba(255,255,255,0.6)' }}>Loading…</div>}
      {rows?.length === 0 && <div style={{ color: 'rgba(255,255,255,0.6)' }}>Nobody to show.</div>}
      {rows?.map(u => (
        <div key={u.email} style={card}>
          <div style={{ color: 'white', fontWeight: 700 }}>{u.email}</div>
          <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.83rem', margin: '2px 0 10px' }}>
            {u.name ? `${u.name} · ` : ''}plan: {u.plan} · joined {day(u.createdAt)}
            {u.daysLeft != null ? ` · ${u.daysLeft} trial day${u.daysLeft === 1 ? '' : 's'} left` : ''} · {u.signedInDevices} device
            {u.signedInDevices === 1 ? '' : 's'} signed in
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {(['checkin', 'ending'] as Template[]).map(t => {
              const done = u.sent.find(s => s.template === t)
              return (
                <div key={t} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <button style={btn} onClick={() => call(u.email, t, true)} disabled={!!busy}>
                    Preview {LABEL[t]}
                  </button>
                  {done ? (
                    <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}>sent {day(done.sentAt)}</span>
                  ) : (
                    <button style={{ ...btn, background: '#7c3aed' }} onClick={() => send(u, t)} disabled={!!busy}>
                      Send
                    </button>
                  )}
                </div>
              )
            })}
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
