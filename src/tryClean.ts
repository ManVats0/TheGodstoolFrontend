// Extra cleaning steps for the free try. They run in the browser on the rows the server returned, so they cost us
// no server time, and they use no AI. They follow the same simple rules as the app's own steps (see main.py):
//   standardize text: lowercase and trim spaces
//   fill missing: the median for number columns, the most common value for text columns
//   cap outliers: modified Z-score, values beyond median +/- 3.5 * MAD / 0.6745 are pulled back to that limit
// First row = header. Every step returns the new table and a plain sentence about what it did.
import type { Grid } from './pages/PdfTables'

type Result = { grid: Grid; note: string }

const num = (s: string): number | null => {
  const t = (s ?? '').trim()
  return t !== '' && /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null
}
const median = (a: number[]): number => {
  const b = [...a].sort((x, y) => x - y)
  const m = Math.floor(b.length / 2)
  return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2
}
// A column counts as numbers when at least 80% of its filled cells are plain numbers.
export const numericColumns = (g: Grid): boolean[] =>
  (g[0] || []).map((_, j) => {
    let filled = 0
    let nums = 0
    for (let i = 1; i < g.length; i++) {
      const v = (g[i][j] ?? '').trim()
      if (v === '') continue
      filled++
      if (num(v) !== null) nums++
    }
    return filled > 0 && nums / filled >= 0.8
  })
const show = (x: number) => String(Math.round(x * 1e6) / 1e6)

export const standardizeText = (g: Grid): Result => {
  const numeric = numericColumns(g)
  let n = 0
  const out = g.map((r, i) =>
    i === 0
      ? r
      : r.map((c, j) => {
          if (numeric[j]) return c
          const t = c.trim().toLowerCase()
          if (t !== c) n++
          return t
        })
  )
  return { grid: out, note: n ? `Made ${n} text cells lowercase and trimmed.` : 'No text needed changing.' }
}

export const fillMissing = (g: Grid): Result => {
  const numeric = numericColumns(g)
  let n = 0
  const fills = (g[0] || []).map((_, j) => {
    const vals = g.slice(1).map(r => (r[j] ?? '').trim())
    const filled = vals.filter(v => v !== '')
    if (!filled.length) return ''
    if (numeric[j]) return show(median(filled.map(v => num(v) as number)))
    const count = new Map<string, number>()
    for (const v of filled) count.set(v, (count.get(v) || 0) + 1)
    let best = ''
    let bc = 0
    for (const [v, c] of count) if (c > bc) ((best = v), (bc = c))
    return best
  })
  const out = g.map((r, i) =>
    i === 0
      ? r
      : r.map((c, j) => {
          if (c.trim() !== '' || fills[j] === '') return c
          n++
          return fills[j]
        })
  )
  return {
    grid: out,
    note: n ? `Filled ${n} blank cells (median for numbers, most common value for text).` : 'No blank cells to fill.',
  }
}

export const capOutliers = (g: Grid): Result => {
  const numeric = numericColumns(g)
  let n = 0
  const out = g.map(r => [...r])
  ;(g[0] || []).forEach((_, j) => {
    if (!numeric[j]) return
    const vals = g.slice(1).map(r => num(r[j] ?? ''))
    const real = vals.filter((v): v is number => v !== null)
    if (!real.length) return
    const med = median(real)
    const mad = median(real.map(v => Math.abs(v - med)))
    if (mad === 0) return
    const lo = med - (3.5 * mad) / 0.6745
    const hi = med + (3.5 * mad) / 0.6745
    vals.forEach((v, k) => {
      if (v === null) return
      if (v < lo) ((out[k + 1][j] = show(lo)), n++)
      else if (v > hi) ((out[k + 1][j] = show(hi)), n++)
    })
  })
  return { grid: out, note: n ? `Pulled ${n} extreme values back to the normal range.` : 'No extreme values found.' }
}
