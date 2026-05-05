'use client'
import { useMutation, useQueryClient } from '@tanstack/react-query'

interface AdminUser {
  id: string
  email: string
  handle: string | null
  displayName: string
  kycTier: string
  isRestricted: boolean
  balance: { ckBalance: number } | null
  _count: { sentTransactions: number }
}

interface Props {
  users: AdminUser[]
  search: string
  onSearchChange: (v: string) => void
}

async function patchUser(body: object) {
  const res = await fetch('/api/admin/users', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error('Failed to update user')
  return res.json()
}

export function UserTable({ users, search, onSearchChange }: Props) {
  const qc = useQueryClient()
  const mutation = useMutation({
    mutationFn: patchUser,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  })

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by email, handle, or name…"
          className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
          style={{ borderColor: '#D1DEE9' }}
        />
      </div>
      <div className="overflow-x-auto rounded-xl border" style={{ borderColor: '#D1DEE9' }}>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left">
            <tr>
              <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">User</th>
              <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">KYC</th>
              <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Balance</th>
              <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Restricted</th>
              <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t" style={{ borderColor: '#D1DEE9' }}>
                <td className="px-3 py-2">
                  <p className="font-medium" style={{ color: '#00254A' }}>{u.handle ? `@${u.handle}` : u.displayName}</p>
                  <p className="text-xs text-gray-400">{u.email}</p>
                </td>
                <td className="px-3 py-2">
                  <select
                    value={u.kycTier}
                    onChange={(e) => mutation.mutate({ userId: u.id, kycTier: e.target.value })}
                    className="border rounded px-2 py-1 text-xs"
                    style={{ borderColor: '#D1DEE9' }}
                  >
                    <option value="UNVERIFIED">UNVERIFIED</option>
                    <option value="VERIFIED">VERIFIED</option>
                  </select>
                </td>
                <td className="px-3 py-2 text-xs">
                  ${Number(u.balance?.ckBalance ?? 0).toFixed(2)}
                </td>
                <td className="px-3 py-2">
                  <button
                    onClick={() => mutation.mutate({ userId: u.id, isRestricted: !u.isRestricted })}
                    className="px-2 py-1 rounded text-xs font-medium"
                    style={{
                      background: u.isRestricted ? '#FEE2E2' : '#D1FAE5',
                      color: u.isRestricted ? '#B91C1C' : '#065F46',
                    }}
                  >
                    {u.isRestricted ? 'Unfreeze' : 'Freeze'}
                  </button>
                </td>
                <td className="px-3 py-2">
                  <button
                    onClick={() => mutation.mutate({ userId: u.id, action: 'RESET_WEEKLY_LIMIT' })}
                    className="px-2 py-1 rounded text-xs font-medium border"
                    style={{ borderColor: '#D1DEE9', color: '#236CFF' }}
                  >
                    Reset limit
                  </button>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-gray-400 text-sm">No users found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
