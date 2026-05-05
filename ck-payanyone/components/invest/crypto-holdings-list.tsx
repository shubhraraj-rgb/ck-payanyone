import { CRYPTO_PRICES } from '@/lib/crypto-prices'

interface Holding { id: string; asset: string; quantity: number; avgCostBasis: number; currentValue: number }

interface CryptoHoldingsListProps {
  holdings: Holding[]
  onSell: (asset: string) => void
}

export function CryptoHoldingsList({ holdings, onSell }: CryptoHoldingsListProps) {
  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
  const fmtQty = (n: number) => n < 0.01 ? n.toFixed(8) : n.toFixed(4)

  if (!holdings.length) {
    return (
      <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--ck-muted)', fontSize: '0.875rem' }}>
        No crypto holdings yet. Buy crypto with your fiat balance.
      </div>
    )
  }

  return (
    <div style={{ padding: '0 16px' }}>
      <p style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--ck-muted)', marginBottom: '8px' }}>Holdings</p>
      {holdings.map(h => {
        const currentPrice = CRYPTO_PRICES[h.asset] ?? 0
        const gainLoss = h.currentValue - (Number(h.avgCostBasis) * Number(h.quantity))
        const gainLossColor = gainLoss >= 0 ? '#1F7A1F' : '#B00020'
        return (
          <div key={h.id} style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '14px 0', borderBottom: '1px solid var(--ck-border)',
          }}>
            <div>
              <p style={{ fontWeight: 700, fontSize: '0.95rem', margin: '0 0 2px' }}>{h.asset}</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--ck-muted)', margin: 0 }}>
                {fmtQty(Number(h.quantity))} @ {fmt(currentPrice)}
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <p style={{ fontWeight: 700, margin: '0 0 2px' }}>{fmt(Number(h.currentValue))}</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '11px', color: gainLossColor }}>{gainLoss >= 0 ? '+' : ''}{fmt(gainLoss)}</span>
                <button onClick={() => onSell(h.asset)} style={{
                  fontSize: '11px', fontWeight: 700, padding: '2px 10px', borderRadius: '99px',
                  border: '1px solid var(--ck-navy)', color: 'var(--ck-navy)', background: 'transparent', cursor: 'pointer',
                }}>Sell</button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
