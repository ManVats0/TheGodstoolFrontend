// PhoneAuth: mobile number pieces for sign-up and sign-in.
// - PhoneVerifyField: sign-up. Enter number, get a code by SMS, confirm. Gives the parent a proof to send with /api/register.
// - PhoneLogin: sign in with number + code. Same account as email sign-in, never a new one.
// - AddPhoneModal: for people who signed up with Google and have no number yet.
import { useState, useEffect } from 'react'

const API = () => import.meta.env.VITE_AUTH_URL

const COUNTRIES = [
  ['+91', 'India'],
  ['+1', 'US / Canada'],
  ['+44', 'UK'],
  ['+61', 'Australia'],
  ['+971', 'UAE'],
  ['+65', 'Singapore'],
  ['+49', 'Germany'],
  ['+33', 'France'],
  ['+92', 'Pakistan'],
  ['+880', 'Bangladesh'],
  ['+94', 'Sri Lanka'],
  ['+977', 'Nepal'],
  ['+27', 'South Africa'],
  ['+234', 'Nigeria'],
  ['+55', 'Brazil'],
  ['+', 'Other (type full number)'],
]

const mono = { fontFamily: 'monospace', fontSize: '0.78rem' } as const
const linkStyle = { color: '#38bdf8', cursor: 'pointer', textDecoration: 'underline', ...mono } as const

