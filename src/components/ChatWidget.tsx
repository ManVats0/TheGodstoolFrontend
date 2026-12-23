import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_BASE } from '../config'
import { APP_HOST, SITE_HOSTS } from '../hosts'
import { track } from '../analytics'

// Support chat. It shows on the public site and, after sign-in, inside the app. It answers from the website text and the
// in-app help only (see site_chat.py) and cannot see anyone's account or data.
// It never opens by itself, never makes a sound, never shows a badge: the visitor decides. The chat lives in memory
// (and in session storage when the browser allows it), so a private window simply starts fresh each time.
// When it is not sure, it points to a person: the contact page when signed out, Feedback / Support when signed in.

type Msg = { role: 'user' | 'assistant'; content: string }
const EMAIL = 'contact@thegodstool.com'
const STARTERS_SITE = ['What does it do?', 'Is there a free plan?', 'Does the AI see my data?']
const STARTERS_APP = [
  'How do I run a pipeline on a schedule?',
  'How do credits work?',
  'How do I download or delete my data?',
]
const GREETING_SITE = "Hi. Ask me anything about The God's Tool: what it does, plans, limits or how the free try works."
const GREETING_APP =
  "Hi. Ask me how to use The God's Tool: sources, pipelines, credits, teams or your account. I cannot see your data or account."
const GREETINGS = [GREETING_SITE, GREETING_APP]
// Where a person is sent when the chat cannot help.
const HUMAN_SITE = { href: '/contact', label: 'Contact us', title: 'Open the contact page' }
const HUMAN_APP = { href: '/feedback', label: 'Support', title: 'Send a note to the team (Feedback / Support)' }
// Pages the chat may link to. Only the in-app ones are opened without a page reload when someone is signed in.
const SITE_PATHS = [
  '/try.html',
  '/pricing',
  '/about.html',
  '/faq.html',
  '/contact',
  '/blog',
  '/privacy.html',
  '/terms.html',
  '/refund.html',
]
const APP_PATHS = [
  '/feedback',
  '/docs',
  '/billing',
  '/account',
  '/team',
  '/sources',
  '/flow',
  '/whats-new',
  '/pricing',
  '/contact',
]
const LINKABLE = new Set([...SITE_PATHS, ...APP_PATHS])

