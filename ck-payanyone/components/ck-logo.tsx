export function CKLogo({ className }: { className?: string }) {
  return (
    <div className={className} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <span style={{ fontWeight: 500, color: '#6B6C72', fontSize: '0.75rem', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
        Intuit
      </span>
      <span style={{ fontWeight: 800, color: '#1A7B3B', fontSize: '2rem', lineHeight: 1, letterSpacing: '-0.02em' }}>
        Credit Karma
      </span>
    </div>
  )
}
