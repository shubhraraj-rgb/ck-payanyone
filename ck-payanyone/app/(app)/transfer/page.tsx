'use client'
import { useState, useEffect } from 'react'
import { AppHeader } from '@/components/app-header'
import { TransferFlow } from '@/components/transfer/transfer-flow'

export default function TransferPage() {
  const [data, setData] = useState<{ balance: number; sources: any[] } | null>(null)

  async function reload() {
    const [balRes, srcRes] = await Promise.all([
      fetch('/api/user/balance').then(r => r.json()),
      fetch('/api/user/funding-sources').then(r => r.json()),
    ])
    setData({ balance: balRes.ckBalance ?? 0, sources: Array.isArray(srcRes) ? srcRes : [] })
  }

  useEffect(() => { reload() }, [])

  return (
    <div>
      <AppHeader title="Transfer" showBack />
      {data ? <TransferFlow balance={data.balance} sources={data.sources} onReload={reload} /> : (
        <div style={{ padding: '40px 16px', textAlign: 'center', color: '#6B6C72', fontSize: '0.875rem' }}>Loading…</div>
      )}
    </div>
  )
}
