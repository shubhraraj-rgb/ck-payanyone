'use client'
import { useState, useEffect } from 'react'
import { AppHeader } from '@/components/app-header'
import { FiatBalanceCard } from '@/components/invest/fiat-balance-card'
import { CryptoHoldingsList } from '@/components/invest/crypto-holdings-list'
import { BuyCryptoModal } from '@/components/invest/buy-crypto-modal'
import { SellCryptoModal } from '@/components/invest/sell-crypto-modal'

export default function InvestPage() {
  const [data, setData] = useState<any>(null)
  const [buyOpen, setBuyOpen] = useState(false)
  const [sellAsset, setSellAsset] = useState<string | null>(null)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [withdrawAmt, setWithdrawAmt] = useState('')
  const [withdrawDest, setWithdrawDest] = useState<'CK_BALANCE' | 'LINKED_BANK'>('CK_BALANCE')
  const [withdrawError, setWithdrawError] = useState<string | null>(null)

  async function load() {
    const [balRes, holdingsRes] = await Promise.all([
      fetch('/api/user/balance'),
      fetch('/api/invest/holdings'),
    ])
    const bal = await balRes.json()
    const holdings = await holdingsRes.json()
    setData({ ...bal, holdings })
  }

  useEffect(() => { load() }, [])

  async function handleWithdraw() {
    const amt = parseFloat(withdrawAmt)
    if (!amt || amt <= 0) { setWithdrawError('Enter a valid amount'); return }
    const res = await fetch('/api/invest/withdraw', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: amt, destination: withdrawDest }),
    })
    const d = await res.json()
    if (!res.ok) { setWithdrawError(d.error); return }
    setWithdrawOpen(false)
    setWithdrawAmt('')
    load()
  }

  if (!data) return <div style={{ padding: '80px 24px', textAlign: 'center', color: 'var(--ck-muted)' }}>Loading…</div>

  return (
    <div>
      <AppHeader title="CK Invest" />
      <FiatBalanceCard
        fiatBalance={data.ckInvestFiatBalance ?? 0}
        cryptoValue={data.ckInvestCryptoValue ?? 0}
        onWithdraw={() => setWithdrawOpen(true)}
      />
      <div style={{ padding: '0 16px 16px', display: 'flex', gap: '12px' }}>
        <button onClick={() => setBuyOpen(true)} style={{
          flex: 1, padding: '12px', borderRadius: '8px', border: 'none',
          backgroundColor: 'var(--ck-navy)', color: '#fff', fontWeight: 700, cursor: 'pointer',
        }}>Buy Crypto</button>
      </div>
      <CryptoHoldingsList holdings={data.holdings ?? []} onSell={asset => setSellAsset(asset)} />

      {buyOpen && (
        <BuyCryptoModal
          fiatBalance={data.ckInvestFiatBalance ?? 0}
          onClose={() => setBuyOpen(false)}
          onSuccess={() => { setBuyOpen(false); load() }}
        />
      )}
      {sellAsset && (
        <SellCryptoModal
          asset={sellAsset}
          holdingValue={(data.holdings ?? []).find((h: any) => h.asset === sellAsset)?.currentValue ?? 0}
          onClose={() => setSellAsset(null)}
          onSuccess={() => { setSellAsset(null); load() }}
        />
      )}
      {withdrawOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ width: '100%', maxWidth: '430px', backgroundColor: '#fff', borderRadius: '20px 20px 0 0', padding: '28px 24px 40px' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '20px' }}>Withdraw Fiat</h2>
            <div style={{ marginBottom: '12px' }}>
              <label style={{ fontSize: '0.875rem', fontWeight: 600, display: 'block', marginBottom: '6px' }}>Amount (USD)</label>
              <input type="number" value={withdrawAmt} onChange={e => setWithdrawAmt(e.target.value)} placeholder="0.00"
                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '1rem' }} />
            </div>
            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '0.875rem', fontWeight: 600, display: 'block', marginBottom: '6px' }}>Destination</label>
              <select value={withdrawDest} onChange={e => setWithdrawDest(e.target.value as any)} style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '1rem' }}>
                <option value="CK_BALANCE">CK Balance</option>
                <option value="LINKED_BANK">Linked Bank (simulated)</option>
              </select>
            </div>
            {withdrawError && <p style={{ color: '#B00020', fontSize: '0.875rem', marginBottom: '12px' }}>{withdrawError}</p>}
            <div style={{ display: 'flex', gap: '12px' }}>
              <button onClick={() => setWithdrawOpen(false)} style={{ flex: 1, padding: '14px', borderRadius: '8px', border: '1px solid var(--ck-border)', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
              <button onClick={handleWithdraw} style={{ flex: 1, padding: '14px', borderRadius: '8px', border: 'none', backgroundColor: 'var(--ck-green-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Withdraw</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
