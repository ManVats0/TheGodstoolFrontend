// Header and footer for public pages that sit outside the homepage (pricing, contact), so they look like the same site.

import type { ReactNode } from 'react'
import { HomeFooter } from './NewSections'
import './home.css'

export default function PageShell({ logo, children }: { logo: string; children: ReactNode }) {
  return (
    <div className="pg-root">
      <nav className="pg-nav" aria-label="Main">
        <a href="/" className="pg-brand">
          <img src={logo} alt="" width={28} height={28} />
          <span>The God's Tool</span>
        </a>
        <div className="pg-links">
          <a href="/pricing" className="hide-sm">
            Pricing
          </a>
          <a href="/guides.html" className="hide-sm">
            Guides
          </a>
          <a href="/blog" className="hide-sm">
            Blog
          </a>
          <a href="/about.html" className="hide-sm">
            About
          </a>
          <a href="/try.html" className="pg-btn">
            Try it free
          </a>
        </div>
      </nav>
      {children}
      <HomeFooter logo={logo} onQuote={() => window.location.assign('/#quote')} />
    </div>
  )
}
