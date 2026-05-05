'use client'
import { useMutation, useQueryClient } from '@tanstack/react-query'

function timeAgo(date: string | Date): string {
  const diff = Date.now() - new Date(date).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

const STATUSES = ['CREATED', 'PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'REVERSED', 'CANCELLED', 'EXPIRED'] as const
type TxnStatus = typeof STATUSES[number]

interface AdminTxn {
  id: string
  amount: number
  type: string
  status: string
  note: string | null
  initiatedAt: string
  sender: { handle: string | null; email: string; displayName: string } | null
  receiver: { handle: string | null; email: string; displayName: string } | null
}

interface Props {
  transactions: AdminTxn[]
}

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  CREATED:    { bg: '#F3F4F6', text: '#374151' },
  PENDING:    { bg: '#FEF9C3', text: '#854D0E' },
  PROCESSING: { bg: '#DBEAFE', text: '#1D4ED8' },
  COMPLETED:  { bg: '#D1FAE5', text: '#065F46' },
  FAILED:     { bg: '#FEE2E2', text: '#B91C1C' },
  REVERSED:   { bg: '#EDE9FE', text: '#5B21B6' },
  CANCELLED:  { bg: '#F3F4F6', text: '#374151' },
  EXPIRED:    { bg: '#F3F4F6', text: '#374151' },
}

export function TransactionTable({ transactions }: Props) {
  const qc = useQueryClient()
  const mutation = useMutation({
    mutationFn: async ({ transactionId, status }: { transactionId: string; status: string }) => {
      const res = await fetch('/api/admin/transactions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactionId, status }),
      })
      if (!res.ok) throw new Error('Failed')
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-transactions'] }),
  })

  return (
    <div className="overflow-x-auto rounded-xl border" style={{ borderColor: '#D1DEE9' }}>
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left">
          <tr>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">ID</th>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">From → To</th>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Amount</th>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Type</th>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Status</th>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Age</th>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Force state</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((txn) => {
            const colors = STATUS_COLORS[txn.status] ?? STATUS_COLORS.CANCELLED
            return (
              <tr key={txn.id} className="border-t" style={{ borderColor: '#D1DEE9' }}>
                <td className="px-3 py-2 font-mono text-xs text-gray-400">{txn.id.slice(0, 8)}…</td>
                <td className="px-3 py-2 text-xs">
                  <span style={{ color: '#00254A' }}>
                    {txn.sender?.handle ? `@${txn.sender.handle}` : txn.sender?.email ?? '—'}
                  </span>
                  <span className="text-gray-400 mx-1">→</span>
                  <span style={{ color: '#00254A' }}>
                    {txn.receiver?.handle ? `@${txn.receiver.handle}` : txn.receiver?.email ?? '—'}
                  </span>
                </td>
                <td className="px-3 py-2 text-xs font-medium">${Number(txn.amount).toFixed(2)}</td>
                <td className="px-3 py-2 text-xs text-gray-500">{txn.type}</td>
                <td className="px-3 py-2">
                  <span className="px-2 py-0.5 rounded text-xs font-medium" style={{ background: colors.bg, color: colors.text }}>
                    {txn.status}
                  </span>
                </td>
                <td className="px-3 py-2 text-xs text-gray-400">{timeAgo(txn.initiatedAt)}</td>
                <td className="px-3 py-2">
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) mutation.mutate({ transactionId: txn.id, status: e.target.value })
                      e.target.value = ''
                    }}
                    className="border rounded px-2 py-1 text-xs"
                    style={{ borderColor: '#D1DEE9' }}
                  >
                    <option value="" disabled>Force…</option>
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
              </tr>
            )
          })}
          {transactions.length === 0 && (
            <tr>
              <td colSpan={7} className="px-3 py-6 text-center text-gray-400 text-sm">No transactions.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
