'use client'
import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { AppHeader } from '@/components/app-header'
import { PayFlow } from '@/components/pay/pay-flow'

export default function PayPage() {
  const { data: session } = useSession()
  const [balance, setBalance] = useState({ ckBalance: 0, ckMoneyBalance: 0, ckMoneyEnrolled: false, hasLinkedBank: false })

  useEffect(() => {
    fetch('/api/user/balance').then(r => r.json()).then(d => {
      setBalance(prev => ({ ...prev, ckBalance: d.ckBalance ?? 0, ckMoneyBalance: d.ckMoneyBalance ?? 0 }))
    })
    if (session?.user?.id) {
      fetch('/api/user/profile').then(r => r.json()).then(d => {
        setBalance(prev => ({ ...prev, ckMoneyEnrolled: d.ckMoneyEnrolled ?? false, hasLinkedBank: (d.fundingSourceCount ?? 0) > 0 }))
      })
    }
  }, [session])

  return (
    <div>
      <AppHeader title="Pay or Request" showBack />
      <PayFlow balance={balance} />
    </div>
  )
}
