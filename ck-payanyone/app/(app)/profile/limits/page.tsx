'use client'
import { useState, useEffect } from 'react'
import { AppHeader } from '@/components/app-header'

export default function LimitsPage() {
  const [data, setData] = useState<any>(null)
  const [submitting, setSubmitting] = useState(false)

  async function load() {
    const [kycRes, balRes] = await Promise.all([fetch('/api/user/kyc'), fetch('/api/user/balance')])
    setData({ ...(await kycRes.json()), ...(await balRes.json()) })
  }

  useEffect(() => { load() }, [])

  async function handleVerify() {
    setSubmitting(true)
    await fetch('/api/user/kyc', { method: 'POST' })
    setTimeout(() => { load(); setSubmitting(false) }, 2500)
  }

  if (!data) return null
  const weeklyLimit = data.kycTier === 'VERIFIED' ? 4999 : 299.99
  const sent = data.weeklySent ?? 0
  const pct = Math.min((sent / weeklyLimit) * 100, 100)
  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

  return (
    <div>
      <AppHeader title="Account Limits" showBack />
      <div style={{ padding: '20px 16px' }}>
        <div style={{ padding: '20px', borderRadius: '12px', border: '1px solid var(--ck-border)', marginBottom: '20px' }}>
          <p style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ck-muted)', marginBottom: '8px' }}>Weekly Send Limit</p>
          <p style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '8px' }}>{fmt(sent)} <span style={{ fontSize: '1rem', color: 'var(--ck-muted)' }}>of {fmt(weeklyLimit)}</span></p>
          <div style={{ height: '8px', backgroundColor: '#E8F0FF', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pct}%`, backgroundColor: pct > 80 ? '#B00020' : 'var(--ck-blue)', borderRadius: '4px', transition: 'width 0.3s' }} />
          </div>
        </div>

        <div style={{ padding: '16px', borderRadius: '12px', border: '1px solid var(--ck-border)' }}>
          <p style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ck-muted)', marginBottom: '8px' }}>Identity Verification</p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontWeight: 600, margin: '0 0 2px' }}>{data.kycTier === 'VERIFIED' ? 'Verified' : 'Not Verified'}</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--ck-muted)', margin: 0 }}>Status: {data.kycStatus}</p>
            </div>
            <span style={{
              padding: '4px 12px', borderRadius: '99px', fontSize: '11px', fontWeight: 700,
              backgroundColor: data.kycTier === 'VERIFIED' ? '#E8F9E8' : '#FFFBEB',
              color: data.kycTier === 'VERIFIED' ? '#1F7A1F' : '#92400E',
            }}>{data.kycTier}</span>
          </div>

          {data.kycTier !== 'VERIFIED' && data.kycStatus !== 'PENDING' && (
            <button onClick={handleVerify} disabled={submitting} style={{
              marginTop: '16px', width: '100%', padding: '12px', borderRadius: '8px', border: 'none',
              backgroundColor: submitting ? '#ccc' : 'var(--ck-green-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer',
            }}>
              {submitting ? 'Verifying…' : 'Verify Identity — Increase to $4,999/week'}
            </button>
          )}
          {data.kycStatus === 'PENDING' && (
            <p style={{ marginTop: '12px', fontSize: '0.875rem', color: 'var(--ck-muted)' }}>Verification in progress…</p>
          )}
        </div>
      </div>
    </div>
  )
}
