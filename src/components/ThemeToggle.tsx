import { useEffect, useState } from 'react'

declare global {
  interface Window {
    gtTheme?: { isLight: () => boolean; toggle: () => void }
  }
}

// Sidebar row for the light/dark switch. The floating button from /theme.js hides itself
// while this row is on screen, so it can no longer sit on top of "Billing & receipts".
export default function ThemeToggle({ expanded }: { expanded: boolean }) {
  const [light, setLight] = useState(() => window.gtTheme?.isLight() ?? false)
  useEffect(() => {
    const sync = () => setLight(window.gtTheme?.isLight() ?? false)
    window.addEventListener('gt-theme-change', sync)
    sync()
    return () => window.removeEventListener('gt-theme-change', sync)
  }, [])
  const label = light ? 'Switch to dark mode' : 'Switch to light mode'
  return (
    <button
      type="button"
      className="gt-theme-inline w-full flex items-center rounded-xl text-white/60 hover:bg-white/5 hover:text-white transition-all"
      style={{
        padding: expanded ? '0.6rem 1rem' : '0.6rem 0',
        justifyContent: expanded ? 'flex-start' : 'center',
      }}
      onClick={() => window.gtTheme?.toggle()}
      title={label}
      aria-label={label}
    >
      <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" viewBox="0 0 24 24" aria-hidden="true">
        {light ? (
          <path strokeLinejoin="round" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        )}
      </svg>
      {expanded && <span className="ml-3 text-sm font-medium whitespace-nowrap">{light ? 'Dark mode' : 'Light mode'}</span>}
    </button>
  )
}
