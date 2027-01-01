// Plans and payment: plan cards, credits top-up, and the Razorpay checkout. begin_checkout and purchase events are sent for analytics.

import { track } from '../analytics'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCredits } from '../credits'
import { onSite, signInUrl } from '../hosts'
import content from '../home/content.json'

type Cycle = 'monthly' | 'yearly'

const PLANS = [
  {
    key: 'lite',
    forWho: "For occasional jobs, one person, a few AI actions a day.",
    usdMonthly: 19,
    name: 'Lite',
    monthlyPrice: '₹774',
    yearlyPrice: '₹8,256',
    aiPerDay: 4,
    userLimit: 1,
    features: ['All data sources', 'Full pipeline builder', 'CSV cleaning', 'SQL translator'],
    color: '#6366f1',
    bg: 'rgba(99,102,241,0.08)',
    border: 'rgba(99,102,241,0.25)',
  },
  {
    key: 'starter',
    forWho: "For one analyst who cleans data every week.",
    usdMonthly: 39,
    name: 'Starter',
    monthlyPrice: '₹1,634',
    yearlyPrice: '₹17,114',
    aiPerDay: 35,
    userLimit: 1,
    features: ['Everything in Lite', 'Email support'],
    color: '#22d3ee',
    bg: 'rgba(34,211,238,0.08)',
    border: 'rgba(34,211,238,0.25)',
    badge: 'Recommended',
    highlight: true,
  },
  {
    key: 'pro',
    forWho: "For a few people sharing the same cleaning steps.",
    usdMonthly: 79,
    name: 'Pro',
    monthlyPrice: '₹3,354',
    yearlyPrice: '₹36,034',
    aiPerDay: 110,
    userLimit: 5,
    features: ['Everything in Starter', 'Priority support'],
    color: '#a78bfa',
    bg: 'rgba(124,58,237,0.08)',
    border: 'rgba(124,58,237,0.3)',
  },
  {
    key: 'team',
    forWho: "For a team that works in the app all day.",
    usdMonthly: 199,
    name: 'Team',
    monthlyPrice: '₹6,794',
    yearlyPrice: '₹72,154',
    aiPerDay: 150,
    userLimit: 15,
    features: ['Everything in Pro', 'Priority support'],
    color: '#34d399',
    bg: 'rgba(52,211,153,0.08)',
    border: 'rgba(52,211,153,0.25)',
  },
  {
    key: 'enterprise',
    forWho: "For large teams. Priced with you.",
    usdMonthly: null as number | null,
    name: 'Enterprise',
    monthlyPrice: '₹42,914',
    yearlyPrice: '₹4,11,940',
    aiPerDay: 500,
    userLimit: 100,
    features: ['Everything in Team', 'Dedicated support'],
    color: '#fbbf24',
    bg: 'rgba(251,191,36,0.08)',
    border: 'rgba(251,191,36,0.25)',
  },
]

// Plans/cycles that exceed Razorpay's current transaction cap (₹50k domestic, ₹30k international).
// These route to Contact Sales instead of checkout. Remove entries here once Razorpay raises the limit.
const CONTACT_SALES_ONLY: Record<string, Cycle[]> = {
  enterprise: ['monthly', 'yearly'],
  team: ['yearly'],
}

type Cur = 'INR' | 'USD'

// India sees rupees, everyone else sees dollars. The browser's time zone and language decide, nothing is sent
// anywhere, and the visitor can always switch with the buttons on the page.
function detectCurrency(): Cur {
  try {
    const saved = localStorage.getItem('gt_currency')
    if (saved === 'INR' || saved === 'USD') return saved
  } catch {
    /* no storage */
  }
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
    if (tz === 'Asia/Calcutta' || tz === 'Asia/Kolkata') return 'INR'
  } catch {
    /* ignore */
  }
  try {
    const lang = (navigator.language || '').toLowerCase()
    if (lang === 'en-in' || lang.startsWith('hi')) return 'INR'
  } catch {
    /* ignore */
  }
  return 'USD'
}

// Yearly and enterprise dollar prices are not published, so those go to a quote instead of showing a made-up number.
function requiresContactSales(planKey: string, cycle: Cycle, cur: Cur = 'INR') {
  if (cur === 'USD' && (cycle === 'yearly' || planKey === 'enterprise')) return true
  return CONTACT_SALES_ONLY[planKey]?.includes(cycle) ?? false
}

