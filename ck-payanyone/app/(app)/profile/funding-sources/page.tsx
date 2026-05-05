'use client'
import { useState, useEffect } from 'react'
import { AppHeader } from '@/components/app-header'

export default function FundingSourcesPage() {
  const [sources, setSources] = useState<any[]>([])
  const [showAddBank, setShowAddBank] = useState(false)
  const [showAddCard, setShowAddCard] = useState(false)

  async function load() {
    const res = await fetch('/api/user/funding-sources')
    if (res.ok) setSources(await res.json())
  }

  useEffect(() => { load() }, [])

  async function handleDelete(id: string) {
    await fetch('/api/user/funding-sources', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceId: id }),
    })
    load()
  }

  const inp = { width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '1rem', marginBottom: '12px' } as React.CSSProperties

  return (
    <div>
      <AppHeader title="Funding Sources" showBack />
      <div style={{ padding: '16px' }}>
        {sources.map(s => (
          <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 0', borderBottom: '1px solid var(--ck-border)' }}>
            <div>
              <p style={{ fontWeight: 600, fontSize: '0.95rem', margin: '0 0 2px' }}>{s.displayName}</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--ck-muted)', margin: 0 }}>···· {s.last4} · {s.type === 'BANK' ? 'Bank' : 'Debit Card'}</p>
            </div>
            <button onClick={() => handleDelete(s.id)} style={{ fontSize: '0.8rem', color: '#B00020', background: 'none', border: 'none', cursor: 'pointer' }}>Remove</button>
          </div>
        ))}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '20px' }}>
          <button onClick={() => setShowAddBank(true)} style={{ padding: '14px', borderRadius: '8px', border: '1px solid var(--ck-border)', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>+ Link Bank Account</button>
          <button onClick={() => setShowAddCard(true)} style={{ padding: '14px', borderRadius: '8px', border: '1px solid var(--ck-border)', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>+ Add Debit Card</button>
        </div>

        {showAddBank && (
          <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 100 }}>
            <div style={{ width: '100%', maxWidth: '430px', backgroundColor: '#fff', borderRadius: '20px 20px 0 0', padding: '28px 24px 40px' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '20px' }}>Link Bank Account</h2>
              <form onSubmit={async (e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                const res = await fetch('/api/user/funding-sources', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ type: 'BANK', displayName: fd.get('displayName'), routingNumber: fd.get('routingNumber'), accountNumber: fd.get('accountNumber') }),
                })
                if (res.ok) { setShowAddBank(false); load() }
              }}>
                <input name="displayName" placeholder="Bank nickname" style={inp} required />
                <input name="routingNumber" placeholder="Routing number (9 digits)" maxLength={9} style={inp} required />
                <input name="accountNumber" placeholder="Account number" style={inp} required />
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button type="button" onClick={() => setShowAddBank(false)} style={{ flex: 1, padding: '14px', borderRadius: '8px', border: '1px solid var(--ck-border)', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                  <button type="submit" style={{ flex: 1, padding: '14px', borderRadius: '8px', border: 'none', backgroundColor: 'var(--ck-green-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Link Bank</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showAddCard && (
          <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 100 }}>
            <div style={{ width: '100%', maxWidth: '430px', backgroundColor: '#fff', borderRadius: '20px 20px 0 0', padding: '28px 24px 40px' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '8px' }}>Add Debit Card</h2>
              <p style={{ color: 'var(--ck-muted)', fontSize: '0.875rem', marginBottom: '20px' }}>Debit cards only. 1.5% fee for instant funding.</p>
              <form onSubmit={async (e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                const res = await fetch('/api/user/funding-sources', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ type: 'DEBIT_CARD', displayName: fd.get('displayName'), cardNumber: fd.get('cardNumber'), expiry: fd.get('expiry'), cvv: fd.get('cvv'), zip: fd.get('zip') }),
                })
                if (res.ok) { setShowAddCard(false); load() }
              }}>
                <input name="displayName" placeholder="Card nickname" style={inp} required />
                <input name="cardNumber" placeholder="Card number (16 digits)" maxLength={16} style={inp} required />
                <input name="expiry" placeholder="MM/YY" maxLength={5} style={inp} required />
                <input name="cvv" placeholder="CVV" maxLength={4} style={inp} required />
                <input name="zip" placeholder="Billing ZIP" maxLength={5} style={inp} required />
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button type="button" onClick={() => setShowAddCard(false)} style={{ flex: 1, padding: '14px', borderRadius: '8px', border: '1px solid var(--ck-border)', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                  <button type="submit" style={{ flex: 1, padding: '14px', borderRadius: '8px', border: 'none', backgroundColor: 'var(--ck-green-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Add Card</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
