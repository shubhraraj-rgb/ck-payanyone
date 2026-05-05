'use client'
import { useState } from 'react'
import { CRYPTO_ASSETS, CRYPTO_PRICES } from '@/lib/crypto-prices'

interface BuyCryptoModalProps {
  fiatBalance: number
  onClose: () => void
  onSuccess: () => void
}

export function BuyCryptoModal({ fiatBalance, onClose, onSuccess }: BuyCryptoModalProps) {
  const [asset, setAsset] = useState('BTC')
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
  const price = CRYPTO_PRICES[asset] ?? 0
  const qty = amount ? (parseFloat(amount) / price).toFixed(8) : '0'

  async function handleBuy() {
    const dollars = parseFloat(amount)
    if (!dollars || dollars <= 0) { setError('Enter a valid amount'); return }
    if (dollars > fiatBalance) { setError('Insufficient fiat balance'); return }
    setLoading(true); setError(null)
    const res = await fetch('/api/invest/buy', {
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
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '20px' }}>Buy Crypto</h2>
        <div style={{ marginBottom: '16px' }}>
          <label style={{ fontSize: '0.875rem', fontWeight: 600, display: 'block', marginBottom: '6px' }}>Asset</label>
          <select value={asset} onChange={e => setAsset(e.target.value)} style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '1rem' }}>
            {CRYPTO_ASSETS.map(a => <option key={a} value={a}>{a} — {fmt(CRYPTO_PRICES[a])}</option>)}
          </select>
        </div>
        <div style={{ marginBottom: '8px' }}>
          <label style={{ fontSize: '0.875rem', fontWeight: 600, display: 'block', marginBottom: '6px' }}>Amount (USD)</label>
          <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00"
            style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '1rem' }} />
        </div>
        <p style={{ fontSize: '0.8rem', color: 'var(--ck-muted)', marginBottom: '4px' }}>You&apos;ll receive ≈ {qty} {asset}</p>
        <p style={{ fontSize: '0.8rem', color: 'var(--ck-muted)', marginBottom: '16px' }}>Available: {fmt(fiatBalance)}</p>
        {error && <p style={{ color: '#B00020', fontSize: '0.875rem', marginBottom: '12px' }}>{error}</p>}
        <div style={{ display: 'flex', gap: '12px' }}>
          <button onClick={onClose} style={{ flex: 1, padding: '14px', borderRadius: '8px', border: '1px solid var(--ck-border)', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
          <button onClick={handleBuy} disabled={loading} style={{ flex: 1, padding: '14px', borderRadius: '8px', border: 'none', backgroundColor: loading ? '#ccc' : 'var(--ck-navy)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
            {loading ? 'Buying…' : `Buy ${asset}`}
          </button>
        </div>
      </div>
    </div>
  )
}
