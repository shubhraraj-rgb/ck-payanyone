export function MobileShell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      justifyContent: 'center',
      backgroundColor: '#f1f5f9',
    }}>
      <div style={{
        width: '100%',
        maxWidth: '430px',
        minHeight: '100vh',
        backgroundColor: 'var(--ck-bg)',
        position: 'relative',
        boxShadow: '0 0 40px rgba(0,0,0,0.12)',
      }}>
        {children}
      </div>
    </div>
  )
}
