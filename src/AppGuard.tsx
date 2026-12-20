// AppGuard: light deterrents for the signed-in app only (never the public site).
// - Blocks right-click, copying page text, "view source" and the DevTools shortcuts.
// - Text boxes keep working normally (typing, paste, copy inside them).
// - Shows a faint watermark with the signed-in email on every signed-in screen, so a leaked screenshot can be traced.
//   Grey, not white, so it can be read in both light and dark mode.
// The founder account is exempt. These are deterrents, not locks: anyone technical can get around them.
// Real protection lives on the server.
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const FOUNDER_EMAIL = 'vatsaman888@gmail.com'


// Reading pages where people legitimately copy text (docs, plans, receipts) stay open.
const OPEN_PATHS = ['/docs', '/pricing', '/whats-new', '/billing', '/account', '/team']
const isOpenPage = (p: string) => OPEN_PATHS.some(o => p === o || p.startsWith(o + '/'))

const isEditable = (el: EventTarget | null) => {
  const n = el as HTMLElement | null
  if (!n || !n.closest) return false
  return !!n.closest('input, textarea, select, [contenteditable="true"], [data-allow-copy]')
}

const xmlEscape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export default function AppGuard() {
  const { pathname } = useLocation()
  let email = ''
  try {
    email = (localStorage.getItem('datapro_email') || '').toLowerCase()
  } catch {
    /* ignore */
  }
  const exempt = email === FOUNDER_EMAIL

  const open = isOpenPage(pathname)

  useEffect(() => {
    if (exempt || open) return
    const stop = (e: Event) => e.preventDefault()
    const onContext = (e: Event) => {
      if (!isEditable(e.target)) e.preventDefault()
    }
    const onCopy = (e: Event) => {
      if (!isEditable(e.target)) e.preventDefault()
    }
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      const mod = e.ctrlKey || e.metaKey
      if (e.key === 'F12') return stop(e)
      if (mod && !e.shiftKey && (k === 'u' || k === 's')) return stop(e) // view source, save page
      if (mod && e.shiftKey && ['i', 'j', 'c'].includes(k)) return stop(e) // DevTools
      if (e.metaKey && e.altKey && ['i', 'j', 'u'].includes(k)) return stop(e) // Mac DevTools / source
    }
    document.addEventListener('contextmenu', onContext)
    document.addEventListener('copy', onCopy)
    document.addEventListener('cut', onCopy)
    document.addEventListener('dragstart', onContext)
    document.addEventListener('keydown', onKey)
    document.body.classList.add('gt-guard')
    return () => {
      document.removeEventListener('contextmenu', onContext)
      document.removeEventListener('copy', onCopy)
      document.removeEventListener('cut', onCopy)
      document.removeEventListener('dragstart', onContext)
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('gt-guard')
    }
  }, [exempt, open])

  if (exempt || !email) return null

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="170">` +
    `<text x="12" y="95" transform="rotate(-24 170 85)" font-family="Arial,sans-serif" font-size="15" fill="#8a8aa6" fill-opacity="0.16">${xmlEscape(email)}</text></svg>`
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 40,
        pointerEvents: 'none',
        backgroundImage: `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`,
        backgroundRepeat: 'repeat',
      }}
    />
  )
}
