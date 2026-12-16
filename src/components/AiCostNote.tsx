// One quiet line under every AI input: each AI action costs something, and how to get more.
// Rule (from credits.ts): the plan's daily AI actions are used first, then credits. With no plan, credits only.
import { useCredits } from '../credits'

export default function AiCostNote({ className = '' }: { className?: string }) {
  const { credits, plan, loaded } = useCredits()
  const noPlan = !plan || plan === 'none'
  const what = noPlan
    ? 'Each AI action uses 1 credit.'
    : "Each AI action uses one of your plan's daily AI actions, then 1 credit."
  return (
    <p className={className} style={{ color: 'rgba(255,255,255,0.5)', fontSize: '11px', marginTop: 4 }}>
      {what}
      {loaded ? ` You have ${credits.toLocaleString('en-IN')} credit${credits === 1 ? '' : 's'}.` : ''} Cleaning steps
      that do not use AI are free.{' '}
      <a
        href="/pricing#credits"
        target="_blank"
        rel="noreferrer"
        style={{ color: '#a78bfa', textDecoration: 'underline' }}
      >
        Top up credits
      </a>
      {' · '}
      <a href="/pricing" target="_blank" rel="noreferrer" style={{ color: '#a78bfa', textDecoration: 'underline' }}>
        See plans
      </a>
    </p>
  )
}
