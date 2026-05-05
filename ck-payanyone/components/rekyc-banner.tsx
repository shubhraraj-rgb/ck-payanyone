// components/rekyc-banner.tsx
import Link from 'next/link'
import { AlertTriangleIcon } from 'lucide-react'

interface Props {
  deadlineDate: Date
}

export function ReKycBanner({ deadlineDate }: Props) {
  const daysLeft = Math.max(
    0,
    Math.ceil((deadlineDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
  )

  return (
    <div
      className="flex items-start gap-3 px-4 py-3 rounded-xl mx-4 mt-3"
      style={{ background: '#FEF9C3', border: '1px solid #FCD34D' }}
      role="alert"
    >
      <AlertTriangleIcon className="w-5 h-5 shrink-0 mt-0.5 text-yellow-600" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-yellow-800">Identity re-verification required</p>
        <p className="text-xs text-yellow-700 mt-0.5">
          {daysLeft > 0
            ? `You have ${daysLeft} day${daysLeft !== 1 ? 's' : ''} to re-verify before sends are blocked.`
            : 'Your grace period has ended. Sends are now blocked.'}
        </p>
        <Link href="/rekyc" className="mt-2 inline-block text-xs font-semibold underline text-yellow-900">
          Re-verify now →
        </Link>
      </div>
    </div>
  )
}
