// Several PDFs at once (up to MAX_PDF_BATCH) for the PDF to data page: one file after another, each with its own
// result, then one merged CSV. Used by both tabs: "any PDF table" and "bank statement".
//
// Nothing is changed quietly. Every file is read on its own with the same server routes as a single file (so each
// bank statement is still checked against its own printed balances). A file that fails does not stop the others.
// The merged CSV only stacks rows; it does not check that one statement continues from the next.

import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { API_BASE } from '../config'

export const MAX_PDF_BATCH = 10

type Kind = 'bank' | 'any'
type State = 'wait' | 'busy' | 'done' | 'error' | 'password' | 'skipped'
type Item = {
  file: File
  state: State
  msg: string
  grid: string[][] // first row is the header
  note: string // a short honest remark about this file (for example: date order guessed)
  stats: string // "42 rows, 40 proven, 2 to check"
}

const card: CSSProperties = {
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 16,
  padding: 20,
}
const muted = 'rgba(255,255,255,0.55)'
const btn: CSSProperties = {
  background: 'rgba(255,255,255,0.07)',
  border: '1px solid rgba(255,255,255,0.16)',
  color: 'white',
  borderRadius: 10,
  padding: '7px 12px',
  fontWeight: 600,
  cursor: 'pointer',
  fontSize: '0.84rem',
}
const GREEN = '#34d399',
  AMBER = '#fbbf24',
  RED = '#f87171'

const q = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
export const csvOfGrid = (g: string[][]) => g.map(r => r.map(c => q(String(c ?? ''))).join(',')).join('\n')
const stemOf = (f: File) => f.name.replace(/\.pdf$/i, '')

