'use client'
import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { PhoneIcon, MailIcon, MessageCircleIcon, CheckCircleIcon } from 'lucide-react'

function SupportContent() {
  const params = useSearchParams()
  const txnId = params.get('txnId')
  const [callbackSubmitted, setCallbackSubmitted] = useState(false)
  const [callbackPhone, setCallbackPhone] = useState('')

  const emailSubject = txnId
    ? `CK Pay Anyone — Help with transaction ${txnId}`
    : 'CK Pay Anyone — Support request'
  const emailBody = txnId
    ? `Hi CK Support,\n\nI need help with transaction ID: ${txnId}\n\n[Please describe your issue here]`
    : `Hi CK Support,\n\n[Please describe your issue here]`
  const mailtoHref = `mailto:support@creditkarma.com?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`

  function handleCallbackSubmit(e: React.FormEvent) {
    e.preventDefault()
    console.log('[Support] Phone callback requested:', { phone: callbackPhone, txnId })
    setCallbackSubmitted(true)
  }

  return (
    <div className="mx-auto max-w-[430px] min-h-screen bg-white flex flex-col">
      <AppHeader title="Contact Support" showBack />
      <div className="flex-1 px-4 py-6 space-y-4">
        <p className="text-sm text-gray-500">Choose how you&apos;d like to get help.</p>

        {/* Chat (mailto) */}
        <a
          href={mailtoHref}
          className="flex items-center gap-4 rounded-xl border px-4 py-4 hover:bg-gray-50 transition-colors"
          style={{ borderColor: 'var(--ck-border)' }}
        >
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: '#EFF6FF' }}>
            <MessageCircleIcon className="w-5 h-5" style={{ color: 'var(--ck-blue)' }} />
          </div>
          <div>
            <p className="font-semibold text-sm" style={{ color: 'var(--ck-navy)' }}>Chat with us</p>
            <p className="text-xs text-gray-500 mt-0.5">Opens your email app with your info pre-filled</p>
          </div>
        </a>

        {/* Email */}
        <a
          href={mailtoHref}
          className="flex items-center gap-4 rounded-xl border px-4 py-4 hover:bg-gray-50 transition-colors"
          style={{ borderColor: 'var(--ck-border)' }}
        >
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: '#F0FDF4' }}>
            <MailIcon className="w-5 h-5" style={{ color: 'var(--ck-green-primary)' }} />
          </div>
          <div>
            <p className="font-semibold text-sm" style={{ color: 'var(--ck-navy)' }}>Send an email</p>
            <p className="text-xs text-gray-500 mt-0.5">
              support@creditkarma.com
              {txnId && <span className="ml-1 font-medium">&middot; Txn {txnId} attached</span>}
            </p>
          </div>
        </a>

        {/* Phone callback */}
        <div className="rounded-xl border px-4 py-4" style={{ borderColor: 'var(--ck-border)' }}>
          <div className="flex items-center gap-4 mb-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: '#FFF7ED' }}>
              <PhoneIcon className="w-5 h-5 text-orange-500" />
            </div>
            <div>
              <p className="font-semibold text-sm" style={{ color: 'var(--ck-navy)' }}>Request a callback</p>
              <p className="text-xs text-gray-500 mt-0.5">We&apos;ll call you within 1 business day</p>
            </div>
          </div>
          {callbackSubmitted ? (
            <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--ck-green-primary)' }}>
              <CheckCircleIcon className="w-4 h-4" />
              <span>Request received! We&apos;ll call {callbackPhone} soon.</span>
            </div>
          ) : (
            <form onSubmit={handleCallbackSubmit} className="space-y-2">
              <input
                type="tel"
                required
                placeholder="Your phone number"
                value={callbackPhone}
                onChange={(e) => setCallbackPhone(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2"
                style={{ borderColor: 'var(--ck-border)' }}
              />
              <button
                type="submit"
                className="w-full rounded-lg py-2 text-sm font-semibold text-white"
                style={{ background: 'var(--ck-blue)' }}
              >
                Request callback
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default function SupportPage() {
  return (
    <Suspense fallback={<div className="flex-1 flex items-center justify-center text-sm text-gray-400">Loading…</div>}>
      <SupportContent />
    </Suspense>
  )
}
