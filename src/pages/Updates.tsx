// Full list of product updates (from src/updates.json), newest first. Opened from the "What's new" card.

import { ALL_UPDATES, PLANNED_UPDATES, UpdateLink, dateLabel } from '../components/WhatsNew'

export default function Updates() {
  return (
    <div className="p-8 max-w-3xl mx-auto" style={{ display: 'grid', gap: 16 }}>
      <div>
        <h1 style={{ color: 'white', fontSize: '1.7rem', fontWeight: 800, margin: 0 }}>What's new</h1>
        <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.88rem' }}>
          Everything we have changed, newest first, and how we checked each change.
        </div>
      </div>
      {ALL_UPDATES.map(u => (
        <div
          key={u.id}
          style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 16,
            padding: 20,
          }}
        >
          <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.78rem' }}>{dateLabel(u.date)}</div>
          <div style={{ color: 'white', fontWeight: 700, fontSize: '1.05rem' }}>{u.title}</div>
          <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.92rem', margin: '4px 0' }}>{u.text}</div>
          <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.92rem' }}>
            {u.youCan} <UpdateLink u={u} />
          </div>
          {u.checked && (
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.85rem', marginTop: 6 }}>
              <strong style={{ color: 'rgba(255,255,255,0.65)' }}>How we checked:</strong> {u.checked}
            </div>
          )}
        </div>
      ))}
      {PLANNED_UPDATES.length > 0 && (
        <div style={{ display: 'grid', gap: 12 }}>
          <h2 style={{ color: 'white', fontSize: '1.2rem', fontWeight: 700, margin: '12px 0 0' }}>Coming next</h2>
          <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.85rem' }}>
            Plans can change. Nothing here is promised for a date.
          </div>
          {PLANNED_UPDATES.map(u => (
            <div
              key={u.id}
              style={{
                border: '1px dashed rgba(255,255,255,0.18)',
                borderRadius: 16,
                padding: 16,
                color: 'rgba(255,255,255,0.75)',
              }}
            >
              <div style={{ color: 'white', fontWeight: 700 }}>{u.title}</div>
              <div style={{ fontSize: '0.9rem' }}>{u.text}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
