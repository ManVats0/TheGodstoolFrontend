import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { API_BASE } from '../config'
import { signInUrl } from '../hosts'
import tryContent from '../home/try-content.json'
import TryUpgrade from '../components/TryUpgrade'
import { trim, dropEmpty, dedupe, numbers, dates } from './PdfTables'
import type { Grid } from './PdfTables'
import { standardizeText, fillMissing, capOutliers } from '../tryClean'

// The free try: one small PDF or CSV, no account needed for the preview (cleaning and downloading every row needs one). The server reads it, counts what is wrong and returns the first
// 20 rows. The cleaning shown here happens in the browser on those 20 rows only. Nothing is stored.

type Prob = { label: string; count: number }
type Ok = {
  ok: true
  kind: 'pdf' | 'csv'
  totalRows: number
  cols: number
  rows: string[][]
  fullRows?: string[][] // header plus up to 5,000 rows, for the free download (older servers do not send it)
  fullTruncated?: boolean
  shown: number
  problems: { total: number; items: Prob[] }
  triesLeft: number
  pages?: number
  pagesRead?: number
  otherTables?: number
}
type Fail = { ok: false; code?: string; error: string }

const card: CSSProperties = {
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 16,
  padding: 20,
}
const muted = 'rgba(255,255,255,0.6)'
const grad = 'linear-gradient(135deg,#7c3aed,#a78bfa)'
const planLink: CSSProperties = {
  display: 'inline-block',
  border: '1px solid rgba(167,139,250,0.6)',
  color: '#e9d5ff',
  borderRadius: 10,
  padding: '10px 16px',
  fontWeight: 700,
  fontSize: '0.9rem',
  textDecoration: 'none',
}

const track = (name: string, params?: Record<string, unknown>) => {
  try {
    ;(window as any).gtag?.('event', name, params || {})
  } catch {
    /* tracking must never break the page */
  }
}

// One free try per person. We remember it in the browser (storage and a one-year cookie). A server limit per
// network address is the backstop for people who clear their browser data.
const USED_KEY = 'gt_free_try_used'
function usedBefore(): boolean {
  try {
    if (localStorage.getItem(USED_KEY)) return true
  } catch {
    /* storage can be blocked */
  }
  return /(?:^|;\s*)gt_try=1/.test(document.cookie)
}
function markUsed() {
  try {
    localStorage.setItem(USED_KEY, String(Date.now()))
  } catch {
    /* storage can be blocked */
  }
  document.cookie = 'gt_try=1; max-age=31536000; path=/; SameSite=Lax'
}

// The fixes a person can tick. All run in the browser and none uses AI. The first five are on by default (the old
// one-click clean). The last three change values, so they start off and the person chooses them.
type FixKey = 'trim' | 'empty' | 'dupes' | 'numbers' | 'dates' | 'text' | 'fill' | 'outliers'
const FIXES: { key: FixKey; label: string; desc: string; on: boolean }[] = [
  { key: 'trim', label: 'Trim extra spaces', desc: 'Remove spaces at the edges and doubled spaces', on: true },
  { key: 'empty', label: 'Remove empty rows and columns', desc: 'Delete lines with nothing in them', on: true },
  { key: 'dupes', label: 'Remove duplicate rows', desc: 'Delete rows that repeat in every column', on: true },
  { key: 'numbers', label: 'Make text numbers plain', desc: '1,234.50 and (500) become 1234.50 and -500', on: true },
  { key: 'dates', label: 'Fix dates', desc: 'Write dates as YYYY-MM-DD', on: true },
  { key: 'text', label: 'Standardize text', desc: 'Lowercase and trim the text columns', on: false },
  { key: 'fill', label: 'Fill blank cells', desc: 'Median for numbers, most common value for text', on: false },
  {
    key: 'outliers',
    label: 'Cap extreme numbers',
    desc: 'Pull very high or low values back to the normal range',
    on: false,
  },
]
type Picks = Record<FixKey, boolean>
const defaultPicks = (): Picks => Object.fromEntries(FIXES.map(f => [f.key, f.on])) as Picks

