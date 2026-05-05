interface InlineBannerProps {
  type: 'warning' | 'error' | 'info' | 'success'
  message: string
  ctaLabel?: string
  onCta?: () => void
}

const STYLES = {
  warning: { bg: 'var(--ck-amber-lt)', color: '#92400E', border: '#FCD34D' },
  error:   { bg: 'var(--ck-red-lt)',   color: 'var(--ck-red)',    border: '#FCA5A5' },
  info:    { bg: '#E8F0FF',            color: '#1A4DBF',          border: '#B3CBFF' },
  success: { bg: 'var(--ck-green-lt)', color: 'var(--ck-green-dk)', border: '#A3E635' },
}

export function InlineBanner({ type, message, ctaLabel, onCta }: InlineBannerProps) {
  const s = STYLES[type]
  return (
    <div style={{
      margin: '0 16px 12px',
      padding: '12px 16px', borderRadius: '10px',
      backgroundColor: s.bg, border: `1px solid ${s.border}`,
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      gap: '8px',
    }}>
      <p style={{ fontSize: '0.8rem', color: s.color, margin: 0, flex: 1 }}>{message}</p>
      {ctaLabel && onCta && (
        <button onClick={onCta} style={{
          fontSize: '0.8rem', fontWeight: 700, color: s.color,
          background: 'none', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
        }}>
          {ctaLabel} →
        </button>
      )}
    </div>
  )
}
