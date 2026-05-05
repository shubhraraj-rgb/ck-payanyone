'use client'

type Filter = 'all' | 'sent' | 'received' | 'pending'

interface FeedFiltersProps {
  active: Filter
  onChange: (f: Filter) => void
}

export function FeedFilters({ active, onChange }: FeedFiltersProps) {
  const filters: { value: Filter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'sent', label: 'Sent' },
    { value: 'received', label: 'Received' },
    { value: 'pending', label: 'Pending' },
  ]
  return (
    <div style={{ display: 'flex', gap: '8px', padding: '12px 16px', overflowX: 'auto' }}>
      {filters.map(f => (
        <button key={f.value} onClick={() => onChange(f.value)} style={{
          padding: '6px 16px', borderRadius: '99px', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
          backgroundColor: active === f.value ? 'var(--ck-navy)' : '#F1F5F9',
          color: active === f.value ? '#fff' : '#333',
          fontWeight: active === f.value ? 700 : 400, fontSize: '0.875rem',
        }}>
          {f.label}
        </button>
      ))}
    </div>
  )
}
