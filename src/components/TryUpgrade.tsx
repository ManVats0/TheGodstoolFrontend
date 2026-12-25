// Shown under the result of the free try. It helps the visitor judge for themselves whether an account is worth it:
// what the free try cannot keep, their own numbers, and which option fits. Nothing here is a countdown, a made-up
// number or a claim about other customers.
import { useState } from 'react'
import type { CSSProperties } from 'react'
import tryContent from '../home/try-content.json'
import content from '../home/content.json'

const u = tryContent.upgrade
const muted = 'rgba(255,255,255,0.62)'
const grad = 'linear-gradient(135deg,#7c3aed,#a78bfa)'
const card: CSSProperties = { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 16, padding: 20 }
const input: CSSProperties = {
  width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.2)',
  borderRadius: 10, color: 'white', padding: '9px 12px', fontSize: '0.95rem',
}
const planPrice = (name: string) => Number((content as any).pricing.plans.find((p: any) => p.name === name)?.price) || 0

const num = (s: string) => {
  const n = Number(String(s).replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) ? n : 0
}

export default function TryUpgrade({ segment, problems, onSignUp, track }: {
  segment: string
  problems: number
  onSignUp: () => void
  track: (name: string, params?: Record<string, unknown>) => void
}) {
  const [files, setFiles] = useState('')
  const [minutes, setMinutes] = useState('')
  const [rate, setRate] = useState('')
  const f = Math.min(num(files), 1000), m = Math.min(num(minutes), 600), r = Math.min(num(rate), 1000)
  const hours = (f * 12 * m) / 60
  const lite = planPrice('Lite')
  const breakEven = r > 0 ? Math.ceil((lite / r) * 60) : 0
  const seg = (u.segments as Record<string, string>)[segment] || ''
  const repeat = f >= 3

  return (
    <section style={{ ...card, marginTop: 22, borderColor: 'rgba(167,139,250,0.45)', background: 'rgba(124,58,237,0.08)' }} data-testid="try-upgrade">
      <h2 style={{ fontSize: '1.2rem', fontWeight: 800, margin: '0 0 4px', lineHeight: 1.3 }}>{u.h2}</h2>
      {problems > 0 && (
        <p style={{ color: muted, fontSize: '0.88rem', margin: '0 0 12px' }}>
          This file had {problems.toLocaleString()} thing{problems === 1 ? '' : 's'} to fix. If the next export looks like it, you will be here again.
        </p>
      )}

      <div style={{ ...card, marginTop: 10, padding: '14px 16px' }}>
        <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{u.keep.title}</div>
        <ul style={{ margin: '8px 0 0', paddingLeft: 18, color: muted, fontSize: '0.86rem', lineHeight: 1.65 }}>
          {u.keep.items.map(i => <li key={i} style={{ marginBottom: 4 }}>{i}</li>)}
        </ul>
        {seg && <p style={{ margin: '10px 0 0', fontSize: '0.88rem', lineHeight: 1.6, color: '#e9d5ff' }} data-testid="try-segment-line">{seg}</p>}
      </div>

      <div style={{ ...card, marginTop: 12, padding: '14px 16px' }} data-testid="try-versus">
        <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{u.versus.title}</div>
        <p style={{ margin: '6px 0 0', fontSize: '0.86rem', lineHeight: 1.6, color: muted }}>{u.versus.intro}</p>
        <ul style={{ margin: '8px 0 0', paddingLeft: 18, color: muted, fontSize: '0.86rem', lineHeight: 1.65 }}>
          {u.versus.items.map(i => <li key={i} style={{ marginBottom: 4 }}>{i}</li>)}
        </ul>
      </div>

      <div style={{ ...card, marginTop: 12, padding: '14px 16px' }} data-testid="try-calc">
        <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{u.calc.title}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,170px),1fr))', gap: 10, marginTop: 10 }}>
          <label style={{ fontSize: '0.8rem', color: muted }}>{u.calc.files}
            <input inputMode="numeric" value={files} onChange={e => setFiles(e.target.value)} onBlur={() => f && track('try_calc_used', { files: f })} style={input} aria-label={u.calc.files} />
          </label>
          <label style={{ fontSize: '0.8rem', color: muted }}>{u.calc.minutes}
            <input inputMode="numeric" value={minutes} onChange={e => setMinutes(e.target.value)} style={input} aria-label={u.calc.minutes} />
          </label>
          <label style={{ fontSize: '0.8rem', color: muted }}>{u.calc.rate}
            <input inputMode="decimal" value={rate} onChange={e => setRate(e.target.value)} style={input} aria-label={u.calc.rate} />
          </label>
        </div>
        {f > 0 && m > 0 && (
          <p style={{ margin: '12px 0 0', fontSize: '0.92rem', lineHeight: 1.6 }} data-testid="try-calc-result">
            By hand that is <strong>{hours.toLocaleString(undefined, { maximumFractionDigits: 1 })} hours a year</strong>
            {r > 0 && <>, worth about <strong>${Math.round(hours * r).toLocaleString()}</strong> of your time</>}.
            {breakEven > 0 && <> At ${r} an hour, Lite (${lite} a month) pays for itself if it gives you back about <strong>{breakEven} minutes a month</strong>.</>}
          </p>
        )}
        <p style={{ margin: '8px 0 0', fontSize: '0.78rem', color: muted }}>{u.calc.note}</p>
      </div>

      <div style={{ ...card, marginTop: 12, padding: '14px 16px' }} data-testid="try-fit">
        <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{u.fit.title}</div>
        <p style={{ margin: '6px 0 0', fontSize: '0.86rem', lineHeight: 1.6, color: f > 0 && !repeat ? 'white' : muted }}>{u.fit.occasional}</p>
        <p style={{ margin: '6px 0 0', fontSize: '0.86rem', lineHeight: 1.6, color: repeat ? 'white' : muted }}>{u.fit.repeat}</p>
        <p style={{ margin: '6px 0 0', fontSize: '0.78rem', color: muted }}>{u.fit.rule}</p>
      </div>

      <div style={{ ...card, marginTop: 12, padding: '14px 16px' }} data-testid="try-paying">
        <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{u.paying.title}</div>
        <ul style={{ margin: '8px 0 0', paddingLeft: 18, color: muted, fontSize: '0.86rem', lineHeight: 1.65 }}>
          {u.paying.items.map(i => <li key={i} style={{ marginBottom: 4 }}>{i}</li>)}
        </ul>
      </div>

      <p style={{ color: '#c4b5fd', fontSize: '0.86rem', lineHeight: 1.6, margin: '14px 0 12px' }}>{u.risk}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <button onClick={() => { track('try_upgrade_trial_click', { problems, segment: segment || 'unanswered', files: f }); onSignUp() }}
          style={{ background: grad, border: 'none', color: 'white', borderRadius: 12, padding: '12px 22px', fontWeight: 700, cursor: 'pointer' }}>{u.cta}</button>
        <a href="/pricing" onClick={() => track('try_upgrade_plans_click')} style={{ color: '#e9d5ff', fontWeight: 700, fontSize: '0.9rem' }}>{u.plans}</a>
        <a href="/pricing#credits" onClick={() => track('try_upgrade_credits_click')} style={{ color: '#e9d5ff', fontWeight: 700, fontSize: '0.9rem' }}>{u.credits}</a>
      </div>
    </section>
  )
}
