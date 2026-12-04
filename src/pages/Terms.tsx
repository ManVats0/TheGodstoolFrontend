// In-app copy of the terms of service. The static copy is terms.html: keep the two in step.

export default function Terms() {
  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#07050f',
        color: '#e2e8f0',
        fontFamily: 'Georgia, serif',
        padding: '60px 24px',
      }}
    >
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        <h1 style={{ fontSize: '2rem', color: '#a78bfa' }}>Terms of Service</h1>
        <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.85rem', marginBottom: '40px' }}>
          Last updated: December 2026
        </p>
        <p>By using The God's Tool at thegodstool.com, you agree to these terms.</p>
        <h2 style={{ color: '#c4b5fd', marginTop: '32px' }}>1. Use of Service</h2>
        <p>Use the service only for lawful purposes. Do not attempt to reverse engineer or abuse the platform. Do not copy, scrape or resell the service, its design or its code, and do not use bots or automated tools to access it without our written permission.</p>
        <h2 style={{ color: '#c4b5fd', marginTop: '32px' }}>2. Subscriptions</h2>
        <p>Billed monthly or yearly via Razorpay. Paid plans can be refunded in full within 14 days of the first purchase. See the refund policy for the details.</p>
        <h2 style={{ color: '#c4b5fd', marginTop: '32px' }}>3. Data Ownership</h2>
        <p>You own all data you upload. We claim no rights to your data.</p>
        <h2 style={{ color: '#c4b5fd', marginTop: '32px' }}>4. Termination</h2>
        <p>We may suspend accounts that violate these terms. You may cancel anytime.</p>
        <h2 style={{ color: '#c4b5fd', marginTop: '32px' }}>5. Contact</h2>
        <p>
          Email us at{' '}
          <a href="mailto:contact@thegodstool.com" style={{ color: '#a78bfa' }}>
            contact@thegodstool.com
          </a>
        </p>
        <a href="/" style={{ display: 'inline-block', marginTop: '40px', color: '#a78bfa' }}>
          ← Back to The God's Tool
        </a>
      </div>
    </div>
  )
}
