// Cookie notice. Google Analytics and the Meta Pixel do not load until the visitor presses Accept. Decline is as easy as Accept.
// The choice is kept in this browser (localStorage "gt_consent"). "Cookie settings" links call the same notice again.
import { useEffect, useState } from 'react'

const KEY = 'gt_consent'

function stored(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export default function CookieBanner() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    ;(window as any).__gtBannerReady = true
    const wantsOpen = new URLSearchParams(window.location.search).get('cookies') === '1'
    if (!stored() || wantsOpen) setOpen(true)
    const reopen = () => setOpen(true)
    window.addEventListener('gt-open-cookies', reopen)
    return () => window.removeEventListener('gt-open-cookies', reopen)
  }, [])

  if (!open) return null

  const choose = (v: 'granted' | 'denied') => {
    try {
      localStorage.setItem(KEY, v)
    } catch {
      /* the choice just will not be remembered */
    }
    if (v === 'granted') {
      ;(window as any).gtLoadGA?.()
      ;(window as any).gtLoadMeta?.()
    }
    setOpen(false)
  }

  const btn = {
    flex: 1,
    padding: '10px 14px',
    borderRadius: 8,
    border: '1px solid rgba(167,139,250,0.7)',
    background: 'transparent',
    color: 'inherit',
    font: 'inherit',
    fontWeight: 600,
    cursor: 'pointer',
  } as const

  return (
    <div
      role="dialog"
      aria-label="Cookie notice"
      style={{
        position: 'fixed',
        left: 12,
        bottom: 12,
        zIndex: 100000,
        maxWidth: 380,
        width: 'calc(100vw - 24px)',
        background: 'rgba(15,10,30,0.97)',
        color: '#e2e8f0',
        border: '1px solid rgba(167,139,250,0.4)',
        borderRadius: 12,
        padding: '16px 16px 14px',
        boxShadow: '0 10px 40px rgba(0,0,0,0.5)',
        fontSize: '0.85rem',
        lineHeight: 1.55,
      }}
    >
      <p style={{ margin: '0 0 10px' }}>
        We use Google Analytics and Meta (Facebook) cookies to count visits and measure our ads. They load only if
        you accept. No file contents are ever sent. <a href="/gdpr.html#cookies" style={{ color: '#a78bfa' }}>Details</a>
      </p>
      <div style={{ display: 'flex', gap: 10 }}>
        <button type="button" style={btn} onClick={() => choose('denied')}>
          Decline
        </button>
        <button type="button" style={btn} onClick={() => choose('granted')}>
          Accept
        </button>
      </div>
    </div>
  )
}
