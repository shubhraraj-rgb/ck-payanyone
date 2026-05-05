'use client'
import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { AppHeader } from '@/components/app-header'
import { FeedFilters } from '@/components/activity/feed-filters'
import { FeedCard } from '@/components/activity/feed-card'

type Filter = 'all' | 'sent' | 'received' | 'pending'

export default function ActivityPage() {
  const { data: session } = useSession()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [transactions, setTransactions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session?.user?.id) return
    setLoading(true)
    const params = new URLSearchParams()
    if (filter === 'sent') params.set('direction', 'sent')
    else if (filter === 'received') params.set('direction', 'received')
    else if (filter === 'pending') params.set('status', 'PENDING')
    if (query) params.set('q', query)

    fetch(`/api/transactions?${params}`)
      .then(r => r.json())
      .then(d => { setTransactions(d.transactions ?? []); setLoading(false) })
      .catch(() => setLoading(false))
  }, [session, filter, query])

  return (
    <div>
      <AppHeader title="Activity" />
      <div style={{ padding: '12px 16px 0' }}>
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search transactions..."
          style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }}
        />
      </div>
      <FeedFilters active={filter} onChange={setFilter} />

      {loading ? (
        <div style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--ck-muted)' }}>Loading...</div>
      ) : transactions.length === 0 ? (
        <div style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--ck-muted)' }}>No transactions found.</div>
      ) : (
        <div>
          {transactions.map((tx: any) => (
            <FeedCard
              key={tx.id}
              id={tx.id}
              otherPartyName={tx.senderId === session?.user?.id
                ? (tx.receiver?.displayName ?? tx.inviteEmail ?? tx.invitePhone ?? 'Unknown')
                : (tx.sender?.displayName ?? 'Unknown')}
              amount={Number(tx.amount) / 100}
              note={tx.note}
              status={tx.status}
              direction={tx.senderId === session?.user?.id ? 'sent' : 'received'}
              initiatedAt={tx.initiatedAt}
            />
          ))}
        </div>
      )}
    </div>
  )
}
