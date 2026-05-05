'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { ShieldCheckIcon } from 'lucide-react'

type Step = 'intro' | 'confirm' | 'done'

export default function ReKycPage() {
  const [step, setStep] = useState<Step>('intro')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleConfirm() {
    setLoading(true)
    // Simulated re-KYC: call profile PATCH to clear reKycRequiredAt
    await fetch('/api/user/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reKycRequiredAt: null }),
    })
    setLoading(false)
    setStep('done')
  }

  if (step === 'done') {
    return (
      <div className="mx-auto max-w-[430px] min-h-screen bg-white flex flex-col items-center justify-center gap-4 px-8 text-center">
        <ShieldCheckIcon className="w-16 h-16" style={{ color: '#1F7A1F' }} />
        <h2 className="text-xl font-bold" style={{ color: '#00254A' }}>Verification complete</h2>
        <p className="text-sm text-gray-500">
          Your identity has been re-verified. You can now send money as usual.
        </p>
        <button
          onClick={() => router.push('/home')}
          className="mt-4 w-full rounded-xl py-3 text-white font-semibold"
          style={{ background: '#236CFF' }}
        >
          Back to home
        </button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[430px] min-h-screen bg-white flex flex-col">
      <AppHeader title="Re-verify Identity" showBack />
      <div className="flex-1 flex flex-col px-6 py-8 gap-6">
        <div className="flex flex-col items-center text-center gap-3">
          <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: '#EFF6FF' }}>
            <ShieldCheckIcon className="w-8 h-8" style={{ color: '#236CFF' }} />
          </div>
          <h2 className="text-xl font-bold" style={{ color: '#00254A' }}>Confirm your identity</h2>
          <p className="text-sm text-gray-500">
            Federal regulations require us to periodically re-verify your identity. This takes about 2 minutes and your funds are safe.
          </p>
        </div>

        <div className="rounded-xl border divide-y" style={{ borderColor: '#D1DEE9' }}>
          {[
            { label: 'Full legal name', value: 'Confirm on next screen' },
            { label: 'Date of birth', value: 'Confirm on next screen' },
            { label: 'Last 4 of SSN', value: 'Confirm on next screen' },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between px-4 py-3">
              <span className="text-sm text-gray-600">{label}</span>
              <span className="text-sm font-medium" style={{ color: '#00254A' }}>{value}</span>
            </div>
          ))}
        </div>

        <button
          onClick={step === 'intro' ? () => setStep('confirm') : handleConfirm}
          disabled={loading}
          className="w-full rounded-xl py-3.5 text-white font-semibold disabled:opacity-60"
          style={{ background: '#236CFF' }}
        >
          {step === 'intro' ? 'Continue' : loading ? 'Verifying…' : 'Confirm & verify'}
        </button>

        <p className="text-xs text-center text-gray-400">
          Your information is encrypted and never shared with third parties.
        </p>
      </div>
    </div>
  )
}
