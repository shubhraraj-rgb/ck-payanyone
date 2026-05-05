'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { UserTable } from '@/components/admin/user-table'
import { TransactionTable } from '@/components/admin/transaction-table'

export default function AdminPage() {
  const [search, setSearch] = useState('')

  const { data: usersData } = useQuery({
    queryKey: ['admin-users', search],
    queryFn: async () => {
      const qs = search ? `?search=${encodeURIComponent(search)}` : ''
      const res = await fetch(`/api/admin/users${qs}`)
      return res.json() as Promise<{ users: any[] }>
    },
  })

  const { data: txnData } = useQuery({
    queryKey: ['admin-transactions'],
    queryFn: async () => {
      const res = await fetch('/api/admin/transactions')
      return res.json() as Promise<{ transactions: any[] }>
    },
  })

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#00254A' }}>CK Pay Anyone — Admin</h1>
          <p className="text-sm text-gray-400 mt-1">Internal tool · No auth gate</p>
        </div>
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>Users</h2>
          <UserTable users={usersData?.users ?? []} search={search} onSearchChange={setSearch} />
        </section>
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>Transactions</h2>
          <TransactionTable transactions={txnData?.transactions ?? []} />
        </section>
      </div>
    </div>
  )
}
