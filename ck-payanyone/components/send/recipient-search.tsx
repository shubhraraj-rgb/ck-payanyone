'use client'
import { useState } from 'react'

interface Recipient {
  type: 'HANDLE' | 'EMAIL' | 'PHONE'
  value: string
  displayName?: string
  handle?: string
}

function detectQueryType(q: string): 'handle' | 'email' | 'phone' | 'name' | 'unknown' {
  const t = q.trim()
  if (t.startsWith('@')) return 'handle'
  if (t.includes('@') && t.includes('.')) return 'email'
  if (/^\+?[\d\s\-().]{7,}$/.test(t)) return 'phone'
  if (/^[a-zA-Z\s'-]{2,}$/.test(t)) return 'name'
  return 'unknown'
}

export function RecipientSearch({ onSelect }: { onSelect: (r: Recipient) => void }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Recipient[]>([])
  const [searching, setSearching] = useState(false)

  async function handleSearch(q: string) {
    setQuery(q)
    if (q.length < 2) { setResults([]); return }
    setSearching(true)
    const res = await fetch(`/api/user/search?q=${encodeURIComponent(q)}`)
    if (res.ok) { const d = await res.json(); setResults(d.users ?? []) }
    setSearching(false)
  }

  function handleManual() {
    const q = query.trim()
    const type = detectQueryType(q)
    if (type === 'handle') onSelect({ type: 'HANDLE', value: q.slice(1), displayName: q })
    else if (type === 'email') onSelect({ type: 'EMAIL', value: q, displayName: q })
    else if (type === 'phone') onSelect({ type: 'PHONE', value: q.replace(/\D/g, ''), displayName: q })
  }

  const queryType = query.length >= 2 ? detectQueryType(query) : null
  const isNameQuery = queryType === 'name'
  const canSendManually = queryType === 'email' || queryType === 'phone' || queryType === 'handle'

  return (
    <div style={{ padding: '20px 16px' }}>
      <h2 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '4px' }}>Send to</h2>
      <p style={{ fontSize: '0.8rem', color: '#6B6C72', marginBottom: '14px' }}>
        Use their @handle, email address, or phone number
      </p>

      <input
        value={query}
        onChange={e => handleSearch(e.target.value)}
        placeholder="@handle, email, or phone number"
        autoFocus
        style={{
          width: '100%', padding: '14px 16px', borderRadius: '10px', fontSize: '1rem',
          outline: 'none', boxSizing: 'border-box',
          border: `1.5px solid ${isNameQuery ? '#F59E0B' : 'var(--ck-border)'}`,
        }}
      />

      {/* Format hint chips when empty */}
      {!query && (
        <div style={{ display: 'flex', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
          {['@handle', 'email@example.com', '555-867-5309'].map(hint => (
            <span key={hint} style={{ fontSize: '0.72rem', padding: '3px 10px', borderRadius: '99px', backgroundColor: '#F1F5F9', color: '#64748B', fontFamily: 'monospace' }}>
              {hint}
            </span>
          ))}
        </div>
      )}

      {searching && (
        <p style={{ marginTop: '10px', fontSize: '0.85rem', color: '#6B6C72' }}>Searching…</p>
      )}

      {results.length > 0 && (
        <div style={{ marginTop: '8px', border: '1px solid var(--ck-border)', borderRadius: '10px', overflow: 'hidden' }}>
          {results.map((r, i) => (
            <button key={i} onClick={() => onSelect(r)} style={{
              width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none',
              backgroundColor: '#fff', cursor: 'pointer',
              borderBottom: i < results.length - 1 ? '1px solid var(--ck-border)' : 'none',
              display: 'flex', alignItems: 'center', gap: '12px',
            }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: '#E8F0FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#1A4DBF', fontSize: '13px', flexShrink: 0 }}>
                {(r.displayName ?? r.value).slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p style={{ margin: 0, fontWeight: 600, fontSize: '0.9rem' }}>{r.displayName ?? r.value}</p>
                {r.handle && <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B6C72' }}>@{r.handle}</p>}
              </div>
            </button>
          ))}
        </div>
      )}

      {query.length >= 2 && results.length === 0 && !searching && (
        <div style={{ marginTop: '12px' }}>

          {/* Plain name — privacy-first explanation */}
          {isNameQuery && (
            <div style={{ padding: '14px', backgroundColor: '#FFF7ED', borderRadius: '10px', border: '1px solid #FDE68A', marginBottom: '12px' }}>
              <p style={{ margin: '0 0 4px', fontWeight: 700, fontSize: '0.875rem', color: '#92400E' }}>
                We can't search by name
              </p>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#92400E', lineHeight: 1.4 }}>
                Credit Karma doesn't share users by name to protect privacy. Ask <strong>"{query}"</strong> for their:
              </p>
              <ul style={{ margin: '8px 0 0', paddingLeft: '18px', fontSize: '0.82rem', color: '#92400E', lineHeight: 1.6 }}>
                <li><strong>@handle</strong> — e.g. <span style={{ fontFamily: 'monospace' }}>@johnsmith</span></li>
                <li><strong>Email</strong> — e.g. <span style={{ fontFamily: 'monospace' }}>john@gmail.com</span></li>
                <li><strong>Phone</strong> — e.g. <span style={{ fontFamily: 'monospace' }}>555-867-5309</span></li>
              </ul>
            </div>
          )}

          {/* Valid format, no CK account — offer invite send */}
          {canSendManually && (
            <>
              <p style={{ fontSize: '0.85rem', color: '#6B6C72', margin: '0 0 10px' }}>
                No Credit Karma account found for <strong>{query}</strong>.
                You can still send — they'll get an invite to claim the money.
              </p>
              <button onClick={handleManual} style={{
                width: '100%', padding: '14px', borderRadius: '10px', border: 'none',
                backgroundColor: 'var(--ck-green-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer',
              }}>
                Send to {query}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
