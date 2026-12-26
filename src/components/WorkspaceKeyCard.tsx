import { useEffect, useState } from 'react'
import { API_BASE } from '../config'

type KeyStatus = {
  activeVersion: number | null
  loginsSaved: number
  onActiveKey: number
  onOlderKey: number
  onMasterKeyOnly: number
}

const authHeaders = (): Record<string, string> => {
  const t = localStorage.getItem('datapro_token')
  return t ? { Authorization: `Bearer ${t}` } : {}
}

/** Shows which key locks this workspace's saved logins. The owner can move everything to a fresh key. */
export default function WorkspaceKeyCard({ isOwner }: { isOwner: boolean }) {
  const [s, setS] = useState<KeyStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const load = async () => {
    try {
      const r = await fetch(`${API_BASE}/api/org/keys`, { credentials: 'include', headers: authHeaders() })
      if (r.ok) setS(await r.json())
    } catch {
      /* the card simply stays hidden */
    }
  }
  useEffect(() => {
    load()
  }, [])

  const rotate = async () => {
    if (!window.confirm('Make a new key and re-lock every saved login with it? Your sources keep working. This takes a few seconds.')) return
    setBusy(true)
    setMsg('')
    try {
      const r = await fetch(`${API_BASE}/api/org/keys/rotate`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ confirm: true }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) setMsg(j.error || 'The key could not be changed. Nothing was lost. Try again.')
      else if (j.failed?.length) setMsg(`${j.reLocked} logins moved to the new key. ${j.failed.length} could not move and still use the old key, which was kept. Try again in a minute.`)
      else setMsg(`Done. ${j.reLocked} saved login${j.reLocked === 1 ? '' : 's'} now use key ${j.newVersion}.`)
      await load()
    } catch {
      setMsg('Could not reach the server.')
    }
    setBusy(false)
  }

  if (!s) return null
  return (
    <div className="mb-6 p-5 rounded-2xl" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)' }}>
      <div className="text-white font-semibold mb-1">Workspace key</div>
      <p className="text-sm mb-3" style={{ color: 'rgba(255,255,255,0.55)' }}>
        Saved logins to your databases are locked with a key that belongs only to this workspace.
        {s.activeVersion ? ` Current key: ${s.activeVersion}.` : ' A key is made when you save your first login.'}{' '}
        {s.loginsSaved} saved login{s.loginsSaved === 1 ? '' : 's'}: {s.onActiveKey} on the current key
        {s.onOlderKey + s.onMasterKeyOnly > 0 ? `, ${s.onOlderKey + s.onMasterKeyOnly} on an older lock` : ''}.
      </p>
      <p className="text-xs mb-3" style={{ color: 'rgba(255,255,255,0.4)' }}>
        This is not end-to-end encryption: our servers read your data while a job runs. A master key still protects the workspace keys.
      </p>
      {isOwner && (
        <button
          onClick={rotate}
          disabled={busy}
          className="px-3 py-2 rounded-xl text-sm font-semibold"
          style={{ background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.3)', color: '#a78bfa' }}
        >
          {busy ? 'Changing…' : 'Change the key'}
        </button>
      )}
      {msg && <div className="text-sm mt-3" style={{ color: 'rgba(255,255,255,0.75)' }}>{msg}</div>}
    </div>
  )
}
