// One place for Google Analytics and Meta Pixel events. Rules: never send file contents, file names, emails or anything typed by a
// person. Only short labels such as a plan name or a source type. A tracking problem must never break the page.

type Params = Record<string, string | number | boolean | undefined>

const last: Record<string, number> = {}

export function track(name: string, params: Params = {}, minGapMs = 0) {
  try {
    const now = Date.now()
    if (minGapMs && last[name] && now - last[name] < minGapMs) return
    last[name] = now
    const clean: Record<string, string | number | boolean> = {}
    for (const [k, v] of Object.entries(params))
      if (v !== undefined) clean[k] = typeof v === 'string' ? v.slice(0, 100) : v
    ;(window as any).gtag?.('event', name, clean)
    // Meta: three events, each with no personal details. Lead, CompleteRegistration and Purchase (amount and currency only).
    const fbq = (window as any).fbq
    if (name === 'sign_up') fbq?.('track', 'CompleteRegistration')
    if (name === 'contact_sent' || name === 'try_signup_click') fbq?.('track', 'Lead')
    if (name === 'purchase' && typeof clean.value === 'number' && clean.value > 0 && clean.currency)
      fbq?.('track', 'Purchase', { value: clean.value, currency: String(clean.currency).toUpperCase() })
  } catch {
    /* tracking must never break the page */
  }
}

// Meta (Facebook) Pixel events. The base Pixel code in the page <head> defines window.fbq; if it is not there (blocked,
// not loaded, or no consent) this does nothing. Only short labels and amounts, never file contents or personal data.
// eventId lets Meta ignore a repeat of the same event (for example a payment id on a reloaded thank-you page).
export function trackMeta(name: string, params: Record<string, string | number | boolean> = {}, eventId?: string) {
  try {
    const fbq = (window as any).fbq
    if (typeof fbq !== 'function') return
    if (eventId) fbq('track', name, params, { eventID: eventId })
    else fbq('track', name, params)
  } catch {
    /* tracking must never break the page */
  }
}

// Called once at startup. A cleaned file is saved by a script clicking a hidden link, so that click is where a
// download can be seen without editing every screen that makes one.
export function initAnalytics() {
  try {
    const proto = HTMLAnchorElement.prototype as any
    if (proto.__gtPatched) return
    const click = proto.click
    proto.click = function (this: HTMLAnchorElement) {
      try {
        if (this.hasAttribute('download'))
          track('file_downloaded', { kind: /\.csv$/i.test(this.download || '') ? 'csv' : 'other' }, 2000)
      } catch {
        /* ignore */
      }
      return click.apply(this, arguments as any)
    }
    proto.__gtPatched = true
  } catch {
    /* ignore */
  }
}

// Called from the network wrapper for our own service. Only counts calls that succeeded.
export function trackApiCall(url: string, ok: boolean) {
  if (!ok) return
  if (url.includes('/api/analyze')) track('analysis_run', {}, 8000)
  else if (url.includes('/api/clean-data') || url.includes('/api/sql-clean'))
    track('clean_run', { mode: url.includes('/api/sql-clean') ? 'sql' : 'steps' }, 8000)
  else if (url.includes('/api/pdf/tables')) track('pdf_extracted', {}, 8000)
}
