// Your data: download everything we hold, or delete the account. Talks to the Node service.

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

const AUTH = (import.meta.env.VITE_AUTH_URL as string) || ''
const headers = (): Record<string, string> => {
  const t = localStorage.getItem('datapro_token') || ''
  return { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) }
}

type Summary = {
  email: string
  needsPassword: boolean
  hasSubscription: boolean
  credits: number
  blockedByTeam: string[]
}

const card = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }
const input = {
  background: 'rgba(255,255,255,0.05)',
  border: '1px solid rgba(255,255,255,0.15)',
  color: '#fff',
}

export default function AccountData() {
  const [s, setS] = useState<Summary | null>(null)
  const [err, setErr] = useState('')
  const [secret, setSecret] = useState('')
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [open, setOpen] = useState(false)

  useEffect(() => {
    fetch(`${AUTH}/api/account/summary`, { headers: headers() })
      .then(async r => (r.ok ? setS(await r.json()) : setErr('Please sign in to see this page.')))
      .catch(() => setErr('Could not reach the server.'))
  }, [])

  const proof = () => (s?.needsPassword ? { password: secret } : { email: secret })

  async function download() {
    setBusy(true)
    setMsg('')
    try {
      const r = await fetch(`${AUTH}/api/account/export`, { method: 'POST', headers: headers(), body: JSON.stringify(proof()) })
      if (!r.ok) {
        const j = await r.json().catch(() => ({}))
        setMsg(j.error || 'Could not prepare your data.')
      } else {
        const url = URL.createObjectURL(await r.blob())
        const a = document.createElement('a')
        a.href = url
        a.download = 'my-gods-tool-data.json'
        a.click()
        URL.revokeObjectURL(url)
        setMsg('Your file is downloading.')
      }
    } catch {
      setMsg('Could not reach the server.')
    }
    setBusy(false)
  }

  async function remove() {
    setBusy(true)
    setMsg('')
    try {
      const r = await fetch(`${AUTH}/api/account/delete`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ confirm: typed, ...proof() }),
      })
      const j = await r.json().catch(() => ({}))
      if (r.ok) {
        ;['datapro_token', 'datapro_logged_in', 'datapro_plan'].forEach(k => localStorage.removeItem(k))
        window.location.href = 'https://thegodstool.com/?deleted=1'
        return
      }
      setMsg(j.error || 'Could not delete the account.')
    } catch {
      setMsg('Could not reach the server.')
    }
    setBusy(false)
  }

  if (err) return <div className="p-8"><p style={{ color: '#f87171' }}>{err}</p></div>
  if (!s) return <div className="p-8"><p style={{ color: 'rgba(255,255,255,0.4)' }}>Loading…</p></div>

  const proofLabel = s.needsPassword ? 'Your password' : `Type your email (${s.email})`
  const ready = secret.length > 0 && !busy
  return (
    <div className="p-4 sm:p-8 w-full max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Your data</h1>
        <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.5)' }}>
          Signed in as {s.email}. You can take a copy of your data or delete your account here. No email needed.
        </p>
      </div>

      <div className="rounded-xl p-5" style={card}>
        <label className="text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>
          {proofLabel}, so we know it is you
        </label>
        <input
          type={s.needsPassword ? 'password' : 'text'}
          value={secret}
          onChange={e => setSecret(e.target.value)}
          autoComplete={s.needsPassword ? 'current-password' : 'off'}
          className="w-full mt-1 rounded-lg px-3 py-2 text-sm"
          style={input}
        />
      </div>

      <div className="rounded-xl p-5" style={card}>
        <h2 className="text-white font-bold">Download my data</h2>
        <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.5)' }}>
          One file with your account, payments, data source settings, pipelines and activity log. Saved passwords for
          your databases are left out. The rows inside your own databases and files are not copied. They are yours and
          stay where they are.
        </p>
        <button
          onClick={download}
          disabled={!ready}
          className="mt-3 px-4 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-40"
          style={{ background: 'linear-gradient(135deg, #7c3aed, #2563eb)' }}
        >
          Download my data
        </button>
      </div>

      <div className="rounded-xl p-5" style={{ ...card, border: '1px solid rgba(248,113,113,0.35)' }}>
        <h2 className="font-bold" style={{ color: '#f87171' }}>Delete my account</h2>
        <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.55)' }}>
          This cannot be undone. We remove your sign-in, workspace, data sources, uploaded files, pipelines, saved
          analysis, activity log and credit history.
        </p>
        <ul className="text-sm mt-2 space-y-1 list-disc pl-5" style={{ color: 'rgba(255,255,255,0.55)' }}>
          {s.hasSubscription && <li>Your subscription is cancelled first, so you are not charged again.</li>}
          {s.credits > 0 && <li>Your {s.credits.toLocaleString('en-IN')} unused credits are lost.</li>}
          <li>
            We keep payment receipts, without your name, because tax and accounting law needs them. Our{' '}
            <a href="/privacy.html" className="underline">privacy policy</a> says more.
          </li>
          <li>Teams you only belong to keep their own data. You just leave them.</li>
        </ul>
        {s.blockedByTeam.length > 0 && (
          <p className="text-sm mt-3" style={{ color: '#fbbf24' }}>
            You own a team workspace with other people in it ({s.blockedByTeam.join(', ')}). Remove them or hand the
            workspace over first, in <Link to="/team" className="underline">Team</Link>.
          </p>
        )}
        {!open ? (
          <button
            onClick={() => setOpen(true)}
            disabled={s.blockedByTeam.length > 0}
            className="mt-3 px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-40"
            style={{ border: '1px solid rgba(248,113,113,0.6)', color: '#f87171' }}
          >
            I want to delete my account
          </button>
        ) : (
          <div className="mt-3">
            <label className="text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>
              Type DELETE to confirm
            </label>
            <input
              value={typed}
              onChange={e => setTyped(e.target.value)}
              className="w-full mt-1 rounded-lg px-3 py-2 text-sm"
              style={input}
            />
            <button
              onClick={remove}
              disabled={!ready || typed !== 'DELETE'}
              className="mt-3 px-4 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-40"
              style={{ background: '#dc2626' }}
            >
              {busy ? 'Deleting…' : 'Delete my account for good'}
            </button>
          </div>
        )}
      </div>
      {msg && <p className="text-sm" style={{ color: msg.startsWith('Your file') ? '#34d399' : '#f87171' }}>{msg}</p>}
    </div>
  )
}