const isSignedIn = () => {
  try {
    return !!localStorage.getItem('datapro_token')
  } catch {
    return false
  }
}

// Signed-out visitors go to sign-up and come back here afterwards, instead of being dropped on the homepage.
function sendToSignUp(navigate: (to: string) => void) {
  if (onSite()) {
    window.location.assign(signInUrl({ after: '/pricing' }))
    return
  }
  try {
    localStorage.setItem('gt_after_login', '/pricing')
  } catch {
    /* ignore */
  }
  navigate('/?signin=1')
}

export default function Pricing() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [cycle, setCycle] = useState<Cycle>('monthly')
  const [cur, setCur] = useState<Cur>(detectCurrency)
  const pickCurrency = (c: Cur) => {
    setCur(c)
    try {
      localStorage.setItem('gt_currency', c)
    } catch {
      /* ignore */
    }
  }
  const signedIn = isSignedIn()
  const [customAmount, setCustomAmount] = useState('')
  const [customAmountUSD, setCustomAmountUSD] = useState('')
  const [customCurrency, setCustomCurrency] = useState<'INR' | 'USD'>(cur)
  const [customLoading, setCustomLoading] = useState(false)
  const [customError, setCustomError] = useState('')
  const { rates } = useCredits()
  const customAmountNum = customCurrency === 'USD' ? Number(customAmountUSD) : Number(customAmount)
  const customSym = customCurrency === 'USD' ? '$' : '\u20B9'
  const previewCredits = customAmountNum > 0 ? Math.floor(customAmountNum / rates[customCurrency].perCredit + 1e-9) : 0

  // /pricing#credits jumps straight to the top-up box
  useEffect(() => {
    if (window.location.hash === '#credits')
      setTimeout(() => document.getElementById('credits')?.scrollIntoView({ behavior: 'smooth' }), 300)
  }, [])

  // Approximate display-only conversion rate. This is NOT what the person
  // is actually charged — Razorpay/the card network applies the real rate
  // at settlement time. Update this periodically so the estimate stays
  // reasonably close; it's cosmetic, not the source of truth for billing.
  const USD_TO_INR_RATE = 83

  useEffect(() => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    document.body.appendChild(script)
    return () => {
      document.body.removeChild(script)
    }
  }, [])

  const handleSubscribe = async (planKey: string) => {
    setError('')

    // ── Payment cap guard ───────────────────────────────────────────────
    // Razorpay checkout is skipped for plan/cycle combos above the current
    // transaction cap. The Razorpay code below is untouched and still runs
    // normally for every other plan — this only intercepts the capped ones.
    if (requiresContactSales(planKey, cycle, cur)) {
      navigate(`/contact?intent=sales&plan=${planKey}&billing=${cycle}`)
      return
    }
    // ────────────────────────────────────────────────────────────────────

    const token = localStorage.getItem('datapro_token')
    if (!token) {
      sendToSignUp(navigate)
      return
    }
    setLoading(planKey)

    try {
      const res = await fetch(`${import.meta.env.VITE_AUTH_URL}/api/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ planKey, billingCycle: cycle, currency: cur }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to create subscription')
        setLoading(null)
        return
      }

      const { subscriptionId, key } = data
      const shown = PLANS.find(p => p.key === planKey)
      const value =
        cur === 'INR'
          ? Number(String(cycle === 'monthly' ? shown?.monthlyPrice : shown?.yearlyPrice).replace(/[^0-9]/g, '')) ||
            undefined
          : shown?.usdMonthly || undefined
      track('begin_checkout', { plan: planKey, billing_cycle: cycle, currency: cur, value })
      try {
        sessionStorage.setItem('gt_checkout', JSON.stringify({ plan: planKey, cycle, currency: cur, value }))
      } catch {
        /* ignore */
      }

      const rzp = new (window as any).Razorpay({
        key,
        subscription_id: subscriptionId,
        name: "The God's Tool",
        description: PLANS.find(p => p.key === planKey)?.name + ' Plan',
        handler: async (response: any) => {
          const verifyRes = await fetch(`${import.meta.env.VITE_AUTH_URL}/api/verify-payment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ ...response, planKey, billingCycle: cycle }),
          })
          const verifyData = await verifyRes.json()
          if (verifyData.success) {
            localStorage.setItem('datapro_plan', planKey)
            try { sessionStorage.setItem('gt_pay_ok', String(response.razorpay_payment_id)) } catch { /* ignore */ }
            // ← CHANGED: Redirect to thank you page instead of home
            window.location.href = `/thank-you?payment=${encodeURIComponent(response.razorpay_payment_id)}`
          } else {
            setError(
              `We received your payment but could not activate your plan yet. It should activate within a few minutes. If it does not, contact support with payment ID ${response.razorpay_payment_id}.`
            )
          }
          setLoading(null)
        },
        modal: {
          ondismiss: () => {
            track('checkout_closed', { plan: planKey })
            setLoading(null)
          },
        },
        prefill: { email: localStorage.getItem('datapro_email') || '' },
        theme: { color: '#7c3aed' },
      })
      rzp.on('payment.failed', (resp: any) => {
        track('payment_failed', {
          plan: planKey,
          reason: String(resp?.error?.reason || resp?.error?.code || 'unknown'),
        })
      })
      rzp.open()
    } catch (err) {
      setError('Cannot connect to server.')
      setLoading(null)
    }
  }

  const handleINRChange = (val: string) => {
    setCustomAmount(val)
    setCustomCurrency('INR')
    const n = Number(val)
    setCustomAmountUSD(n > 0 ? (n / USD_TO_INR_RATE).toFixed(2) : '')
  }

  const handleUSDChange = (val: string) => {
    setCustomAmountUSD(val)
    setCustomCurrency('USD')
    setCustomAmount('') // per spec: INR box goes blank when typing in USD
  }

  const handleCustomPayment = async () => {
    setCustomError('')
    const amountNum = customCurrency === 'USD' ? Number(customAmountUSD) : Number(customAmount)
    if (!amountNum || amountNum <= 0) {
      setCustomError('Enter a valid amount')
      return
    }
    const lim = rates[customCurrency]
    if (amountNum < lim.min) {
      setCustomError(`The minimum top-up is ${customSym}${lim.min.toLocaleString('en-IN')}.`)
      return
    }
    if (amountNum > lim.max) {
      setCustomError(
        `The maximum single top-up is ${customSym}${lim.max.toLocaleString('en-IN')}. For more, contact us.`
      )
      return
    }
    const token = localStorage.getItem('datapro_token')
    if (!token) {
      sendToSignUp(navigate)
      return
    }
    setCustomLoading(true)

    try {
      const res = await fetch(`${import.meta.env.VITE_AUTH_URL}/api/create-custom-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ amount: amountNum, currency: customCurrency }),
      })
      const data = await res.json()
      if (!res.ok) {
        setCustomError(data.error || 'Failed to create payment')
        setCustomLoading(false)
        return
      }

      const { orderId, key } = data
      track('begin_checkout', { plan: 'credits', currency: customCurrency, value: amountNum })

      const rzp = new (window as any).Razorpay({
        key,
        order_id: orderId,
        name: "The God's Tool",
        description: `${(Number(data.credits) || 0).toLocaleString('en-IN')} AI credits`,
        handler: async (response: any) => {
          const verifyRes = await fetch(`${import.meta.env.VITE_AUTH_URL}/api/verify-custom-payment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(response),
          })
          const verifyData = await verifyRes.json()
          if (verifyData.success) {
            setCustomAmount('')
            try { sessionStorage.setItem('gt_pay_ok', String(response.razorpay_payment_id)) } catch { /* ignore */ }
            // ← CHANGED: Redirect to thank-you page (tailored credits message)
            // instead of alert(), matching handleSubscribe's pattern above.
            window.location.href = `/thank-you?type=credits&currency=${customCurrency}&amount=${amountNum}&payment=${encodeURIComponent(response.razorpay_payment_id)}`
          } else {
            setCustomError(
              `We received your payment but could not confirm it yet. Your credits will appear shortly. If they do not, contact support with payment ID ${response.razorpay_payment_id}.`
            )
          }
          setCustomLoading(false)
        },
        modal: {
          ondismiss: () => {
            track('checkout_closed', { plan: 'credits' })
            setCustomLoading(false)
          },
        },
        prefill: { email: localStorage.getItem('datapro_email') || '' },
        theme: { color: '#7c3aed' },
      })
      rzp.on('payment.failed', (resp: any) => {
        track('payment_failed', {
          plan: 'credits',
          reason: String(resp?.error?.reason || resp?.error?.code || 'unknown'),
        })
        setCustomError(
          `Payment failed: ${resp?.error?.description || 'please try again'}. If money was deducted, your bank refunds it automatically, usually within 5 to 7 days.`
        )
        setCustomLoading(false)
      })
      rzp.open()
    } catch (err) {
      setCustomError('Cannot connect to server.')
      setCustomLoading(false)
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#07050f',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '40px 16px',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: '32px' }}>
        <div
          style={{
            fontSize: '2.8rem',
            fontWeight: 900,
            fontFamily: 'inherit',
            color: '#ffffff',
          }}
        >
          Choose a plan
        </div>
        <p
          style={{ color: 'rgba(255,255,255,0.4)', marginTop: '12px', fontSize: '1rem', fontFamily: 'inherit' }}
        >
          Start with the free plan or the 14-day trial. Pay only when you need more.
        </p>
      </div>

      <ul
        style={{
          listStyle: 'none',
          margin: '0 0 24px',
          padding: 0,
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px 20px',
          justifyContent: 'center',
          color: 'rgba(255,255,255,0.6)',
          fontSize: '0.8rem',
          fontFamily: 'inherit',
          maxWidth: '760px',
          textAlign: 'center',
        }}
      >
        <li>14-day trial with every feature, no card needed</li>
        <li>Free plan stays after the trial</li>
        <li>14-day money-back guarantee on paid plans</li>
        <li>Cancel any time</li>
      </ul>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '12px',
          color: 'rgba(255,255,255,0.5)',
          fontFamily: 'inherit',
          fontSize: '0.75rem',
        }}
      >
        Prices in
        {(['INR', 'USD'] as Cur[]).map(c => (
          <button
            key={c}
            onClick={() => pickCurrency(c)}
            aria-pressed={cur === c}
            style={{
              padding: '4px 12px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.15)',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: '0.75rem',
              background: cur === c ? 'rgba(124,58,237,0.5)' : 'transparent',
              color: cur === c ? 'white' : 'rgba(255,255,255,0.5)',
            }}
          >
            {c === 'INR' ? '₹ INR' : '$ USD'}
          </button>
        ))}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '32px',
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '10px',
          padding: '4px',
        }}
      >
        <button
          onClick={() => setCycle('monthly')}
          style={{
            padding: '8px 20px',
            borderRadius: '8px',
            border: 'none',
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontSize: '0.8rem',
            letterSpacing: '0.05em',
            background: cycle === 'monthly' ? 'rgba(124,58,237,0.35)' : 'transparent',
            color: cycle === 'monthly' ? 'white' : 'rgba(255,255,255,0.5)',
          }}
        >
          Monthly
        </button>
        <button
          onClick={() => setCycle('yearly')}
          style={{
            padding: '8px 20px',
            borderRadius: '8px',
            border: 'none',
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontSize: '0.8rem',
            letterSpacing: '0.05em',
            background: cycle === 'yearly' ? 'rgba(124,58,237,0.35)' : 'transparent',
            color: cycle === 'yearly' ? 'white' : 'rgba(255,255,255,0.5)',
          }}
        >
          Yearly
        </button>
      </div>

      {error && (
        <div
          style={{
            marginBottom: '24px',
            background: 'rgba(220,38,38,0.12)',
            border: '1px solid rgba(220,38,38,0.3)',
            borderRadius: '10px',
            padding: '12px 20px',
            color: '#fca5a5',
            fontSize: '0.875rem',
            fontFamily: 'inherit',
          }}
        >
          {error}
        </div>
      )}

      <div
        style={{
          maxWidth: '1200px',
          width: '100%',
          marginBottom: '24px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px 20px',
          padding: '16px 22px',
          borderRadius: '14px',
          background: 'linear-gradient(135deg, rgba(124,58,237,0.22), rgba(34,211,238,0.12))',
          border: '1px solid rgba(167,139,250,0.45)',
        }}
      >
        <div style={{ flex: '1 1 320px' }}>
          <div style={{ color: 'white', fontWeight: 700, fontSize: '1rem', fontFamily: 'inherit' }}>
            Don't want a monthly plan? Buy credits instead.
          </div>
          <div
            style={{
              color: 'rgba(255,255,255,0.7)',
              fontSize: '0.8rem',
              marginTop: '4px',
              fontFamily: 'inherit',
              lineHeight: 1.5,
            }}
          >
            Add any amount from {cur === 'USD' ? '$' : '₹'}
            {rates[cur].min.toLocaleString('en-IN')}. One credit pays for one AI action ({cur === 'USD' ? '$' : '₹'}
            {rates[cur].perCredit} each), so {cur === 'USD' ? '$2' : '₹100'} is{' '}
            {Math.floor((cur === 'USD' ? 2 : 100) / rates[cur].perCredit + 1e-9)} actions. No subscription.
          </div>
        </div>
        <button
          onClick={() => document.getElementById('credits')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
          style={{
            padding: '11px 20px',
            borderRadius: '10px',
            border: 'none',
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontWeight: 700,
            fontSize: '0.85rem',
            background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
            color: 'white',
            whiteSpace: 'nowrap',
          }}
        >
          Add custom credits
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '20px',
          maxWidth: '1200px',
          width: '100%',
        }}
      >
        {PLANS.map(plan => (
          <div
            key={plan.key}
            style={{
              background: plan.highlight ? 'rgba(124,58,237,0.12)' : plan.bg,
              border: `1px solid ${plan.border}`,
              borderRadius: '16px',
              padding: '28px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              position: 'relative',
              boxShadow: plan.highlight ? '0 0 40px rgba(124,58,237,0.2)' : 'none',
            }}
          >
            {plan.badge && (
              <div
                style={{
                  position: 'absolute',
                  top: '-13px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: '#22d3ee',
                  color: '#0a0a1a',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '3px 12px',
                  borderRadius: '20px',
                  fontFamily: 'inherit',
                  letterSpacing: '0.08em',
                  whiteSpace: 'nowrap',
                }}
              >
                {plan.badge}
              </div>
            )}

            <div>
              <div
                style={{
                  color: plan.color,
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  fontFamily: 'inherit',
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                }}
              >
                {plan.name}
              </div>
              <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.78rem', marginTop: 4, lineHeight: 1.4 }}>{(plan as any).forWho}</div>
              <div
                style={{
                  color: 'white',
                  fontWeight: 900,
                  fontSize: '1.8rem',
                  fontFamily: 'inherit',
                  lineHeight: 1.1,
                  marginTop: '6px',
                }}
              >
                {cur === 'INR'
                  ? cycle === 'monthly'
                    ? plan.monthlyPrice
                    : plan.yearlyPrice
                  : requiresContactSales(plan.key, cycle, cur)
                    ? 'Custom quote'
                    : `$${plan.usdMonthly}`}
                {!(cur === 'USD' && requiresContactSales(plan.key, cycle, cur)) && (
                  <span style={{ color: 'rgba(255,255,255,0.35)', fontWeight: 400, fontSize: '0.9rem' }}>
                    {cycle === 'monthly' ? '/month' : '/year'}
                  </span>
                )}
              {cur === 'INR' && cycle === 'yearly' && (() => {
                const n = (v: string) => Number(String(v).replace(/[^0-9]/g, '')) || 0
                const save = n(plan.monthlyPrice) * 12 - n(plan.yearlyPrice)
                const pct = Math.round((save / (n(plan.monthlyPrice) * 12)) * 100)
                return save > 0 ? (
                  <div style={{ color: '#34d399', fontSize: '0.78rem', marginTop: 4 }}>
                    Save ₹{save.toLocaleString('en-IN')} a year ({pct}% less than paying monthly)
                  </div>
                ) : null
              })()}
              </div>
            </div>

            <div
              style={{
                background: 'rgba(52,211,153,0.08)',
                border: '1px solid rgba(52,211,153,0.2)',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '0.78rem',
                color: '#34d399',
                fontFamily: 'inherit',
              }}
            >
              {plan.aiPerDay} AI actions a day
            </div>

            <div
              style={{
                background: 'rgba(99,102,241,0.08)',
                border: '1px solid rgba(99,102,241,0.2)',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '0.78rem',
                color: '#a5b4fc',
                fontFamily: 'inherit',
              }}
            >
              {plan.userLimit} {plan.userLimit > 1 ? 'people' : 'person'} signed in at once
            </div>

            <ul
              style={{
                listStyle: 'none',
                margin: 0,
                padding: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                flex: 1,
              }}
            >
              {plan.features.map(f => (
                <li
                  key={f}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px',
                    fontSize: '0.82rem',
                    color: 'rgba(255,255,255,0.65)',
                    fontFamily: 'inherit',
                  }}
                >
                  <span style={{ color: plan.color, marginTop: '1px' }}>✓</span>
                  {f}
                </li>
              ))}
            </ul>

            <button
              onClick={() => handleSubscribe(plan.key)}
              disabled={loading === plan.key}
              style={{
                width: '100%',
                padding: '13px',
                background: plan.highlight ? 'linear-gradient(135deg, #7c3aed, #4f46e5)' : `${plan.color}22`,
                border: `1px solid ${plan.color}55`,
                borderRadius: '10px',
                color: plan.highlight ? 'white' : plan.color,
                fontWeight: 700,
                fontSize: '0.875rem',
                cursor: loading === plan.key ? 'not-allowed' : 'pointer',
                fontFamily: 'inherit',
                letterSpacing: '0.05em',
                opacity: loading === plan.key ? 0.6 : 1,
                transition: 'opacity 0.2s',
              }}
            >
              {loading === plan.key
                ? 'Opening...'
                : requiresContactSales(plan.key, cycle, cur)
                  ? 'Ask for a quote'
                  : signedIn
                    ? 'Subscribe'
                    : 'Sign up to subscribe'}
            </button>
          </div>
        ))}
      </div>

      <div
        style={{
          maxWidth: '980px',
          width: '100%',
          marginTop: '28px',
          padding: '18px 22px',
          borderRadius: 14,
          border: '1px solid rgba(52,211,153,0.35)',
          background: 'rgba(52,211,153,0.07)',
          fontFamily: 'inherit',
        }}
      >
        <div style={{ color: 'white', fontWeight: 800, fontSize: '1.05rem' }}>
          {content.pricing.everyPlan.title}{' '}
          <span style={{ color: '#34d399', fontWeight: 600, fontSize: '0.85rem' }}>{content.pricing.everyPlan.note}</span>
        </div>
        <ul
          style={{
            listStyle: 'none',
            margin: '12px 0 0',
            padding: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '8px 24px',
          }}
        >
          {content.pricing.everyPlan.items.map((it: string) => (
            <li key={it} style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.86rem', lineHeight: 1.5, display: 'flex', gap: 8 }}>
              <span style={{ color: '#34d399', fontWeight: 800 }}>✓</span>
              <span>{it}</span>
            </li>
          ))}
        </ul>
      </div>

      <div style={{ maxWidth: '980px', width: '100%', marginTop: '48px', fontFamily: 'inherit' }}>
        <div style={{ textAlign: 'center', marginBottom: 18 }}>
          <div style={{ color: 'white', fontWeight: 800, fontSize: '1.35rem' }}>{content.pricing.included.h2}</div>
          <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.88rem', lineHeight: 1.6, margin: '8px auto 0', maxWidth: 640 }}>
            {content.pricing.included.intro}
          </p>
        </div>
        <style>{`@media (max-width: 700px) {
          .pf-table, .pf-table tbody, .pf-table tr, .pf-table th, .pf-table td { display: block; width: auto !important; }
          .pf-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
          .pf-table tbody tr { padding: 6px 0 8px; }
          .pf-table td::before { content: attr(data-label); display: block; font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: rgba(255,255,255,0.45); margin-bottom: 1px; }
          .pf-table td { padding-top: 4px !important; padding-bottom: 4px !important; }
        }`}</style>
        <div style={{ border: '1px solid rgba(167,139,250,0.25)', borderRadius: 14, overflow: 'hidden' }}>
          <table className="pf-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ background: 'rgba(124,58,237,0.16)' }}>
                {content.pricing.included.head.map((h: string) => (
                  <th key={h} style={{ textAlign: 'left', padding: '11px 14px', color: 'white', fontWeight: 700 }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {content.pricing.included.rows.map((r: string[]) => (
                <tr key={r[0]} style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                  <th scope="row" style={{ textAlign: 'left', padding: '10px 14px', color: 'white', fontWeight: 600, width: '44%', verticalAlign: 'top' }}>
                    {r[0]}
                  </th>
                  <td data-label={content.pricing.included.head[1]} style={{ padding: '10px 14px', color: 'rgba(255,255,255,0.65)', verticalAlign: 'top' }}>{r[1]}</td>
                  <td data-label={content.pricing.included.head[2]} style={{ padding: '10px 14px', color: 'rgba(255,255,255,0.88)', verticalAlign: 'top', background: 'rgba(124,58,237,0.07)' }}>
                    {r[2]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem', lineHeight: 1.6, marginTop: 10 }}>
          {content.pricing.included.foot}
        </p>
      </div>

      <div
        id="credits"
        style={{
          marginTop: '48px',
          background: 'linear-gradient(160deg, rgba(124,58,237,0.16), rgba(34,211,238,0.06))',
          border: '1px solid rgba(167,139,250,0.5)',
          boxShadow: '0 0 50px rgba(124,58,237,0.2)',
          borderRadius: '18px',
          padding: '30px',
          maxWidth: '980px',
          width: '100%',
          fontFamily: 'inherit',
        }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 28 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div
                style={{
                  display: 'inline-block',
                  background: '#22d3ee',
                  color: '#0a0a1a',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: 999,
                  marginBottom: 10,
                }}
              >
                {content.pricing.creditsCard.badge}
              </div>
              <div style={{ color: 'white', fontWeight: 800, fontSize: '1.4rem', lineHeight: 1.25 }}>
                {content.pricing.creditsCard.title}
              </div>
              <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.88rem', marginTop: 8, lineHeight: 1.6 }}>
                {content.pricing.creditsCard.lead}
              </p>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {(cur === 'USD' ? [2, 10, 30] : [100, 500, 1000]).map(amt => {
                const credits = Math.floor(amt / rates[cur].perCredit + 1e-9)
                return (
                  <button
                    key={amt}
                    onClick={() => {
                      setCustomCurrency(cur)
                      if (cur === 'USD') handleUSDChange(String(amt))
                      else handleINRChange(String(amt))
                    }}
                    style={{
                      background: 'rgba(0,0,0,0.25)',
                      border: '1px solid rgba(255,255,255,0.14)',
                      borderRadius: 12,
                      padding: '10px 6px',
                      cursor: 'pointer',
                      color: 'white',
                      fontFamily: 'inherit',
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: '1rem' }}>
                      {cur === 'USD' ? '$' : '₹'}
                      {amt.toLocaleString('en-IN')}
                    </div>
                    <div style={{ color: '#34d399', fontWeight: 700, fontSize: '0.78rem' }}>{credits.toLocaleString('en-IN')} actions</div>
                  </button>
                )
              })}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.7rem' }}>INR</label>
                <input
                  type="number"
                  min="1"
                  placeholder="₹ amount"
                  value={customAmount}
                  onChange={e => handleINRChange(e.target.value)}
                  style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(0,0,0,0.3)', color: 'white', fontFamily: 'inherit', fontSize: '0.9rem', width: '100%' }}
                />
              </div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.7rem' }}>USD</label>
                <input
                  type="number"
                  min="1"
                  placeholder="$ amount"
                  value={customAmountUSD}
                  onChange={e => handleUSDChange(e.target.value)}
                  style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(0,0,0,0.3)', color: 'white', fontFamily: 'inherit', fontSize: '0.9rem', width: '100%' }}
                />
              </div>
            </div>
            <div style={{ fontSize: '0.85rem', minHeight: 20 }}>
              {previewCredits > 0 ? (
                <span style={{ color: '#34d399', fontWeight: 700 }}>
                  {customSym}
                  {customAmountNum.toLocaleString('en-IN')} buys {previewCredits.toLocaleString('en-IN')} AI actions
                </span>
              ) : (
                <span style={{ color: 'rgba(255,255,255,0.55)' }}>
                  Minimum {customSym}
                  {rates[customCurrency].min.toLocaleString('en-IN')} · 1 credit = 1 AI action ({customSym}
                  {rates[customCurrency].perCredit} each)
                </span>
              )}
              <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.7rem', marginTop: 2 }}>
                USD shown is an estimate; the exact rate is applied at checkout.
              </div>
            </div>
            {customError && <div style={{ color: '#fca5a5', fontSize: '0.78rem' }}>{customError}</div>}
            <button
              onClick={handleCustomPayment}
              disabled={customLoading}
              style={{
                width: '100%',
                padding: 13,
                background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                border: 'none',
                borderRadius: 10,
                color: 'white',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: customLoading ? 'not-allowed' : 'pointer',
                fontFamily: 'inherit',
                opacity: customLoading ? 0.6 : 1,
              }}
            >
              {customLoading ? 'Opening...' : 'Add Credits'}
            </button>
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.72rem', textAlign: 'center', margin: 0 }}>
              Credits never expire. They are used after your plan's daily AI allowance, or on their own with no
              subscription. A receipt is emailed and saved under Billing.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, fontSize: '0.84rem', lineHeight: 1.6 }}>
            {[
              [content.pricing.creditsCard.buysTitle, content.pricing.creditsCard.buys],
              [content.pricing.creditsCard.rowsTitle, content.pricing.creditsCard.rows],
            ].map(([t, b]) => (
              <div key={t}>
                <div style={{ color: 'white', fontWeight: 700, marginBottom: 2 }}>{t}</div>
                <div style={{ color: 'rgba(255,255,255,0.66)' }}>{b}</div>
              </div>
            ))}
            <div>
              <div style={{ color: 'white', fontWeight: 700, marginBottom: 6 }}>{content.pricing.creditsCard.freeTitle}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {content.pricing.creditsCard.free.map((f: string) => (
                  <span
                    key={f}
                    style={{ background: 'rgba(52,211,153,0.12)', border: '1px solid rgba(52,211,153,0.3)', color: '#6ee7b7', borderRadius: 999, padding: '3px 10px', fontSize: '0.74rem' }}
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <div style={{ color: 'white', fontWeight: 700, marginBottom: 2 }}>{content.pricing.creditsCard.limitsTitle}</div>
              <div style={{ color: 'rgba(255,255,255,0.66)' }}>{content.pricing.creditsCard.limits}</div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: '760px', width: '100%', marginTop: '40px', fontFamily: 'inherit' }}>
        <div
          style={{
            color: 'white',
            fontWeight: 700,
            fontSize: '1rem',
            marginBottom: '8px',
            fontFamily: 'inherit',
          }}
        >
          Before you pay
        </div>
        {[
          [
            'Do I have to pay to try it?',
            'No. New accounts get 14 days with every feature and no card. After that the free plan stays: 3 sources, CSV files up to 5 MB, 5,000 rows per run and 1 pipeline.',
          ],
          [
            'What is an AI action?',
            'One credit pays for one AI action: you type an instruction and the AI writes the cleaning step. Rows are not counted, so an action costs the same on a small file or a big one. Plain actions that do not use AI do not use credits. Plans include a daily number of AI actions, and credits cover anything beyond that.',
          ],
          [
            'How many rows can I clean with credits?',
            'Credits pay for AI only, so with credits alone you keep the free limits: 5,000 rows per run and CSV files up to 5 MB. Paid plans have no plan cap on rows or file size.',
          ],
          [
            'Can I get my money back?',
            'Yes. Paid plans have a 14-day money-back guarantee. To cancel, press Cancel plan on the Billing page inside the app, or email contact@thegodstool.com before your next renewal. Billing stops and the plan stays on until the end of the period you paid for.',
          ],
          [
            'Is my data safe?',
            'In the default private mode the AI gets your instruction and column names, not your rows. Read the details in the privacy policy before you connect real data. The Trust centre lists every provider and how to delete your data. A test on a throwaway file is a good first step.',
          ],
          [
            'Why is there a quote button instead of a price?',
            'Some options, such as yearly billing in dollars or the Enterprise plan, are priced by hand. Send a request and we will reply by email.',
          ],
        ].map(([q, a]) => (
          <details key={q} style={{ borderTop: '1px solid rgba(255,255,255,0.1)', padding: '12px 0' }}>
            <summary style={{ cursor: 'pointer', color: 'white', fontWeight: 600, fontSize: '0.85rem' }}>{q}</summary>
            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', lineHeight: 1.6, margin: '8px 0 0' }}>
              {a}
            </p>
          </details>
        ))}
      </div>

      <button
        onClick={() => navigate('/')}
        style={{
          marginTop: '32px',
          background: 'transparent',
          border: 'none',
          color: 'rgba(255,255,255,0.25)',
          cursor: 'pointer',
          fontSize: '0.8rem',
          fontFamily: 'inherit',
        }}
      >
        {signedIn ? '← Back to app' : '← Back to home'}
      </button>
    </div>
  )
}
