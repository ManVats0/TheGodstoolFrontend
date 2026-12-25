// "What changed, and what it means". Shows only numbers worked out from the file by the server.
// The receipt is for everyone. The insights are for paid plans. Nothing here says why a number moved.
type Receipt = {
  rows_before: number; rows_after: number; rows_removed: number
  duplicate_rows_before?: number; empty_rows_before?: number
  cells_filled?: number; filled_by_column?: { column: string; count: number }[]
  quality_before?: number; quality_after?: number
  total_changes?: { column: string; before: number; after: number; change: number }[]
  partial?: boolean
}
type Item = { kind: string; title: string; text: string }
export type Report = {
  receipt?: Receipt | null
  insights?: { items: Item[]; partial?: boolean; looked_at_rows?: number } | null
  insights_locked?: boolean
  insights_teaser?: { kind: string; title: string }[]
  notes?: { kind: string; text: string }[]
  steps?: { name: string; status: string; rowsRemoved?: number; cellsFilled?: number; rowsBefore?: number; rowsAfter?: number }[]
  earlier_runs?: number
}

const n = (x: number | undefined | null) => (typeof x === 'number' ? x.toLocaleString() : '0')
const money = (x: number) => x.toLocaleString(undefined, { maximumFractionDigits: 2 })
const stepName = (s: string) => s.replace(/_/g, ' ')

export default function ChangeReport({ report, mode = 'clean' }: { report?: Report | null; mode?: 'clean' | 'run' }) {
  const r = report?.receipt
  if (!r) return null
  const lines: string[] = []
  if (r.rows_removed > 0) {
    const parts: string[] = []
    if (r.duplicate_rows_before) parts.push(`${n(r.duplicate_rows_before)} repeated`)
    if (r.empty_rows_before) parts.push(`${n(r.empty_rows_before)} empty`)
    lines.push(`${n(r.rows_removed)} ${r.rows_removed === 1 ? 'row was' : 'rows were'} removed (${n(r.rows_before)} to ${n(r.rows_after)})${parts.length ? ': ' + parts.join(', ') : ''}.`)
  } else {
    lines.push(`No rows were removed (${n(r.rows_after)} rows).`)
  }
  if (r.cells_filled) {
    const top = (r.filled_by_column || []).slice(0, 3).map(c => `${c.column} (${n(c.count)})`).join(', ')
    lines.push(`${n(r.cells_filled)} empty ${r.cells_filled === 1 ? 'cell was' : 'cells were'} filled${top ? ': ' + top : ''}.`)
  }
  if (typeof r.quality_before === 'number' && typeof r.quality_after === 'number' && r.quality_before !== r.quality_after) {
    lines.push(`Filled cells: ${r.quality_before}% before, ${r.quality_after}% after.`)
  }
  for (const t of (r.total_changes || []).slice(0, 3)) {
    lines.push(`${t.column} total went from ${money(t.before)} to ${money(t.after)} (${t.change > 0 ? '+' : ''}${money(t.change)}).`)
  }
  const items = report?.insights?.items || []
  const notes = report?.notes || []
  const box = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }
  const dim = { color: 'rgba(255,255,255,0.4)' }
  const text = { color: 'rgba(255,255,255,0.75)' }
  return (
    <div className="mb-6 p-4 rounded-2xl text-left" style={box} data-testid="change-report">
      <p className="text-xs font-semibold mb-3" style={dim}>What changed{mode === 'run' ? ' in this run' : ''}, and what it means</p>
      <ul className="space-y-1.5 text-sm" style={text} data-testid="change-receipt">
        {lines.map((l, i) => <li key={i}>{l}</li>)}
      </ul>
      {mode === 'run' && (report?.steps || []).length > 0 && (
        <p className="text-xs mt-3" style={dim}>
          {(report!.steps || []).map(s => {
            const bits = s.rowsRemoved != null ? `${n(s.rowsRemoved)} rows removed` : s.cellsFilled != null ? `${n(s.cellsFilled)} cells filled` : s.rowsBefore != null ? `${n(s.rowsBefore)} to ${n(s.rowsAfter)} rows` : s.status
            return `${stepName(s.name)}: ${bits}`
          }).join('  ·  ')}
        </p>
      )}
      {mode === 'run' && notes.length > 0 && (
        <div className="mt-4" data-testid="run-notes">
          <p className="text-xs font-semibold mb-2" style={dim}>Compared with earlier runs</p>
          <ul className="space-y-1.5 text-sm" style={text}>{notes.map((x, i) => <li key={i}>{x.text}</li>)}</ul>
        </div>
      )}
      {mode === 'run' && notes.length === 0 && (report?.earlier_runs || 0) > 0 && (
        <p className="text-xs mt-3" style={dim} data-testid="run-usual">Nothing unusual compared with the last {report!.earlier_runs} {report!.earlier_runs === 1 ? 'run' : 'runs'}.</p>
      )}
      {items.length > 0 && (
        <div className="mt-4" data-testid="insight-list">
          <p className="text-xs font-semibold mb-2" style={dim}>Worked out from this file</p>
          <ul className="space-y-2 text-sm" style={text}>
            {items.map((it, i) => <li key={i}>{it.text}</li>)}
          </ul>
        </div>
      )}
      {report?.insights?.partial && (
        <p className="text-xs mt-3" style={dim}>This is based on the first {n(report?.insights?.looked_at_rows)} rows, not the whole file.</p>
      )}
      {r.partial && !report?.insights?.partial && (
        <p className="text-xs mt-3" style={dim}>Counts above are based on the first rows of a very large file.</p>
      )}
      {report?.insights_locked && mode === 'clean' && (
        <div className="mt-4" data-testid="insights-locked">
          {(report.insights_teaser || []).length > 0 ? (
            <>
              <p className="text-xs font-semibold mb-1" style={dim}>
                We also found {(report.insights_teaser || []).length} {(report.insights_teaser || []).length === 1 ? 'fact' : 'facts'} in this file
              </p>
              <ul className="text-sm mb-2" style={text} data-testid="insights-teaser">
                {(report.insights_teaser || []).map((t, i) => <li key={i}>{t.title}</li>)}
              </ul>
              <p className="text-xs" style={dim}>
                Paid plans and the 14-day trial show them with the numbers, worked out from your file.{' '}
                <a href="/pricing" style={{ color: '#4ade80', textDecoration: 'underline' }}>See plans</a>
              </p>
            </>
          ) : (
            <p className="text-xs" style={dim}>
              Paid plans also get totals, biggest items, month to month change, date gaps and odd rows for each file.{' '}
              <a href="/pricing" style={{ color: '#4ade80', textDecoration: 'underline' }}>See plans</a>
            </p>
          )}
        </div>
      )}
      <p className="text-xs mt-3" style={dim}>These are counts from your file. They do not say why a number changed.</p>
    </div>
  )
}
