'use client'
import { useState } from 'react'

interface RequestCardProps {
  request: {
    id: string
    amount: number | string
    note?: string | null
    status: string
    expiresAt: string
    requester: { id: string; name?: string | null; handle?: string | null; image?: string | null }
    requestee: { id: string; name?: string | null; handle?: string | null; image?: string | null }
  }
  currentUserId: string
  onUpdate?: () => void
}

export function RequestCard({ request, currentUserId, onUpdate }: RequestCardProps) {
  const [loading, setLoading] = useState<'fulfill' | 'decline' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const isRequestee = request.requestee.id === currentUserId
  const isPending   = request.status === 'PENDING'
  const amount      = Number(request.amount).toFixed(2)
  const expiresDate = new Date(request.expiresAt).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  })

  const statusColors: Record<string, string> = {
    PENDING:   '#236CFF',
    FULFILLED: '#1F7A1F',
    DECLINED:  '#B00020',
    EXPIRED:   '#778899',
    CANCELLED: '#778899',
  }

  async function handleAction(action: 'fulfill' | 'decline') {
    setError(null)
    setLoading(action)
    try {
      const res = await fetch(`/api/requests/${request.id}/${action}`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong')
        return
      }
      onUpdate?.()
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(null)
    }
  }

  return (
    <div style={{
      border: '1px solid var(--ck-border)', borderRadius: '12px',
      padding: '16px', background: '#fff', display: 'flex', flexDirection: 'column', gap: '10px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#445566' }}>
            {isRequestee
              ? <>@{request.requester.handle} requested</>
              : <>You requested from @{request.requestee.handle}</>}
          </p>
          <p style={{
            margin: '4px 0 0', fontSize: '1.25rem', fontWeight: 700,
            color: 'var(--ck-navy)',
          }}>
            ${amount}
          </p>
        </div>
        <span style={{
          fontSize: '0.75rem', fontWeight: 600, padding: '2px 10px',
          borderRadius: '12px', background: `${statusColors[request.status]}18`,
          color: statusColors[request.status],
        }}>
          {request.status}
        </span>
      </div>

      {request.note && (
        <p style={{ margin: 0, fontSize: '0.875rem', color: '#556677', fontStyle: 'italic' }}>
          "{request.note}"
        </p>
      )}

      {isPending && (
        <p style={{ margin: 0, fontSize: '0.75rem', color: '#778899' }}>
          Expires {expiresDate}
        </p>
      )}

      {error && (
        <p style={{ margin: 0, fontSize: '0.8125rem', color: '#B00020' }}>{error}</p>
      )}

      {isRequestee && isPending && (
        <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
          <button
            onClick={() => handleAction('fulfill')}
            disabled={loading !== null}
            style={{
              flex: 1, padding: '10px', borderRadius: '20px',
              backgroundColor: loading === 'fulfill' ? '#B0C8FF' : 'var(--ck-blue)',
              color: '#fff', border: 'none', fontWeight: 700,
              fontSize: '0.875rem', cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading === 'fulfill' ? 'Paying…' : 'Pay'}
          </button>
          <button
            onClick={() => handleAction('decline')}
            disabled={loading !== null}
            style={{
              flex: 1, padding: '10px', borderRadius: '20px',
              backgroundColor: '#fff', color: '#B00020',
              border: '1px solid #B00020', fontWeight: 700,
              fontSize: '0.875rem', cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading === 'decline' ? 'Declining…' : 'Decline'}
          </button>
        </div>
      )}
    </div>
  )
}
