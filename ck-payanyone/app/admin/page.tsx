'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { UserTable } from '@/components/admin/user-table'
import { TransactionTable } from '@/components/admin/transaction-table'

function timeAgo(date: string | Date): string {
  const diff = Date.now() - new Date(date).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

const R_CODES = ['R01', 'R02', 'R03', 'R08', 'R10', 'R29'] as const

export default function AdminPage() {
  const [search, setSearch] = useState('')
  const qc = useQueryClient()

  // ACH override form state
  const [achUserId, setAchUserId] = useState('')
  const [achCode, setAchCode] = useState<typeof R_CODES[number]>('R01')
  const [achMsg, setAchMsg] = useState('')

  // Clock advance form state
  const [clockUserId, setClockUserId] = useState('')
  const [shiftDays, setShiftDays] = useState('7')
  const [clockMsg, setClockMsg] = useState('')

  // Maintenance state
  const [maintMsg, setMaintMsg] = useState('')
  const [maintRestoredAt, setMaintRestoredAt] = useState('')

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

  const { data: inviteData } = useQuery({
    queryKey: ['admin-invites'],
    queryFn: async () => {
      const res = await fetch('/api/admin/transactions')
      const d = await res.json() as { transactions: any[] }
      return d.transactions.filter((t: any) => t.type === 'INVITE' && t.status === 'PENDING')
    },
  })

  const { data: systemStatus } = useQuery({
    queryKey: ['system-status'],
    queryFn: async () => {
      const res = await fetch('/api/system/status')
      return res.json() as Promise<{ maintenance: boolean; message: string; restoredAt: string | null }>
    },
  })

  const maintMutation = useMutation({
    mutationFn: async (payload: { maintenance: boolean; message?: string; restoredAt?: string | null }) => {
      await fetch('/api/system/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['system-status'] }),
  })

  async function submitAchOverride(e: React.FormEvent) {
    e.preventDefault()
    const res = await fetch('/api/admin/ach-override', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: achUserId, rCode: achCode }),
    })
    const d = await res.json()
    setAchMsg(d.message ?? d.error ?? 'Done')
  }

  async function submitClockAdvance(e: React.FormEvent) {
    e.preventDefault()
    const res = await fetch('/api/admin/clock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: clockUserId, shiftDays: parseInt(shiftDays, 10) }),
    })
    const d = await res.json()
    setClockMsg(d.message ?? d.error ?? 'Done')
    qc.invalidateQueries({ queryKey: ['admin-transactions'] })
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto space-y-10">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#00254A' }}>CK Pay Anyone — Admin</h1>
          <p className="text-sm text-gray-400 mt-1">Internal tool · No auth gate</p>
        </div>

        {/* System Status */}
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>System Status</h2>
          <div className="rounded-xl border bg-white p-4 space-y-3" style={{ borderColor: '#D1DEE9' }}>
            <div className="flex items-center gap-3">
              <span className="text-sm">Maintenance mode:</span>
              <span
                className="px-2 py-0.5 rounded text-xs font-bold"
                style={{
                  background: systemStatus?.maintenance ? '#FEE2E2' : '#D1FAE5',
                  color: systemStatus?.maintenance ? '#B91C1C' : '#065F46',
                }}
              >
                {systemStatus?.maintenance ? 'ON' : 'OFF'}
              </span>
            </div>
            <input
              placeholder="Banner message (optional)"
              value={maintMsg}
              onChange={(e) => setMaintMsg(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
              style={{ borderColor: '#D1DEE9' }}
            />
            <input
              placeholder="Est. restoration time (e.g. 3:00 PM PT)"
              value={maintRestoredAt}
              onChange={(e) => setMaintRestoredAt(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
              style={{ borderColor: '#D1DEE9' }}
            />
            <div className="flex gap-2">
              <button
                onClick={() => maintMutation.mutate({ maintenance: true, message: maintMsg || undefined, restoredAt: maintRestoredAt || null })}
                className="px-4 py-2 rounded-lg text-sm font-medium text-white"
                style={{ background: '#B91C1C' }}
              >
                Enable maintenance
              </button>
              <button
                onClick={() => maintMutation.mutate({ maintenance: false })}
                className="px-4 py-2 rounded-lg text-sm font-medium text-white"
                style={{ background: '#1F7A1F' }}
              >
                Disable maintenance
              </button>
            </div>
          </div>
        </section>

        {/* Users */}
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>Users</h2>
          <UserTable users={usersData?.users ?? []} search={search} onSearchChange={setSearch} />
        </section>

        {/* ACH Override */}
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>ACH Override (UC-53)</h2>
          <form onSubmit={submitAchOverride} className="rounded-xl border bg-white p-4 space-y-3" style={{ borderColor: '#D1DEE9' }}>
            <p className="text-xs text-gray-500">Set a return code that fires on the user&apos;s next LINKED_BANK send. Cleared after one use.</p>
            <input
              required
              placeholder="User ID"
              value={achUserId}
              onChange={(e) => setAchUserId(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
              style={{ borderColor: '#D1DEE9' }}
            />
            <select
              value={achCode}
              onChange={(e) => setAchCode(e.target.value as any)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
              style={{ borderColor: '#D1DEE9' }}
            >
              {R_CODES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <button type="submit" className="px-4 py-2 rounded-lg text-sm font-medium text-white" style={{ background: '#236CFF' }}>
              Set ACH override
            </button>
            {achMsg && <p className="text-xs text-green-700 mt-1">{achMsg}</p>}
          </form>
        </section>

        {/* Clock Advance */}
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>Advance Mock Clock</h2>
          <form onSubmit={submitClockAdvance} className="rounded-xl border bg-white p-4 space-y-3" style={{ borderColor: '#D1DEE9' }}>
            <p className="text-xs text-gray-500">Shifts weeklyResetAt backward so time-based limits trigger immediately.</p>
            <input
              required
              placeholder="User ID"
              value={clockUserId}
              onChange={(e) => setClockUserId(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
              style={{ borderColor: '#D1DEE9' }}
            />
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-600">Shift back by</label>
              <input
                type="number"
                min={1}
                max={30}
                value={shiftDays}
                onChange={(e) => setShiftDays(e.target.value)}
                className="w-20 border rounded-lg px-3 py-2 text-sm"
                style={{ borderColor: '#D1DEE9' }}
              />
              <span className="text-sm text-gray-600">days</span>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg text-sm font-medium text-white" style={{ background: '#236CFF' }}>
              Advance clock
            </button>
            {clockMsg && <p className="text-xs text-green-700 mt-1">{clockMsg}</p>}
          </form>
        </section>

        {/* Transactions */}
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>Transactions</h2>
          <TransactionTable transactions={txnData?.transactions ?? []} />
        </section>

        {/* Pending Invites */}
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>Pending Invites</h2>
          <div className="overflow-x-auto rounded-xl border bg-white" style={{ borderColor: '#D1DEE9' }}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left">
                <tr>
                  <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Sender</th>
                  <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Amount</th>
                  <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Expires</th>
                  <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Status</th>
                </tr>
              </thead>
              <tbody>
                {(inviteData ?? []).map((inv: any) => {
                  const expiresAt = inv.expiresAt ? new Date(inv.expiresAt) : null
                  const expired = expiresAt && expiresAt < new Date()
                  return (
                    <tr key={inv.id} className="border-t" style={{ borderColor: '#D1DEE9' }}>
                      <td className="px-3 py-2 text-xs">@{inv.sender?.handle ?? inv.sender?.email}</td>
                      <td className="px-3 py-2 text-xs">${Number(inv.amount).toFixed(2)}</td>
                      <td className="px-3 py-2 text-xs text-gray-500">
                        {expiresAt ? timeAgo(expiresAt) : '—'}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className="px-2 py-0.5 rounded text-xs font-medium"
                          style={{ background: expired ? '#FEE2E2' : '#FEF9C3', color: expired ? '#B91C1C' : '#854D0E' }}
                        >
                          {expired ? 'EXPIRED' : 'PENDING'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
                {!(inviteData ?? []).length && (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-gray-400 text-sm">No pending invites.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}
