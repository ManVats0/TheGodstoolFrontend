// The redesigned homepage sections: hero picture, demo, how it works, feature cards, integrations,
// alerts, security, pricing, final call to action and footer.
// The words come from content.json, which scripts/home-static.mjs also writes into the static homepage.

import { useRef, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { track } from '../analytics'
import content from './content.json'
import { LOGOS } from './logos'
import { DiagramJourney } from '../blog/diagrams'
import heroImg from './img/hero-analysis.webp'
import pipelineImg from './img/pipeline-builder.webp'
import pipelineImgSmall from './img/pipeline-builder-667.webp'
import featAnalysis from './img/feat-analysis.webp'
import featPipeline from './img/feat-pipeline.webp'
import featNl from './img/feat-nl.webp'
import featQuality from './img/feat-quality.webp'
import featSchedule from './img/feat-schedule.webp'
import featAlerts from './img/feat-alerts.webp'
import featSql from './img/feat-sql.webp'
import clipRule from '../preview_B_stats_reveal.mp4'
import clipSql from '../preview_A_sql_reveal.mp4'
import './home.css'

type IconType = ComponentType<{ name: string; size?: number; color?: string }>

const FEATURE_IMG: Record<string, { src: string; alt: string }> = {
  analysis: { src: featAnalysis, alt: 'Analysis screen showing 37,880 rows, 206 duplicate rows and 15 outliers found' },
  pipeline: { src: featPipeline, alt: 'Pipeline builder with a source, a destination and a Run Now button' },
  nl: { src: featNl, alt: 'A plain English instruction, remove rows where any numeric column is negative, turned into a pipeline step' },
  quality: { src: featQuality, alt: 'Cleaning options with Remove Duplicates and Cap Outliers marked as detected' },
  schedule: { src: featSchedule, alt: 'Execution schedule options: manual, every few minutes, hourly, daily or weekly' },
  alerts: { src: featAlerts, alt: 'Pipeline toolbar with a Schema: All Clear badge and an Alert button' },
  sql: { src: featSql, alt: 'Live SQL translation showing the query behind the cleaning steps' },
  pdf: { src: '/pdf-to-table-example.webp', alt: 'A PDF bank statement turned into a table with every row checked' },
}

function Frame({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div className="hm2-frame">
      <div className="hm2-frame-bar" aria-hidden="true">
        <i />
        <i />
        <i />
        {label && <span>{label}</span>}
      </div>
      {children}
    </div>
  )
}

/* ───────────── Hero picture (right side) ───────────── */
export function HeroVisual() {
  const h = content.hero
  return (
    <figure className="hm2-hero-fig">
      <div className="hm2-hero-first">
        <Frame label="app.thegodstool.com">
          <img src={heroImg} alt={h.shotAlt} width={1341} height={352} decoding="async" fetchPriority="high" />
        </Frame>
      </div>
      <div className="hm2-hero-second">
        <Frame>
          <img src={pipelineImg} srcSet={`${pipelineImgSmall} 667w, ${pipelineImg} 1334w`} sizes="(max-width: 700px) 92vw, 560px" alt="The pipeline builder screen of The God's Tool: pick a source, a destination, then add a transformation, schedule or alert" width={1334} height={564} loading="lazy" decoding="async" />
        </Frame>
      </div>
      <figcaption>{h.shotCaption}</figcaption>
    </figure>
  )
}

/* ───────────── Product demo ───────────── */
const CLIPS = [
  {
    id: 'rule',
    label: 'Describe a fix in plain English',
    src: clipRule,
    caption: 'An instruction typed in plain words becomes a pipeline step. The run takes 37,880 rows to 37,768.',
  },
  {
    id: 'sql',
    label: 'Pick fixes and see the SQL',
    src: clipSql,
    caption: 'Detected fixes are ticked for you. "View SQL" shows the exact query before it runs.',
  },
]

export function DemoSection({ onTry }: { onTry: () => void }) {
  const d = content.demo
  const [i, setI] = useState(0)
  const vid = useRef<HTMLVideoElement>(null)
  const clip = CLIPS[i]
  const toggle = () => {
    const v = vid.current
    if (!v) return
    if (v.paused) void v.play()
    else v.pause()
  }
  return (
    <section id="demo" className="hm-sec hm2-demo" aria-labelledby="hm-demo">
      <header className="hm-head">
        <span className="hm-eyebrow">{d.eyebrow}</span>
        <h2 id="hm-demo">{d.h2}</h2>
        <p>{d.body}</p>
      </header>
      <div className="hm2-demo-grid">
        <div>
          <div className="hm2-tabs" role="tablist" aria-label="Demo clips">
            {CLIPS.map((c, n) => (
              <button
                key={c.id}
                role="tab"
                aria-selected={n === i}
                className={n === i ? 'on' : ''}
                onClick={() => {
                  setI(n)
                  track('demo_clip_select', { clip: c.id })
                }}
              >
                {c.label}
              </button>
            ))}
          </div>
          <Frame label="Sample data">
            <button className="hm2-video" onClick={toggle} aria-label="Play or pause the demo">
              <video
                key={clip.id}
                ref={vid}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label={clip.caption}
              >
                <source src={clip.src} type="video/mp4" />
              </video>
            </button>
          </Frame>
          <p className="hm2-cap">{clip.caption}</p>
        </div>
        <div className="hm2-demo-side">
          <ul className="hm-points">
            {d.points.map(p => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <button className="cta-btn" onClick={onTry}>
            {d.cta}
          </button>
          <p className="hm-small">{d.note}</p>
        </div>
      </div>
    </section>
  )
}

/* ───────────── How it works ───────────── */
export function HowSection({ Icon, onTry }: { Icon: IconType; onTry: () => void }) {
  const s = content.steps
  return (
    <section id="how" className="hm-sec hm-tint" aria-labelledby="hm-how">
      <div className="hm2-wide">
        <header className="hm-head">
          <h2 id="hm-how">{s.h2}</h2>
        </header>
        <ol className="hm2-how">
          {s.items.map((it, n) => (
            <li key={it.title}>
              <div className="hm2-how-top">
                <span className="hm2-how-icon">
                  <Icon name={it.icon} size={28} />
                </span>
                <span className="hm2-how-n">Step {n + 1}</span>
              </div>
              <h3>{it.title}</h3>
              <p>{it.body}</p>
            </li>
          ))}
        </ol>
        <div className="hm-center">
          <button className="cta-btn" onClick={onTry}>
            {content.hero.primary}
          </button>
        </div>
      </div>
    </section>
  )
}

/* ───────────── Why not a chat AI ───────────── */
export function WhySection({ onTry }: { onTry: () => void }) {
  const w = content.why
  return (
    <section id="why" className="hm-sec hm-tint" aria-labelledby="hm-why">
      <div className="hm2-wide">
        <header className="hm-head">
          <h2 id="hm-why">{w.h2}</h2>
          <p>{w.intro}</p>
        </header>
        <div className="hm2-cmp" role="table" aria-label={w.h2}>
          <div className="hm2-cmp-row hm2-cmp-head" role="row">
            <span role="columnheader" />
            <span role="columnheader">{w.head[0]}</span>
            <span role="columnheader">{w.head[1]}</span>
          </div>
          {w.rows.map(r => (
            <div className="hm2-cmp-row" role="row" key={r[0]}>
              <strong role="rowheader">{r[0]}</strong>
              <span role="cell" data-l={w.head[0]}>
                {r[1]}
              </span>
              <span role="cell" data-l={w.head[1]} className="hm2-cmp-us">
                {r[2]}
              </span>
            </div>
          ))}
        </div>
        <p className="hm-small hm-center">{w.fair}</p>
        <p className="hm-center hm2-cmp-trust">{w.trust}</p>
        <div className="hm-center">
          <button
            className="cta-btn"
            onClick={() => {
              track('why_cta_click')
              onTry()
            }}
          >
            {w.cta}
          </button>
        </div>
      </div>
    </section>
  )
}

/* ───────────── The deal, in order ───────────── */
export function DealSection({ Icon, onTry, onRegister }: { Icon: IconType; onTry: () => void; onRegister: () => void }) {
  const d = content.deal
  return (
    <section id="deal" className="hm-sec" aria-labelledby="hm-deal">
      <div className="hm2-wide">
        <header className="hm-head">
          <h2 id="hm-deal">{d.h2}</h2>
          <p>{d.intro}</p>
        </header>
        <ol className="hm2-how">
          {d.items.map(it => (
            <li key={it.title}>
              <div className="hm2-how-top">
                <span className="hm2-how-icon">
                  <Icon name={it.icon} size={28} />
                </span>
                <span className="hm2-how-n">{it.when}</span>
              </div>
              <h3>{it.title}</h3>
              <p>{it.body}</p>
            </li>
          ))}
        </ol>
        <div className="hm2-win">
          <h3>{d.winH}</h3>
          <ul>
            {d.wins.map(w => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          <p className="hm-small">{d.limits}</p>
        </div>
        <div className="hm-center">
          <button
            className="cta-btn"
            onClick={() => {
              track('deal_cta_click', { cta: 'try' })
              onTry()
            }}
          >
            {d.cta}
          </button>{' '}
          <button
            className="cta-btn-outline"
            onClick={() => {
              track('deal_cta_click', { cta: 'trial' })
              onRegister()
            }}
          >
            {d.cta2}
          </button>
        </div>
      </div>
    </section>
  )
}

/* ───────────── Feature cards ───────────── */
export function FeatureCards({ Icon }: { Icon: IconType }) {
  const f = content.features
  return (
    <section id="features" className="hm-sec" aria-labelledby="hm-features">
      <header className="hm-head">
        <h2 id="hm-features">{f.h2}</h2>
        <p>{f.intro}</p>
      </header>
      <div className="hm2-features">
        {f.items.map(it => {
          const shot = 'img' in it && it.img ? FEATURE_IMG[it.img] : undefined
          return (
            <article key={it.title} className={`hm2-fcard${shot ? '' : ' plain'}`}>
              {shot && (
                <div className="hm2-fshot">
                  <img src={shot.src} alt={shot.alt} loading="lazy" decoding="async" />
                </div>
              )}
              <div className="hm2-fbody">
                <span className="hm-icon">
                  <Icon name={it.icon} size={24} />
                </span>
                <h3>{it.title}</h3>
                <p>{it.body}</p>
                {'href' in it && it.href && (
                  <a className="hm-priv-link" href={it.href}>
                    {it.link} →
                  </a>
                )}
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

/* ───────────── Integrations grid ───────────── */
function Logo({ id }: { id: string }) {
  if (LOGOS[id]) {
    const l = LOGOS[id]
    return (
      <svg viewBox="0 0 24 24" width="30" height="30" role="img" aria-hidden="true">
        <path d={l.path} fill={l.hex} />
      </svg>
    )
  }
  // Generic marks for sources that are a file type or an API rather than a brand.
  const common = { fill: 'none', stroke: '#a78bfa', strokeWidth: 1.8, strokeLinecap: 'round' as const }
  if (id === 'csv')
    return (
      <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" {...common}>
        <path d="M6 3h8l4 4v14H6z" />
        <path d="M14 3v4h4M9 12h6M9 16h6" />
      </svg>
    )
  if (id === 'rest')
    return (
      <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" {...common}>
        <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />
      </svg>
    )
  // AWS has no logo in the open icon set, so show its name as a plain mark.
  return (
    <span className="hm2-wordmark" aria-hidden="true">
      aws
    </span>
  )
}

export function IntegrationsSection() {
  const g = content.integrations
  return (
    <section id="integrations" className="hm-sec hm-tint" aria-labelledby="hm-int">
      <div className="hm2-wide">
        <header className="hm-head">
          <h2 id="hm-int">{g.h2}</h2>
          <p>{g.intro}</p>
        </header>
        <ul className="hm2-int">
          {g.items.map(it => (
            <li key={it.id}>
              <Logo id={it.id} />
              <strong>{it.name}</strong>
              <span>{it.note}</span>
            </li>
          ))}
        </ul>
        <p className="hm-small hm-center">{g.privateDb}</p>
        <p className="hm-small hm-center">{g.foot}</p>
      </div>
    </section>
  )
}

/* ───────────── Data reliability and alerts ───────────── */
export function AlertsSection({ Icon }: { Icon: IconType }) {
  const a = content.alerts
  return (
    <section id="alerts" className="hm-sec" aria-labelledby="hm-alerts">
      <header className="hm-head">
        <span className="hm-eyebrow">Data reliability</span>
        <h2 id="hm-alerts">{a.h2}</h2>
        <p>{a.body}</p>
      </header>
      <div className="hm2-alerts">
        <div className="hm2-alert-list">
          {a.items.map(it => (
            <div key={it.title} className="hm-card">
              <span className="hm-icon">
                <Icon name={it.icon} size={22} />
              </span>
              <h3>{it.title}</h3>
              <p>{it.desc}</p>
            </div>
          ))}
        </div>
        <div className="hm2-alert-demo">
          <Frame>
            <img src={pipelineImg} alt={a.shotAlt} loading="lazy" decoding="async" />
          </Frame>
          <div className="hm2-mail">
            <span className="hm2-mail-label">{a.mailLabel}</span>
            <div className="hm2-mail-row">
              <Icon name="mail" size={20} />
              <div>
                <div>
                  <b>{a.mailFrom}</b> → {a.mailTo}
                </div>
                <small>{a.mailLine}</small>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ───────────── Security ───────────── */
export function SecuritySection({ Icon }: { Icon: IconType }) {
  const s = content.security
  return (
    <section id="security" className="hm-sec" aria-labelledby="hm-security">
      <div className="hm2-secure">
        <div className="hm2-secure-text">
          <span className="hm-eyebrow">{s.eyebrow}</span>
          <h2 id="hm-security">{s.h2}</h2>
          <ul className="hm2-secure-list">
            {s.items.map(it => (
              <li key={it.title}>
                <span className="hm2-secure-icon">
                  <Icon name={it.icon} size={20} />
                </span>
                <div>
                  <h3>{it.title}</h3>
                  <p>{it.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="hm-small">
            <a className="hm-priv-link" href={s.href}>
              {s.link} →
            </a>
            <br />
            <a className="hm-priv-link" href="/privacy.html">
              {s.policy} →
            </a>
            <br />
            <a className="hm-priv-link" href="/accuracy.html#privacy-test">
              See the privacy test results →
            </a>
          </p>
        </div>
        <figure className="hm2-secure-fig">
          <DiagramJourney />
          <figcaption>{s.figCaption}</figcaption>
        </figure>
      </div>
    </section>
  )
}

/* ───────────── Pricing ───────────── */
export function PricingSection({ onTry, onRegister, onQuote }: { onTry: () => void; onRegister: () => void; onQuote: () => void }) {
  const p = content.pricing
  const plans = [
    { name: p.free.name, price: p.free.price, features: p.free.features, featured: false, free: true },
    ...p.plans.map(x => ({ ...x, free: false })),
  ]
  return (
    <section id="pricing" className="hm-sec hm-tint" aria-labelledby="hm-pricing">
      <div className="hm2-wide">
        <header className="hm-head">
          <span className="hm-eyebrow">Pricing</span>
          <h2 id="hm-pricing">{p.h2}</h2>
          <p>{p.sub}</p>
        </header>
        <div className="hm2-plans">
          {plans.map(pl => (
            <div key={pl.name} className={`hm2-plan${pl.featured ? ' rec' : ''}`}>
              {pl.featured && <span className="hm2-badge">{p.recommendedLabel}</span>}
              <h3>{pl.name}</h3>
              <div className="hm2-price">
                <b>${pl.price}</b>
                <span>/month</span>
              </div>
              <ul>
                {pl.features.map(f => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <button
                className={pl.featured ? 'cta-btn' : 'cta-btn-outline'}
                onClick={() => {
                  track('pricing_cta_click', { plan: pl.name })
                  if (pl.free) onTry()
                  else onRegister()
                }}
              >
                {pl.free ? 'Try it free' : 'Start the 14-day trial'}
              </button>
            </div>
          ))}
        </div>
        <div className="hm2-pay">
          <div>
            <strong>{p.creditsTitle}</strong>
            <span>{p.creditsBody}</span>
          </div>
          <div>
            <strong>Free trial</strong>
            <span>{p.trialNote}</span>
          </div>
        </div>
        <p className="hm-small hm-center">{p.privacyLine}</p>
        <p className="hm-small hm-center">
          Want proof before you pay? <a href="/accuracy.html">Read our test results</a>, including what it still gets wrong.
        </p>
        <p className="hm-small hm-center">
          {p.foot} Need more than Team?{' '}
          <a
            href="#quote"
            onClick={e => {
              e.preventDefault()
              onQuote()
            }}
            className="hm-priv-link"
          >
            Get a quote →
          </a>
        </p>
      </div>
    </section>
  )
}

/* ───────────── Final call to action ───────────── */
export function FinalCta({ onRegister, onTry }: { onRegister: () => void; onTry: () => void }) {
  const c = content.cta
  return (
    <section className="hm-sec hm2-final" aria-labelledby="hm-final">
      <h2 id="hm-final">{c.h2}</h2>
      <p>{c.body}</p>
      <p className="hm-small hm-center">
        {c.privacyLine} <a href="/accuracy.html">See our accuracy and privacy test results</a>
      </p>
      <div className="hm2-final-btns">
        <button
          className="cta-btn"
          onClick={() => {
            track('final_cta_click', { cta: 'get_started' })
            onRegister()
          }}
        >
          {c.button}
        </button>
      </div>
      <button className="hm-link" onClick={onTry}>
        {c.secondary} →
      </button>
    </section>
  )
}

/* ───────────── Footer ───────────── */
export function HomeFooter({ logo, onQuote }: { logo: string; onQuote: () => void }) {
  const f = content.footer
  return (
    <footer className="hm2-footer">
      <div className="hm2-footer-grid">
        <div className="hm2-footer-brand">
          <div className="hm2-footer-logo">
            <img src={logo} alt="The God's Tool" width={26} height={26} />
            <span>The God's Tool</span>
          </div>
          <p>{f.tag}</p>
          <p>
            {content.hero.founder} <a href="/about.html">About</a>
          </p>
          <a href={`mailto:${f.email}`}>{f.email}</a>
          <div className="hm2-social">
            <a href="https://www.youtube.com/@TheGodsTool-DataPipeline" target="_blank" rel="noreferrer" aria-label="YouTube">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.51 3.5 12 3.5 12 3.5s-7.51 0-9.38.56A3.02 3.02 0 0 0 .5 6.2 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.8 3.02 3.02 0 0 0 2.12 2.14c1.87.56 9.38.56 9.38.56s7.51 0 9.38-.56a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.8ZM9.75 15.5v-7l6.27 3.5-6.27 3.5Z" />
              </svg>
            </a>
            <a href="https://x.com/TheGodsToojsg0" target="_blank" rel="noreferrer" aria-label="X">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.9 2H22l-7.6 8.7L23.3 22h-7.1l-5.6-6.9L4.2 22H1l8.2-9.3L.8 2h7.3l5 6.4L18.9 2Zm-1.2 18h1.9L7.4 4H5.3l12.4 16Z" />
              </svg>
            </a>
          </div>
        </div>
        {f.groups.map(g => (
          <nav key={g.title} aria-label={g.title}>
            <h3>{g.title}</h3>
            <ul>
              {g.links.map(([label, href]) => (
                <li key={href}>
                  {href === '/#quote' ? (
                    <a
                      href="#quote"
                      onClick={e => {
                        e.preventDefault()
                        onQuote()
                      }}
                    >
                      {label}
                    </a>
                  ) : (
                    <a href={href}>{label}</a>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className="hm2-google">{f.google}</p>
      <p className="hm2-copy">© 2026 The God's Tool</p>
    </footer>
  )
}