function save(name: string, text: string) {
  const blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

const BANK_HEAD = ['Date', 'Description', 'Ref', 'Debit', 'Credit', 'Balance', 'Check']
const label = (s: string) => (s === 'verified' ? 'verified' : s === 'flagged' ? 'needs review' : 'not checked')

// Reads one file. Returns the finished item, or a "stop" reason that ends the whole batch.
async function readOne(kind: Kind, f: File): Promise<{ item: Partial<Item>; stop?: string }> {
  try {
    const fd = new FormData()
    fd.append('file', f)
    const url = kind === 'bank' ? '/api/pdf/extract' : '/api/pdf/tables'
    const r = await fetch(`${API_BASE}${url}`, { method: 'POST', credentials: 'include', body: fd })
    const j: any = await r.json().catch(() => ({}))
    if (r.status === 401)
      return { item: { state: 'error', msg: 'Your sign-in has ended.' }, stop: 'Your sign-in has ended. Sign in again to carry on.' }
    if (r.status === 402)
      return {
        item: { state: 'error', msg: 'Not included in your plan.' },
        stop: 'PDF to data is part of the trial and the paid plans.',
      }
    if (r.status === 429)
      return {
        item: { state: 'skipped', msg: 'Paused: too many PDFs in a short time.' },
        stop: j?.error || 'Too many PDFs in a short time. Wait a few minutes and run the rest again.',
      }
    if (j?.code === 'password_required' || j?.code === 'password_wrong')
      return { item: { state: 'password', msg: 'This PDF is password protected. Open it on its own to enter the password.' } }
    if (!r.ok || j?.ok === false) return { item: { state: 'error', msg: j?.error || `Something went wrong (${r.status}).` } }
    if (kind === 'bank') {
      const rows: any[] = j.rows || []
      const grid = [BANK_HEAD, ...rows.map(x => [x.date, x.description, x.ref, x.debit ?? '', x.credit ?? '', x.balance ?? '', label(x.status)].map(v => String(v ?? '')))]
      const s = j.summary || {}
      const proven = s.verified ?? rows.filter(x => x.status === 'verified').length
      const flagged = s.flagged ?? rows.filter(x => x.status === 'flagged').length
      const unch = rows.length - proven - flagged
      return {
        item: {
          state: 'done',
          grid,
          stats: `${rows.length} rows, ${proven} proven, ${flagged} to check${unch ? `, ${unch} not checkable` : ''}`,
          note: j.dateOrderCertain === false ? 'Day and month order was guessed. Open this file to confirm it.' : '',
        },
      }
    }
    const t = (j.tables || [])[0]
    if (!t || !t.rows?.length) return { item: { state: 'error', msg: 'No table was found in this PDF.' } }
    const grid: string[][] = t.rows.map((x: string[]) => x.map(v => String(v ?? '')))
    const more = (j.tables || []).length - 1
    return {
      item: {
        state: 'done',
        grid,
        stats: `${grid.length - 1} rows, ${grid[0]?.length || 0} columns`,
        note: more > 0 || j.moreTables > 0 ? 'More tables were found. Only the first one is used here. Open this file to pick another.' : '',
      },
    }
  } catch {
    return { item: { state: 'error', msg: 'Could not reach the server.' }, stop: 'Could not reach the server. Check your connection and try again.' }
  }
}

export default function PdfBatch({
  kind,
  files,
  onReview,
  onClose,
}: {
  kind: Kind
  files: File[]
  onReview: (f: File) => void
  onClose: () => void
}) {
  const [items, setItems] = useState<Item[]>(() =>
    files.map(file => ({ file, state: 'wait' as State, msg: '', grid: [], note: '', stats: '' }))
  )
  const [stopMsg, setStopMsg] = useState('')
  const [running, setRunning] = useState(false)
  const alive = useRef(true)
  const started = useRef(false)

  const patch = (i: number, p: Partial<Item>) => setItems(a => a.map((x, k) => (k === i ? { ...x, ...p } : x)))

  const runFrom = async (indexes: number[]) => {
    setRunning(true)
    setStopMsg('')
    for (let n = 0; n < indexes.length; n++) {
      if (!alive.current) return
      const i = indexes[n]
      patch(i, { state: 'busy', msg: '' })
      const { item, stop } = await readOne(kind, files[i])
      if (!alive.current) return
      patch(i, item)
      if (stop) {
        setStopMsg(stop)
        // the files after this one were not started
        setItems(a => a.map((x, k) => (indexes.slice(n + 1).includes(k) ? { ...x, state: 'skipped', msg: 'Not started.' } : x)))
        break
      }
    }
    if (alive.current) setRunning(false)
  }

  useEffect(() => {
    alive.current = true
    if (!started.current) {
      started.current = true
      runFrom(files.map((_, i) => i))
    }
    return () => {
      alive.current = false
    }
  }, []) // eslint-disable-line

  const done = items.filter(x => x.state === 'done')
  const merge = useMemo(() => {
    if (done.length < 2) return { ok: false, why: done.length === 0 ? '' : 'Only one file was read, so there is nothing to merge.', grid: [] as string[][] }
    if (kind === 'bank') {
      const grid = [['Source file', ...BANK_HEAD], ...done.flatMap(x => x.grid.slice(1).map(r => [stemOf(x.file), ...r]))]
      return { ok: true, why: '', grid }
    }
    const sig = (g: string[][]) => `${g[0]?.length}|${(g[0] || []).map(c => c.trim().toLowerCase()).join('¦')}`
    const first = sig(done[0].grid)
    const bad = done.filter(x => sig(x.grid) !== first)
    if (bad.length)
      return {
        ok: false,
        why: `These files have different columns, so they cannot be stacked safely: ${bad.map(x => x.file.name).join(', ')}. Download each file on its own.`,
        grid: [] as string[][],
      }
    const grid = [['Source file', ...done[0].grid[0]], ...done.flatMap(x => x.grid.slice(1).map(r => [stemOf(x.file), ...r]))]
    return { ok: true, why: '', grid }
  }, [items]) // eslint-disable-line

  const color = (s: State) => (s === 'done' ? GREEN : s === 'busy' ? '#c4b5fd' : s === 'wait' || s === 'skipped' ? muted : s === 'password' ? AMBER : RED)
  const word = (s: State) =>
    s === 'done' ? 'Read' : s === 'busy' ? 'Reading…' : s === 'wait' ? 'Waiting' : s === 'skipped' ? 'Not read' : s === 'password' ? 'Password needed' : 'Failed'
  const failedIdx = items.map((x, i) => (x.state === 'error' ? i : -1)).filter(i => i >= 0)
  const skippedIdx = items.map((x, i) => (x.state === 'skipped' ? i : -1)).filter(i => i >= 0)
  const canResume = !running && (skippedIdx.length > 0 || failedIdx.length > 0) && !/sign-in|trial and the paid/.test(stopMsg)

  return (
    <div style={{ ...card, marginTop: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ fontWeight: 800 }}>
          {running ? 'Reading your PDFs one by one…' : `${done.length} of ${items.length} PDFs read`}
        </div>
        <button style={btn} onClick={onClose} disabled={running} title={running ? 'Wait until reading has finished' : ''}>
          Close
        </button>
      </div>

      {stopMsg && (
        <div
          style={{
            marginTop: 12,
            padding: '10px 12px',
            borderRadius: 10,
            background: 'rgba(248,113,113,0.08)',
            border: '1px solid rgba(248,113,113,0.4)',
            color: '#fecaca',
            lineHeight: 1.5,
          }}
        >
          {stopMsg}{' '}
          {/trial and the paid/.test(stopMsg) && (
            <a href="/pricing" style={{ color: '#fca5a5', fontWeight: 700 }}>
              See plans
            </a>
          )}
        </div>
      )}

      <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
        {items.map((x, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              gap: 10,
              alignItems: 'center',
              flexWrap: 'wrap',
              padding: '10px 12px',
              borderRadius: 12,
              border: '1px solid rgba(255,255,255,0.08)',
              background: 'rgba(255,255,255,0.02)',
            }}
          >
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{x.file.name}</div>
              <div style={{ color: muted, fontSize: '0.82rem', marginTop: 2, lineHeight: 1.45 }}>
                <span style={{ color: color(x.state), fontWeight: 700 }}>{word(x.state)}</span>
                {x.stats && ` · ${x.stats}`}
                {x.msg && ` · ${x.msg}`}
                {x.note && <div style={{ color: AMBER }}>{x.note}</div>}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {x.state === 'done' && (
                <button style={btn} onClick={() => save(`${stemOf(x.file)}.csv`, csvOfGrid(x.grid))}>
                  CSV
                </button>
              )}
              {(x.state === 'done' || x.state === 'password' || x.state === 'error') && (
                <button style={btn} onClick={() => onReview(x.file)} disabled={running}>
                  {x.state === 'done' ? 'Open and review' : 'Open on its own'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14, alignItems: 'center' }}>
        {merge.ok && (
          <button
            style={{ ...btn, background: 'linear-gradient(135deg,#7c3aed,#a78bfa)', border: 'none', fontWeight: 700 }}
            onClick={() => save(`${kind === 'bank' ? 'statements' : 'tables'}_merged.csv`, csvOfGrid(merge.grid))}
          >
            Download all {done.length} files as one CSV ({merge.grid.length - 1} rows)
          </button>
        )}
        {canResume && (
          <button style={btn} onClick={() => runFrom([...failedIdx, ...skippedIdx].sort((a, b) => a - b))}>
            Read the rest again
          </button>
        )}
      </div>
      {merge.why && <div style={{ color: AMBER, marginTop: 10, fontSize: '0.86rem', lineHeight: 1.5 }}>{merge.why}</div>}
      {merge.ok && (
        <div style={{ color: muted, marginTop: 10, fontSize: '0.84rem', lineHeight: 1.5 }}>
          The merged file lists the rows file after file, in the order shown above, with a Source file column.
          {kind === 'bank' &&
            ' Each statement was checked on its own against its own balances. We do not check that one statement continues from the next.'}
        </div>
      )}
    </div>
  )
}