const read = (k: string) => {
  try {
    return sessionStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string, v: string) => {
  try {
    sessionStorage.setItem(k, v)
  } catch {
    /* private window: fine, stays in memory */
  }
}
const isSignedIn = () => {
  try {
    return !!localStorage.getItem('datapro_logged_in')
  } catch {
    return false
  }
}

// Turns known page paths (/pricing, /feedback ...) and the support email in a reply into links. Nothing else is interpreted.
function linkify(text: string, nav?: (path: string, e: MouseEvent) => void): ReactNode[] {
  return text.split(/(\s+)/).flatMap((tok, i) => {
    const m = tok.match(/^(\(?)(.*?)([.,;:!?)]*)$/)
    if (!m) return [tok]
    const [, lead, core, trail] = m
    const base = core.split('#')[0]
    const isMail = core === EMAIL
    if (!isMail && !(core.startsWith('/') && LINKABLE.has(base))) return [tok]
    return [
      lead,
      <a
        key={i}
        href={isMail ? `mailto:${core}` : core}
        onClick={isMail || !nav ? undefined : e => nav(base, e)}
        style={{ color: '#c4b5fd', textDecoration: 'underline' }}
      >
        {core}
      </a>,
      trail,
    ]
  })
}

export default function ChatWidget() {
  const navigate = useNavigate()
  // Public site pages and the app. Signed-in state is read from this address's own storage, so on the public site it is
  // always "signed out", and in the app it flips when someone signs in or out.
  const [signedIn, setSignedIn] = useState(isSignedIn)
  const onSite =
    SITE_HOSTS.includes(window.location.hostname) || window.location.hostname === APP_HOST || import.meta.env.DEV
  const [hidden, setHidden] = useState(() => read('gt_chat_hidden') === '1')
  // The panel stays open across a page change, so following a link in an answer does not close it.
  const [open, setOpen] = useState(() => read('gt_chat_open') === '1')
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    try {
      const j = JSON.parse(read('gt_chat') || '[]')
      // Older versions stored the greeting too. It is added at display time now, so it follows the signed-in state.
      return Array.isArray(j) ? j.filter((m: Msg) => !(m.role === 'assistant' && GREETINGS.includes(m.content))) : []
    } catch {
      return []
    }
  })
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [more, setMore] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const wasSignedIn = useRef(signedIn)

  // Notice a sign-in or sign-out without a reload (the sign-in form does not reload the page).
  useEffect(() => {
    const check = () => setSignedIn(isSignedIn())
    const t = window.setInterval(check, 1500)
    window.addEventListener('storage', check)
    return () => {
      window.clearInterval(t)
      window.removeEventListener('storage', check)
    }
  }, [])
  // Signing in keeps the conversation. Signing out clears it, so the next person at this screen starts fresh.
  useEffect(() => {
    if (wasSignedIn.current && !signedIn) {
      setMsgs([])
      write('gt_chat', '[]')
    }
    wasSignedIn.current = signedIn
  }, [signedIn])
  useEffect(() => {
    write('gt_chat', JSON.stringify(msgs.slice(-20)))
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [msgs, open])
  useEffect(() => {
    write('gt_chat_open', open ? '1' : '0')
    if (!open) return
    inputRef.current?.focus()
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open])

  if (!onSite || hidden) return null

  const human = signedIn ? HUMAN_APP : HUMAN_SITE
  const greeting: Msg = { role: 'assistant', content: signedIn ? GREETING_APP : GREETING_SITE }
  const shown: Msg[] = [greeting, ...msgs]
  const starters = signedIn ? STARTERS_APP : STARTERS_SITE
  // In the app, a link to another app page opens inside the app without a reload.
  const nav = (path: string, e: MouseEvent) => {
    if (!signedIn || !APP_PATHS.includes(path) || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    navigate(path)
  }
  // What is shown when the chat cannot answer, with the right link for a signed-in or signed-out person.
  const fallback = (lead: string) =>
    `${lead} ${signedIn ? 'Please use Feedback / Support:' : 'Please use the contact page:'} ${human.href}`

  const send = async (q: string) => {
    const content = q.trim().slice(0, 600)
    if (!content || busy) return
    const next: Msg[] = [...msgs, { role: 'user', content }]
    setMsgs(next)
    setText('')
    setBusy(true)
    track('chat_message_sent', {}, 1000)
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), 30000)
    try {
      const history = next.slice(-8)
      const r = await fetch(`${API_BASE}/api/public/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history, context: signedIn ? 'app' : 'site' }),
        signal: ctl.signal,
        credentials: 'omit',
      })
      const j = await r.json().catch(() => ({}))
      if (r.ok && j.ok && j.reply) setMsgs(m => [...m, { role: 'assistant', content: String(j.reply) }])
      else {
        track('chat_error', { code: String(j.code || r.status) })
        setMsgs(m => [
          ...m,
          { role: 'assistant', content: String(j.error || fallback('I could not answer that just now.')) },
        ])
      }
    } catch {
      track('chat_error', { code: 'network' })
      setMsgs(m => [...m, { role: 'assistant', content: fallback('I could not reach the server. Please try again.') }])
    } finally {
      clearTimeout(timer)
      setBusy(false)
    }
  }

  const toggle = () => {
    setOpen(o => {
      if (!o) track('chat_open')
      return !o
    })
  }
  const hide = () => {
    setOpen(false)
    setHidden(true)
    write('gt_chat_hidden', '1')
  }

  return (
    <div
      className="gt-chat"
      data-app={signedIn ? '1' : '0'}
      style={{
        position: 'fixed',
        right: 16,
        bottom: signedIn ? 88 : 16,
        zIndex: 9000,
        fontFamily: "'Inter', sans-serif",
      }}
    >
      {open && (
        <div
          role="dialog"
          aria-label="Ask about The God's Tool"
          className="gt-chat-panel"
          style={{
            width: 360,
            maxWidth: 'calc(100vw - 24px)',
            height: 520,
            maxHeight: signedIn ? 'calc(100dvh - 176px)' : 'calc(100vh - 96px)',
            display: 'flex',
            flexDirection: 'column',
            background: '#0d0a1f',
            border: '1px solid rgba(167,139,250,0.35)',
            borderRadius: 16,
            boxShadow: '0 16px 50px rgba(0,0,0,0.55)',
            marginBottom: 10,
            overflow: 'hidden',
            color: '#f1f5f9',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '12px 14px',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            <div style={{ flex: 1, fontWeight: 800, fontSize: '0.95rem' }}>Ask about The God&rsquo;s Tool</div>
            <a
              href={human.href}
              onClick={e => nav(human.href, e)}
              style={{ ...hbtn, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
              title={human.title}
            >
              {human.label}
            </a>
            <button onClick={hide} style={hbtn} title="Hide the chat button for this visit">
              Hide
            </button>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              style={{ ...hbtn, fontSize: '1.2rem', lineHeight: 1 }}
            >
              ×
            </button>
          </div>
          <div
            style={{
              padding: '8px 14px',
              fontSize: '0.74rem',
              lineHeight: 1.5,
              color: 'rgba(255,255,255,0.68)',
              background: 'rgba(124,58,237,0.08)',
              borderBottom: '1px solid rgba(255,255,255,0.06)',
              maxHeight: more ? 180 : undefined,
              overflowY: 'auto',
            }}
          >
            Automated assistant. I answer from{' '}
            {signedIn ? 'this website and the in-app help' : 'this website\u2019s public pages'} only and I cannot see
            your files or account. Please do not type passwords or personal data.{' '}
            {!more && (
              <button
                onClick={() => setMore(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#c4b5fd',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  fontSize: 'inherit',
                  padding: 0,
                }}
              >
                Read the full note
              </button>
            )}
            {more && (
              <>
                <br />
                <br />I cannot see your files, rows or account in any AI privacy mode (private or sample sharing), so I
                cannot help with a specific file. Your messages are sent to our AI provider (Anthropic) to write the
                reply, and we do not save this chat. I can be wrong, so check prices and limits on the{' '}
                <a href="/pricing" style={{ color: '#c4b5fd' }}>
                  pricing page
                </a>
                . For anything else, use{' '}
                <a href={human.href} onClick={e => nav(human.href, e)} style={{ color: '#c4b5fd' }}>
                  {signedIn ? 'Feedback / Support' : 'the contact page'}
                </a>{' '}
                or email{' '}
                <a href={`mailto:${EMAIL}`} style={{ color: '#c4b5fd' }}>
                  {EMAIL}
                </a>
                .{' '}
                <button
                  onClick={() => setMore(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#c4b5fd',
                    textDecoration: 'underline',
                    cursor: 'pointer',
                    fontSize: 'inherit',
                    padding: 0,
                  }}
                >
                  Show less
                </button>
              </>
            )}
          </div>
          <div
            role="log"
            aria-live="polite"
            style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            {shown.map((m, i) => (
              <div
                key={i}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                  background: m.role === 'user' ? '#7c3aed' : 'rgba(255,255,255,0.07)',
                  borderRadius: 12,
                  padding: '9px 12px',
                  fontSize: '0.88rem',
                  lineHeight: 1.5,
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                }}
              >
                {m.role === 'assistant' ? linkify(m.content, nav) : m.content}
              </div>
            ))}
            {msgs.length === 0 && !busy && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {starters.map(s => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    style={{
                      background: 'transparent',
                      border: '1px solid rgba(167,139,250,0.5)',
                      color: '#ddd6fe',
                      borderRadius: 999,
                      padding: '7px 12px',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      minHeight: 36,
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {busy && (
              <div style={{ alignSelf: 'flex-start', color: 'rgba(255,255,255,0.55)', fontSize: '0.85rem' }}>
                Thinking…
              </div>
            )}
            <div ref={endRef} />
          </div>
          <form
            onSubmit={e => {
              e.preventDefault()
              send(text)
            }}
            style={{ display: 'flex', gap: 8, padding: 10, borderTop: '1px solid rgba(255,255,255,0.08)' }}
          >
            <textarea
              ref={inputRef}
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send(text)
                }
              }}
              rows={1}
              maxLength={600}
              placeholder="Type your question"
              aria-label="Your question"
              style={{
                flex: 1,
                resize: 'none',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.15)',
                borderRadius: 10,
                color: 'white',
                padding: '10px 12px',
                fontSize: '16px',
                fontFamily: 'inherit',
                minHeight: 44,
                boxSizing: 'border-box',
              }}
            />
            <button
              type="submit"
              disabled={busy || !text.trim()}
              style={{
                background: '#7c3aed',
                border: 'none',
                color: 'white',
                borderRadius: 10,
                padding: '0 16px',
                fontWeight: 700,
                cursor: busy || !text.trim() ? 'default' : 'pointer',
                opacity: busy || !text.trim() ? 0.5 : 1,
                minHeight: 44,
              }}
            >
              Send
            </button>
          </form>
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          onClick={toggle}
          aria-expanded={open}
          aria-label={open ? 'Close chat' : "Ask a question about The God's Tool"}
          className="gt-chat-btn"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: '#1b1236',
            border: '1px solid rgba(167,139,250,0.55)',
            color: '#e9d5ff',
            borderRadius: 999,
            padding: signedIn ? 0 : '0 16px',
            minHeight: 44,
            minWidth: signedIn ? 44 : undefined,
            justifyContent: 'center',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer',
            boxShadow: '0 6px 20px rgba(0,0,0,0.4)',
          }}
          title={signedIn ? (open ? 'Close chat' : 'Ask how to use The God\u2019s Tool') : undefined}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
          </svg>
          {signedIn ? (
            <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
              {open ? 'Close' : 'Ask a question'}
            </span>
          ) : open ? (
            'Close'
          ) : (
            'Ask a question'
          )}
        </button>
      </div>
    </div>
  )
}

const hbtn = {
  background: 'none',
  border: 'none',
  color: 'rgba(255,255,255,0.65)',
  cursor: 'pointer',
  fontSize: '0.78rem',
  padding: '6px 8px',
  minHeight: 32,
} as const