function runFix(key: FixKey, g: Grid, dayFirst: boolean): { grid: Grid; note: string } {
  switch (key) {
    case 'trim':
      return trim(g)
    case 'empty':
      return dropEmpty(g)
    case 'dupes':
      return dedupe(g)
    case 'numbers':
      return numbers(g)
    case 'dates':
      return dates(g, dayFirst)
    case 'text':
      return standardizeText(g)
    case 'fill':
      return fillMissing(g)
    default:
      return capOutliers(g)
  }
}

function cleanWith(g: Grid, picks: Picks, dayFirst: boolean): { grid: Grid; notes: string[] } {
  const notes: string[] = []
  let grid = g
  for (const f of FIXES) {
    if (!picks[f.key]) continue
    const r = runFix(f.key, grid, dayFirst)
    grid = r.grid
    if (!/^No /.test(r.note)) notes.push(r.note)
  }
  return { grid, notes }
}

// A CSV the person can open in Excel. The BOM keeps accents and symbols right. Everything is built in the browser
// from the rows already on screen, so nothing is uploaded again and nothing is stored.
function downloadCsv(rows: string[][], fileName: string) {
  const q = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  const text = '\uFEFF' + rows.map(r => r.map(c => q(String(c ?? ''))).join(',')).join('\r\n') + '\r\n'
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function Table({ rows, label }: { rows: string[][]; label: string }) {
  const head = rows[0] || []
  return (
    <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
      <div
        style={{
          padding: '10px 14px',
          fontWeight: 700,
          fontSize: '0.88rem',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        {label}
      </div>
      <div style={{ maxHeight: 340, overflow: 'auto' }}>
        <table style={{ borderCollapse: 'collapse', fontSize: '0.78rem', minWidth: '100%' }}>
          <thead>
            <tr style={{ position: 'sticky', top: 0, background: '#15102a', textAlign: 'left', color: muted }}>
              {head.map((h, j) => (
                <th key={j} style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>
                  {h || `Column ${j + 1}`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(1).map((r, i) => (
              <tr key={i} style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                {r.map((c, j) => (
                  <td key={j} style={{ padding: '6px 10px', whiteSpace: 'nowrap' }}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function TryFree() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [res, setRes] = useState<Ok | null>(null)
  const [name, setName] = useState('')
  const [drag, setDrag] = useState(false)
  const [segment, setSegment] = useState('')
  const [locked, setLocked] = useState(() => usedBefore())
  const [picks, setPicks] = useState<Picks>(defaultPicks)
  const [dayFirst, setDayFirst] = useState(true)

  const run = async (f: File, isSample = false) => {
    if (usedBefore() && !isSample) {
      setLocked(true)
      track('try_blocked_used')
      return
    }
    if (!/\.(pdf|csv|tsv|txt)$/i.test(f.name) && f.type !== 'application/pdf') {
      setError('The free try reads PDF and CSV files.')
      return
    }
    if (f.size > 5 * 1024 * 1024) {
      setError('The free try takes files up to 5 MB. Create a free account to use larger files.')
      return
    }
    setBusy(true)
    setError('')
    setRes(null)
    setName(f.name)
    track('try_file_selected', { kind: /\.pdf$/i.test(f.name) ? 'pdf' : 'csv' })
    try {
      const fd = new FormData()
      fd.append('file', f)
      const r = await fetch(`${API_BASE}/api/public/try`, { method: 'POST', body: fd, credentials: 'omit' })
      const j: Ok | Fail = await r.json().catch(() => ({ ok: false, error: `Something went wrong (${r.status}).` }))
      if (!j.ok) {
        if ((j as Fail).code === 'used') {
          setLocked(true)
          track('try_blocked_used', { by: 'server' })
          return
        }
        setError(j.error || `Something went wrong (${r.status}).`)
        track('try_failed', { code: (j as Fail).code || r.status })
        return
      }
      if (!isSample) markUsed() // the sample file does not use up the person's one try
      setRes(j)
      track('try_result', { kind: j.kind, problems: j.problems.total, rows: j.totalRows })
    } catch {
      setError('Could not reach the server. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const full = res ? (res.fullRows ?? res.rows) : null
  const cleaned = full ? cleanWith(full, picks, dayFirst) : null
  // What each fix would do on its own, so the person sees the effect before ticking it.
  const effects = useMemo(
    () => (full ? Object.fromEntries(FIXES.map(f => [f.key, runFix(f.key, full, dayFirst).note])) : {}),
    [full, dayFirst]
  ) as Record<FixKey, string>
  const fullCount = full ? full.length - 1 : 0
  const cap = res?.fullTruncated ? `-first-${fullCount}-rows` : ''
  const base = (
    name
      .replace(/\.[^.]+$/, '')
      .replace(/[^\w.-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'file'
  ).slice(0, 60)
  const useSample = async () => {
    track('try_sample_click')
    setError('')
    try {
      const r = await fetch('/sample-orders.pdf')
      if (!r.ok) throw new Error('missing')
      run(new File([await r.blob()], 'sample-orders.pdf', { type: 'application/pdf' }), true)
    } catch {
      setError('Could not load the sample file. Please try your own file, or reload the page.')
    }
  }
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (new URLSearchParams(window.location.search).get('sample') !== '1') return
    if (usedBefore()) return
    window.history.replaceState(null, '', window.location.pathname)
    useSample()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
  const pickSegment = (s: string) => {
    setSegment(s)
    track('try_segment', { segment: s })
  }
  const signUp = () => {
    track('try_signup_click', { problems: res?.problems.total ?? 0, segment: segment || 'unanswered' })
    window.location.assign(signInUrl({ register: true, after: '/pdf' }))
  }

  const nextSteps = (title: string, intro: string) => (
    <div style={{ marginTop: 22 }}>
      <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{title}</div>
      <p style={{ color: muted, lineHeight: 1.6, margin: '4px 0 14px', fontSize: '0.92rem' }}>{intro}</p>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,250px),1fr))',
          gap: 12,
        }}
      >
        <div style={{ ...card, borderColor: 'rgba(167,139,250,0.55)', background: 'rgba(124,58,237,0.12)' }}>
          <div style={{ fontWeight: 800 }}>Sign up free</div>
          <div style={{ color: '#c4b5fd', fontSize: '0.8rem', margin: '2px 0 8px' }}>14 days, no card needed</div>
          <div style={{ color: muted, fontSize: '0.86rem', lineHeight: 1.55, marginBottom: 12 }}>
            Every feature unlocked: Google Sheets, databases, saved pipelines and PDF to data. Then the free plan stays.
          </div>
          <button
            onClick={signUp}
            style={{
              background: grad,
              border: 'none',
              color: 'white',
              borderRadius: 10,
              padding: '10px 16px',
              fontWeight: 700,
              cursor: 'pointer',
              fontSize: '0.9rem',
            }}
          >
            Start the 14-day trial
          </button>
        </div>
        <div style={card}>
          <div style={{ fontWeight: 800 }}>Buy credits</div>
          <div style={{ color: '#c4b5fd', fontSize: '0.8rem', margin: '2px 0 8px' }}>No subscription</div>
          <div style={{ color: muted, fontSize: '0.86rem', lineHeight: 1.55, marginBottom: 12 }}>
            About $0.03 for one AI action, from a $2 top-up. Credits never expire, so they suit occasional jobs.
          </div>
          <a href="/pricing" onClick={() => track('try_credits_click')} style={planLink}>
            See credits
          </a>
        </div>
        <div style={card}>
          <div style={{ fontWeight: 800 }}>Monthly plan</div>
          <div style={{ color: '#c4b5fd', fontSize: '0.8rem', margin: '2px 0 8px' }}>From $19 a month</div>
          <div style={{ color: muted, fontSize: '0.86rem', lineHeight: 1.55, marginBottom: 12 }}>
            Every data source on every plan, with more AI actions a day on higher plans. 14-day money-back guarantee.
          </div>
          <a href="/pricing" onClick={() => track('try_pricing_click')} style={planLink}>
            See plans
          </a>
        </div>
      </div>
    </div>
  )

  const showDrop = !locked && !(res && usedBefore())

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#07050f',
        color: 'white',
        fontFamily: 'Inter, sans-serif',
        padding: '28px 20px 70px',
      }}
    >
      <div style={{ maxWidth: 980, margin: '0 auto' }}>
        <a href="/" style={{ color: '#c4b5fd', textDecoration: 'none', fontWeight: 700 }}>
          The God&rsquo;s Tool
        </a>
        <div style={{ marginTop: 18 }}>
          <span
            style={{
              display: 'inline-block',
              background: 'rgba(52,211,153,0.12)',
              border: '1px solid rgba(52,211,153,0.4)',
              color: '#6ee7b7',
              borderRadius: 999,
              padding: '4px 14px',
              fontSize: '0.8rem',
              fontWeight: 700,
            }}
          >
            {tryContent.badge}
          </span>
        </div>
        <h1 style={{ fontSize: 'clamp(1.6rem,4vw,2.3rem)', fontWeight: 800, margin: '12px 0 8px' }}>{tryContent.h1}</h1>
        <p style={{ color: muted, lineHeight: 1.6, maxWidth: 720, margin: '0 0 20px' }}>{tryContent.short}</p>

        {locked && (
          <div
            style={{
              ...card,
              marginTop: 8,
              borderColor: 'rgba(251,191,36,0.5)',
              background: 'rgba(251,191,36,0.07)',
            }}
          >
            <div style={{ fontWeight: 800, fontSize: '1.15rem' }}>You have used your free try</div>
            <p style={{ color: muted, lineHeight: 1.6, margin: '6px 0 0', fontSize: '0.92rem' }}>
              The first file needs no account. To keep going, create a free account. It takes a minute, and the 14-day
              trial needs no card.
            </p>
          </div>
        )}
        {locked &&
          nextSteps(
            'Pick how you want to continue',
            'Sign up first. You can buy credits or a plan later, from inside the app.'
          )}

        {showDrop && (
          <>
            <div
              onDragOver={e => {
                e.preventDefault()
                setDrag(true)
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={e => {
                e.preventDefault()
                setDrag(false)
                const f = e.dataTransfer.files?.[0]
                if (f) run(f)
              }}
              onClick={() => fileRef.current?.click()}
              style={{
                ...card,
                borderStyle: 'dashed',
                borderColor: drag ? '#a78bfa' : 'rgba(255,255,255,0.22)',
                textAlign: 'center',
                cursor: 'pointer',
                padding: res ? 14 : 40,
              }}
            >
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,.pdf,.csv,.tsv,.txt,text/csv"
                style={{ display: 'none' }}
                onChange={e => {
                  const f = e.target.files?.[0]
                  if (f) run(f)
                  e.target.value = ''
                }}
              />
              {busy ? (
                <div style={{ color: '#c4b5fd', fontWeight: 600 }}>Reading {name}…</div>
              ) : (
                <div>
                  <div style={{ fontWeight: 700 }}>
                    {res
                      ? `Read ${name}. Drop another file to try again`
                      : touch
                        ? 'Tap to choose a PDF or CSV'
                        : 'Drop a PDF or CSV here, or click to choose'}
                  </div>
                  {!res && (
                    <div style={{ color: muted, fontSize: '0.84rem', marginTop: 6 }}>
                      Up to 5 MB. One free try per person. Not stored.
                    </div>
                  )}
                </div>
              )}
            </div>

            {!res && !busy && (
              <div style={{ textAlign: 'center', marginTop: 12 }}>
                <button
                  onClick={useSample}
                  style={{
                    background: 'rgba(167,139,250,0.14)',
                    border: '1px solid rgba(167,139,250,0.5)',
                    color: '#ddd6fe',
                    fontWeight: 700,
                    borderRadius: 10,
                    padding: '12px 20px',
                    cursor: 'pointer',
                    font: 'inherit',
                    width: '100%',
                    maxWidth: 420,
                  }}
                >
                  No file handy? Try a sample
                </button>
                <p style={{ color: muted, fontSize: '0.82rem', margin: '8px 0 0' }}>
                  Made-up orders with a few problems in them. It does not use your free try.{' '}
                  <a
                    href="/sample-orders.pdf"
                    download
                    onClick={() => track('try_sample_download')}
                    style={{ color: '#c4b5fd' }}
                  >
                    Download the sample
                  </a>
                  .
                </p>
              </div>
            )}

            {!res && !busy && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,260px),1fr))',
                  gap: 12,
                  marginTop: 12,
                }}
              >
                {[tryContent.split.free, tryContent.split.account].map(b => (
                  <div key={b.title} style={{ ...card, padding: '12px 16px' }}>
                    <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>{b.title}</div>
                    <ul
                      style={{ margin: '6px 0 0', paddingLeft: 18, color: muted, fontSize: '0.84rem', lineHeight: 1.6 }}
                    >
                      {b.items.map(i => (
                        <li key={i}>{i}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {!res && !busy && (
              <p style={{ color: muted, fontSize: '0.84rem', lineHeight: 1.6, maxWidth: 720, margin: '14px 0 0' }}>
                {tryContent.answer}
              </p>
            )}

          </>
        )}

        {error && (
          <div
            style={{
              ...card,
              marginTop: 14,
              borderColor: 'rgba(248,113,113,0.45)',
              background: 'rgba(248,113,113,0.08)',
              color: '#fecaca',
              lineHeight: 1.5,
            }}
          >
            {error}
          </div>
        )}

        {res && cleaned && (
          <>
            <div style={{ ...card, marginTop: 16 }}>
              <div
                style={{ fontWeight: 800, fontSize: '1.1rem', color: res.problems.total > 0 ? '#fbbf24' : '#34d399' }}
              >
                {res.problems.total > 0
                  ? `We found ${res.problems.total.toLocaleString()} thing${res.problems.total === 1 ? '' : 's'} to fix in ${res.totalRows.toLocaleString()} rows`
                  : `We found nothing obviously wrong in ${res.totalRows.toLocaleString()} rows`}
              </div>
              <div style={{ color: muted, fontSize: '0.86rem', marginTop: 4 }}>
                {res.totalRows.toLocaleString()} rows, {res.cols} columns
                {res.kind === 'pdf' && res.pages ? `, read from ${res.pagesRead} of ${res.pages} pages` : ''}.
                {res.otherTables
                  ? ` The PDF has ${res.otherTables} more table${res.otherTables === 1 ? '' : 's'}; the free try shows the first.`
                  : ''}
              </div>
              {res.problems.items.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                  {res.problems.items.map(p => (
                    <span
                      key={p.label}
                      style={{
                        background: 'rgba(251,191,36,0.1)',
                        border: '1px solid rgba(251,191,36,0.3)',
                        color: '#fde68a',
                        borderRadius: 999,
                        padding: '4px 12px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                      }}
                    >
                      {p.label}: {p.count.toLocaleString()}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div style={{ ...card, marginTop: 16 }}>
              <div style={{ fontWeight: 800, fontSize: '1.02rem' }}>Choose your fixes</div>
              <p style={{ color: muted, fontSize: '0.86rem', lineHeight: 1.55, margin: '4px 0 12px' }}>
                Tick what you want. The preview and the download change with your choice. No AI is used here.
              </p>
              <div style={{ display: 'grid', gap: 8 }}>
                {FIXES.map(f => (
                  <label key={f.key} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={picks[f.key]}
                      onChange={e => {
                        setPicks(p => ({ ...p, [f.key]: e.target.checked }))
                        track('try_fix_toggle', { fix: f.key, on: e.target.checked })
                      }}
                      style={{ marginTop: 3 }}
                    />
                    <span style={{ fontSize: '0.88rem', lineHeight: 1.45 }}>
                      <strong>{f.label}</strong>
                      <span style={{ color: muted }}> · {f.desc}</span>
                      <span
                        style={{
                          display: 'block',
                          color: /^No /.test(effects[f.key] || '') ? muted : '#fde68a',
                          fontSize: '0.8rem',
                        }}
                      >
                        {effects[f.key]}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              {picks.dates && (
                <div style={{ marginTop: 12, fontSize: '0.84rem', color: muted }}>
                  Dates like 03/04/2026 mean:{' '}
                  <select
                    value={dayFirst ? 'dmy' : 'mdy'}
                    onChange={e => setDayFirst(e.target.value === 'dmy')}
                    style={{
                      background: '#15102a',
                      color: 'white',
                      border: '1px solid rgba(255,255,255,0.25)',
                      borderRadius: 8,
                      padding: '4px 8px',
                    }}
                  >
                    <option value="dmy">3 April (day first)</option>
                    <option value="mdy">March 4 (month first)</option>
                  </select>
                </div>
              )}
            </div>

            <div
              style={{
                ...card,
                marginTop: 16,
                borderColor: 'rgba(52,211,153,0.45)',
                background: 'rgba(52,211,153,0.07)',
              }}
            >
              <div style={{ fontWeight: 800, fontSize: '1.02rem' }}>Your cleaned file is ready</div>
              <p style={{ color: muted, fontSize: '0.88rem', lineHeight: 1.55, margin: '4px 0 12px' }}>
                {res.fullTruncated
                  ? `Free, no account. Your file has ${res.totalRows.toLocaleString()} rows. The free download has the first ${fullCount.toLocaleString()}.`
                  : `Free, no account. All ${fullCount.toLocaleString()} rows, cleaned in your browser.`}
                {usedBefore()
                  ? ' This was your free try, so download it now. If you leave or reload, the next upload asks you to sign up.'
                  : ''}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button
                  onClick={() => {
                    track('try_download_cleaned', { rows: cleaned.grid.length })
                    downloadCsv(cleaned.grid, `${base}-cleaned${cap}.csv`)
                  }}
                  style={{
                    background: grad,
                    border: 'none',
                    color: 'white',
                    borderRadius: 10,
                    padding: '11px 18px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                  }}
                >
                  Download the cleaned file (CSV)
                </button>
                <button
                  onClick={() => {
                    track('try_download_original', { rows: (full || []).length })
                    downloadCsv(full || [], `${base}-as-read${cap}.csv`)
                  }}
                  style={{
                    background: 'transparent',
                    border: '1px solid rgba(167,139,250,0.6)',
                    color: '#e9d5ff',
                    borderRadius: 10,
                    padding: '11px 18px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                  }}
                >
                  Download the rows as read (CSV)
                </button>
              </div>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))',
                gap: 14,
                marginTop: 14,
              }}
            >
              <Table rows={res.rows} label={`Before (first ${res.shown} of ${res.totalRows.toLocaleString()} rows)`} />
              <Table rows={cleaned.grid.slice(0, res.shown + 1)} label="After your fixes (first rows shown)" />
            </div>
            <div style={{ color: muted, fontSize: '0.82rem', marginTop: 8, lineHeight: 1.5 }}>
              {cleaned.notes.length
                ? `On all ${fullCount.toLocaleString()} rows: ${cleaned.notes.join(' ')}`
                : `Nothing on these ${fullCount.toLocaleString()} rows needed changing.`}{' '}
              Only the first rows are shown on screen, the download has every row listed above.
            </div>

            <div style={{ ...card, marginTop: 18 }}>
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                What is this file for?{' '}
                <span style={{ color: muted, fontWeight: 400 }}>(optional, helps us make the tool better for you)</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {[
                  'Finance or accounting',
                  'Sales or marketing',
                  'Operations',
                  'Research or study',
                  'Something else',
                ].map(s => (
                  <button
                    key={s}
                    onClick={() => pickSegment(s)}
                    aria-pressed={segment === s}
                    style={{
                      background: segment === s ? 'rgba(124,58,237,0.35)' : 'rgba(255,255,255,0.06)',
                      border: `1px solid ${segment === s ? '#a78bfa' : 'rgba(255,255,255,0.18)'}`,
                      color: 'white',
                      borderRadius: 999,
                      padding: '6px 14px',
                      cursor: 'pointer',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div style={{ color: muted, fontSize: '0.78rem', marginTop: 8 }}>
                Your answer is counted anonymously. We do not ask who you are, and the file is not stored.
              </div>
            </div>

            <TryUpgrade segment={segment} problems={res.problems.total} onSignUp={signUp} track={track} />
            {nextSteps(
              'Ready to pick?',
              'Start with the free trial. You can buy credits or a plan later, from inside the app.'
            )}
          </>
        )}

        <section style={{ marginTop: 28 }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 12px' }}>{tryContent.how.h2}</h2>
          <ol style={{ margin: 0, paddingLeft: 20, color: muted, lineHeight: 1.65, fontSize: '0.92rem' }}>
            {tryContent.how.items.map(i => (
              <li key={i.title} style={{ marginBottom: 8 }}>
                <strong style={{ color: 'white' }}>{i.title}.</strong> {i.body}
              </li>
            ))}
          </ol>
        </section>

        <section style={{ marginTop: 28 }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 6px' }}>{tryContent.account.h2}</h2>
          <p style={{ color: muted, lineHeight: 1.6, margin: '0 0 14px', maxWidth: 720 }}>{tryContent.account.intro}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))', gap: 12 }}>
            {tryContent.account.tiers.map(t => (
              <div key={t.name} style={card}>
                <div style={{ fontWeight: 800 }}>{t.name}</div>
                <div style={{ color: '#c4b5fd', fontSize: '0.8rem', margin: '2px 0 10px' }}>{t.tag}</div>
                <ul style={{ margin: 0, paddingLeft: 18, color: muted, fontSize: '0.86rem', lineHeight: 1.6 }}>
                  {t.items.map(i => (
                    <li key={i} style={{ marginBottom: 4 }}>
                      {i}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p style={{ color: muted, fontSize: '0.82rem', lineHeight: 1.6, margin: '12px 0' }}>
            {tryContent.account.note}
          </p>
          <button
            onClick={signUp}
            style={{
              background: grad,
              border: 'none',
              color: 'white',
              borderRadius: 12,
              padding: '12px 22px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {tryContent.account.cta}
          </button>
          <span style={{ color: muted, fontSize: '0.82rem', marginLeft: 12 }}>{tryContent.account.ctaNote}</span>
        </section>

        <section style={{ ...card, marginTop: 24 }}>
          <h2 style={{ fontSize: '1.05rem', fontWeight: 800, margin: '0 0 6px' }}>{tryContent.limits.h2}</h2>
          <p style={{ color: muted, fontSize: '0.88rem', lineHeight: 1.65, margin: 0 }}>{tryContent.limits.body}</p>
        </section>

        <section style={{ marginTop: 28 }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 12px' }}>{tryContent.faq.h2}</h2>
          {tryContent.faq.items.map(f => (
            <details key={f.q} style={{ ...card, padding: '12px 16px', marginBottom: 8 }}>
              <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.93rem' }}>{f.q}</summary>
              <p style={{ color: muted, fontSize: '0.88rem', lineHeight: 1.65, margin: '8px 0 0' }}>{f.a}</p>
            </details>
          ))}
        </section>

        <section style={{ marginTop: 24 }}>
          <h2 style={{ fontSize: '1.05rem', fontWeight: 800, margin: '0 0 8px' }}>Keep reading</h2>
          <ul style={{ margin: 0, paddingLeft: 20, color: muted, lineHeight: 1.8, fontSize: '0.9rem' }}>
            {tryContent.related.map(r => (
              <li key={r.href}>
                <a href={r.href} style={{ color: '#c4b5fd' }}>
                  {r.title}
                </a>
                : {r.desc}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
