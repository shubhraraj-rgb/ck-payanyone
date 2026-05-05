'use client'
import { useState } from 'react'

interface Recipient {
  type: 'HANDLE' | 'EMAIL' | 'PHONE'
  value: string
  displayName?: string
  handle?: string
}

interface RecipientSearchProps {
  onSelect: (r: Recipient) => void
}

export function RecipientSearch({ onSelect }: RecipientSearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Recipient[]>([])
  const [searching, setSearching] = useState(false)

  async function handleSearch(q: string) {
    setQuery(q)
    if (q.length < 2) { setResults([]); return }
    setSearching(true)
    const res = await fetch(`/api/user/search?q=${encodeURIComponent(q)}`)
    if (res.ok) { const data = await res.json(); setResults(data.users ?? []) }
    setSearching(false)
  }

  function handleManualSubmit() {
    const q = query.trim()
    if (!q) return
    if (q.startsWith('@')) {
      onSelect({ type: 'HANDLE', value: q.slice(1), displayName: q })
    } else if (q.includes('@')) {
      onSelect({ type: 'EMAIL', value: q, displayName: q })
    } else if (/^\d{10,}$/.test(q.replace(/\D/g, ''))) {
      onSelect({ type: 'PHONE', value: q, displayName: q })
    }
  }

  return (
    <div style={{ padding: '20px 16px' }}>
      <h2 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '16px' }}>Send to</h2>
      <div style={{ position: 'relative' }}>
        <input
          value={query}
          onChange={e => handleSearch(e.target.value)}
          placeholder="@handle, email, or phone"
          style={{
            width: '100%', padding: '14px 16px', borderRadius: '10px',
            border: '1px solid var(--ck-border)', fontSize: '1rem', outline: 'none',
            boxSizing: 'border-box',
          }}
          autoFocus
        />
      </div>

      {results.length > 0 && (
        <div style={{ marginTop: '8px', border: '1px solid var(--ck-border)', borderRadius: '10px', overflow: 'hidden' }}>
          {results.map((r, i) => (
            <button key={i} onClick={() => onSelect(r)} style={{
              width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none',
              backgroundColor: '#fff', cursor: 'pointer', borderBottom: i < results.length - 1 ? '1px solid var(--ck-border)' : 'none',
              display: 'flex', alignItems: 'center', gap: '12px',
            }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: '#E8F0FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#1A4DBF', fontSize: '13px', flexShrink: 0 }}>
                {(r.displayName ?? r.value).slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p style={{ margin: 0, fontWeight: 600, fontSize: '0.9rem' }}>{r.displayName ?? r.value}</p>
                {r.handle && <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ck-muted)' }}>@{r.handle}</p>}
              </div>
            </button>
          ))}
        </div>
      )}

      {query.length >= 2 && results.length === 0 && !searching && (
        <div style={{ marginTop: '12px' }}>
          <p style={{ fontSize: '0.875rem', color: 'var(--ck-muted)', marginBottom: '8px' }}>No CK users found. Send anyway?</p>
          <button onClick={handleManualSubmit} style={{
            width: '100%', padding: '14px', borderRadius: '10px', border: 'none',
            backgroundColor: 'var(--ck-green-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer',
          }}>
            Send to {query}
          </button>
        </div>
      )}
    </div>
  )
}
