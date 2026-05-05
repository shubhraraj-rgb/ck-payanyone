export default function HomeLoading() {
  return (
    <div>
      <div style={{ height: '56px', backgroundColor: 'var(--ck-navy)' }} />
      <div style={{ padding: '16px' }}>
        <div style={{ height: '160px', backgroundColor: '#E8F0FF', borderRadius: '16px', marginBottom: '16px' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '8px', marginBottom: '16px' }}>
          {[...Array(4)].map((_, i) => <div key={i} style={{ height: '72px', backgroundColor: '#F1F5F9', borderRadius: '8px' }} />)}
        </div>
        {[...Array(3)].map((_, i) => <div key={i} style={{ height: '56px', backgroundColor: '#F1F5F9', borderRadius: '8px', marginBottom: '8px' }} />)}
      </div>
    </div>
  )
}