async function post(path: string, body: any, token?: string) {
  const res = await fetch(`${API()}/api/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data }
}

// Number box with a country-code picker. Returns the full number like "+919876543210" to the parent.
function NumberBox({
  value,
  onChange,
  disabled,
}: {
  value: string
  onChange: (v: string) => void
  disabled?: boolean
}) {
  const [cc, setCc] = useState('+91')
  const [local, setLocal] = useState('')
  const update = (nextCc: string, nextLocal: string) => {
    const digits = nextLocal.replace(/[^\d+]/g, '')
    onChange(
      nextCc === '+'
        ? digits.startsWith('+')
          ? digits
          : '+' + digits
        : nextCc + digits.replace(/^0+/, '').replace(/\+/g, '')
    )
  }
  return (
    <div style={{ display: 'flex', gap: '8px' }}>
      <select
        className="auth-input"
        style={{ width: '38%', minWidth: 0 }}
        value={cc}
        disabled={disabled}
        onChange={e => {
          setCc(e.target.value)
          update(e.target.value, local)
        }}
        aria-label="Country code"
      >
        {COUNTRIES.map(([code, name]) => (
          <option key={name} value={code}>
            {code === '+' ? name : `${name} ${code}`}
          </option>
        ))}
      </select>
      <input
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        className="auth-input"
        style={{ flex: 1, minWidth: 0 }}
        placeholder={cc === '+' ? '+countrycode number' : 'Mobile number'}
        value={local}
        disabled={disabled}
        onChange={e => {
          setLocal(e.target.value)
          update(cc, e.target.value)
        }}
        data-full={value}
      />
    </div>
  )
}

// Shared "send code then confirm" box. `purpose` decides the server rules.
function CodeFlow({
  purpose,
  token,
  verifyPath,
  onDone,
  buttonLabel,
  sendLabel = 'Send code',
}: {
  purpose: 'register' | 'login' | 'add'
  token?: string
  verifyPath: string
  onDone: (data: any, phone: string, code: string) => Promise<string | void> | string | void
  buttonLabel: string
  sendLabel?: string
}) {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown(cooldown - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const send = async () => {
    setErr('')
    setBusy(true)
    try {
      const r = await post('phone/send', { phone, purpose }, token)
      if (!r.ok) return setErr(r.data.error || 'Could not send the code')
      setSent(true)
      setCooldown(45)
    } catch {
      setErr('Cannot connect to server.')
    } finally {
      setBusy(false)
    }
  }

  const confirm = async () => {
    setErr('')
    setBusy(true)
    try {
      if (verifyPath === 'login-phone') {
        const e = await onDone(null, phone, code)
        if (e) setErr(e)
        return
      }
      const r = await post(verifyPath, { phone, code }, token)
      if (!r.ok) return setErr(r.data.error || 'Wrong or expired code')
      const e = await onDone(r.data, phone, code)
      if (e) setErr(e)
    } catch {
      setErr('Cannot connect to server.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <NumberBox value={phone} onChange={setPhone} disabled={sent} />
      {!sent ? (
        <button type="button" className="auth-btn-primary" onClick={send} disabled={busy || phone.length < 8}>
          {busy ? <span className="btn-spinner" /> : sendLabel}
        </button>
      ) : (
        <>
          <input
            className="auth-input"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="6-digit code from SMS"
            value={code}
            onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
            onKeyDown={e => e.key === 'Enter' && code.length === 6 && confirm()}
          />
          <button type="button" className="auth-btn-primary" onClick={confirm} disabled={busy || code.length !== 6}>
            {busy ? <span className="btn-spinner" /> : buttonLabel}
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span
              style={{ ...linkStyle, opacity: cooldown > 0 ? 0.4 : 1, pointerEvents: cooldown > 0 ? 'none' : 'auto' }}
              onClick={send}
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </span>
            <span
              style={linkStyle}
              onClick={() => {
                setSent(false)
                setCode('')
                setErr('')
              }}
            >
              Change number
            </span>
          </div>
        </>
      )}
      {err && (
        <div
          style={{
            background: 'rgba(220,38,38,0.1)',
            border: '1px solid rgba(220,38,38,0.25)',
            borderRadius: '6px',
            padding: '10px 14px',
            color: '#fca5a5',
            fontSize: '0.82rem',
            fontFamily: 'monospace',
          }}
        >
          {err}
        </div>
      )}
    </div>
  )
}

// Sign-up: shows a green tick once the number is confirmed.
export function PhoneVerifyField({ onProof }: { onProof: (proof: string, phone: string) => void }) {
  const [done, setDone] = useState('')
  if (done)
    return (
      <div style={{ color: '#86efac', ...mono, padding: '6px 2px' }}>
        ✓ Mobile number verified: {done}{' '}
        <span
          style={linkStyle}
          onClick={() => {
            setDone('')
            onProof('', '')
          }}
        >
          change
        </span>
      </div>
    )
  return (
    <div>
      <div style={{ color: '#94a3b8', ...mono, marginBottom: '6px' }}>Mobile number (we send a code to confirm it)</div>
      <CodeFlow
        purpose="register"
        verifyPath="phone/verify"
        sendLabel="Send code"
        buttonLabel="Verify number"
        onDone={(data, phone) => {
          setDone(phone)
          onProof(data.phoneProof, phone)
        }}
      />
    </div>
  )
}

// Sign in with mobile + code. onSignedIn gets the server reply (token, email).
export function PhoneLogin({
  onSignedIn,
  onBack,
}: {
  onSignedIn: (data: any) => Promise<void> | void
  onBack: () => void
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ color: '#94a3b8', ...mono }}>
        Sign in with the mobile number saved on your account. It opens the same account as your email.
      </div>
      <CodeFlow
        purpose="login"
        verifyPath="login-phone"
        buttonLabel="SIGN IN"
        onDone={async (_d, phone, code) => {
          let r = await post('login-phone', { phone, code })
          if (r.status === 429) r = await post('login-phone', { phone, code, forceLogout: true })
          if (!r.ok) return r.data.error || 'Sign in failed'
          await onSignedIn(r.data)
        }}
      />
      <div style={{ textAlign: 'center' }}>
        <span style={linkStyle} onClick={onBack}>
          Use email and password instead
        </span>
      </div>
    </div>
  )
}

// Asks for a number (Google sign-ups, or anyone adding one). The code goes to the NEW number.
export function AddPhoneModal({ token, onClose }: { token: string; onClose: () => void }) {
  const [saved, setSaved] = useState(false)
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.7)',
        zIndex: 2000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '400px',
          background: '#0b0a17',
          border: '1px solid rgba(99,179,237,0.2)',
          borderRadius: '12px',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div style={{ color: '#e2e8f0', fontWeight: 700 }}>
          {saved ? 'Mobile number saved' : 'Add your mobile number'}
        </div>
        {saved ? (
          <>
            <div style={{ color: '#94a3b8', ...mono }}>You can now also sign in with this number and a code.</div>
            <button className="auth-btn-primary" onClick={onClose}>
              DONE
            </button>
          </>
        ) : (
          <>
            <div style={{ color: '#94a3b8', ...mono }}>
              We use it to keep your account safe and let you sign in with a code. Your account and plan stay exactly
              the same.
            </div>
            <CodeFlow
              purpose="add"
              token={token}
              verifyPath="phone/add-verify"
              buttonLabel="Save number"
              onDone={() => setSaved(true)}
            />
            <span style={{ ...linkStyle, textAlign: 'center' }} onClick={onClose}>
              Remind me later
            </span>
          </>
        )}
      </div>
    </div>
  )
}
