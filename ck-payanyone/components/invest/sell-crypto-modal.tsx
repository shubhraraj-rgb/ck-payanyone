'use client'
import { useState } from 'react'
import { CRYPTO_PRICES } from '@/lib/crypto-prices'

interface SellCryptoModalProps {
  asset: string
  holdingValue: number
  onClose: () => void
  onSuccess: () => void
}

export function SellCryptoModal({ asset, holdingValue, onClose, onSuccess }: SellCryptoModalProps) {
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

  async function handleSell() {
    const dollars = parseFloat(amount)
    if (!dollars || dollars <= 0) { setError('Enter a valid amount'); return }
    if (dollars > holdingValue) { setError('Amount exceeds holding value'); return }
    setLoading(true); setError(null)
    const res = await fetch('/api/invest/sell', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ asset, dollarAmount: dollars }),
    })
    const data = await res.json()
    if (!res.ok) { setError(data.error); setLoading(false); return }
    onSuccess()
  }

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ width: '100%', maxWidth: '430px', backgroundColor: '#fff', borderRadius: '20px 20px 0 0', padding: '28px 24px 40px' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '8px' }}>Sell {asset}</h2>
        <p style={{ color: 'var(--ck-muted)', fontSize: '0.875rem', marginBottom: '20px' }}>Current price: {fmt(CRYPTO_PRICES[asset] ?? 0)} · Holding value: {fmt(holdingValue)}</p>
        <div style={{ marginBottom: '8px' }}>
          <label style={{ fontSize: '0.875rem', fontWeight: 600, display: 'block', marginBottom: '6px' }}>Sell amount (USD)</label>
          <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00"
            style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '1rem' }} />
        </div>
        <p style={{ fontSize: '0.8rem', color: 'var(--ck-muted)', marginBottom: '16px' }}>Proceeds go to Invest Fiat Balance after ~1 second settlement.</p>
        {error && <p style={{ color: '#B00020', fontSize: '0.875rem', marginBottom: '12px' }}>{error}</p>}
        <div style={{ display: 'flex', gap: '12px' }}>
          <button onClick={onClose} style={{ flex: 1, padding: '14px', borderRadius: '8px', border: '1px solid var(--ck-border)', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
          <button onClick={handleSell} disabled={loading} style={{ flex: 1, padding: '14px', borderRadius: '8px', border: 'none', backgroundColor: loading ? '#ccc' : 'var(--ck-navy)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
            {loading ? 'Selling…' : `Sell ${asset}`}
          </button>
        </div>
      </div>
    </div>
  )
}
