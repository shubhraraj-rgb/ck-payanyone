'use client'
import Link from 'next/link'

interface PendingTx {
  id: string
  otherPartyName: string
  amount: number
  note: string | null
}

interface Props {
  toAccept: PendingTx[]   // payments sent TO me — I need to accept/decline
  waitingOn: PendingTx[]  // payments I sent — waiting on other party
}

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

export function PendingActionsBanner({ toAccept, waitingOn }: Props) {
  if (toAccept.length === 0 && waitingOn.length === 0) return null

  return (
    <div style={{ padding: '0 16px 4px' }}>
      {/* === Needs my action === */}
      {toAccept.length > 0 && (
        <div style={{
          backgroundColor: '#FFF7ED',
          border: '1.5px solid #F59E0B',
          borderRadius: '12px',
          marginBottom: '10px',
          overflow: 'hidden',
        }}>
          <div style={{
            padding: '10px 14px 8px',
            display: 'flex', alignItems: 'center', gap: '8px',
            borderBottom: toAccept.length > 0 ? '1px solid #FDE68A' : 'none',
          }}>
            <span style={{ fontSize: '16px' }}>⏳</span>
            <p style={{ margin: 0, fontWeight: 700, fontSize: '0.8rem', color: '#92400E' }}>
              {toAccept.length === 1 ? 'Payment waiting for you' : `${toAccept.length} payments waiting for you`}
            </p>
          </div>
          {toAccept.map((tx, i) => (
            <Link
              key={tx.id}
              href={`/activity/${tx.id}`}
              style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '10px 14px',
                borderBottom: i < toAccept.length - 1 ? '1px solid #FDE68A' : 'none',
                textDecoration: 'none',
                backgroundColor: 'transparent',
              }}
            >
              <div>
                <p style={{ margin: 0, fontWeight: 600, fontSize: '0.875rem', color: '#1A1A1A' }}>
                  {tx.otherPartyName}
                </p>
                {tx.note && (
                  <p style={{ margin: '1px 0 0', fontSize: '0.75rem', color: '#92400E' }}>
                    {tx.note}
                  </p>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#1A7B3B' }}>
                  +{fmt(tx.amount)}
                </span>
                <span style={{
                  fontSize: '0.72rem', fontWeight: 700, padding: '3px 10px',
                  borderRadius: '99px', backgroundColor: '#1A7B3B', color: '#fff',
                  whiteSpace: 'nowrap',
                }}>
                  Accept →
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* === Waiting on others === */}
      {waitingOn.length > 0 && (
        <div style={{
          backgroundColor: '#F8FAFC',
          border: '1.5px solid #CBD5E1',
          borderRadius: '12px',
          marginBottom: '10px',
          overflow: 'hidden',
        }}>
          <div style={{
            padding: '10px 14px 8px',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex', alignItems: 'center', gap: '8px',
          }}>
            <span style={{ fontSize: '16px' }}>🕐</span>
            <p style={{ margin: 0, fontWeight: 700, fontSize: '0.8rem', color: '#475569' }}>
              {waitingOn.length === 1 ? 'Waiting on 1 person' : `Waiting on ${waitingOn.length} people`}
            </p>
          </div>
          {waitingOn.map((tx, i) => (
            <Link
              key={tx.id}
              href={`/activity/${tx.id}`}
              style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '10px 14px',
                borderBottom: i < waitingOn.length - 1 ? '1px solid #E2E8F0' : 'none',
                textDecoration: 'none',
              }}
            >
              <div>
                <p style={{ margin: 0, fontWeight: 600, fontSize: '0.875rem', color: '#1A1A1A' }}>
                  {tx.otherPartyName}
                </p>
                {tx.note && (
                  <p style={{ margin: '1px 0 0', fontSize: '0.75rem', color: '#64748B' }}>
                    {tx.note}
                  </p>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#1A1A1A' }}>
                  -{fmt(tx.amount)}
                </span>
                <span style={{
                  fontSize: '0.72rem', fontWeight: 600, padding: '3px 10px',
                  borderRadius: '99px', backgroundColor: '#E2E8F0', color: '#475569',
                  whiteSpace: 'nowrap',
                }}>
                  Remind →
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
