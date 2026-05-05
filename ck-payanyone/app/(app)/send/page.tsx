'use client'
import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { AppHeader } from '@/components/app-header'
import { RecipientSearch } from '@/components/send/recipient-search'
import { AmountInput } from '@/components/send/amount-input'
import { SendReview } from '@/components/send/send-review'
import { SendSuccess } from '@/components/send/send-success'

type Step = 'search' | 'amount' | 'review' | 'success'
type Recipient = { type: 'HANDLE' | 'EMAIL' | 'PHONE'; value: string; displayName?: string }

export default function SendPage() {
  const { data: session } = useSession()
  const [step, setStep] = useState<Step>('search')
  const [recipient, setRecipient] = useState<Recipient | null>(null)
  const [amountCents, setAmountCents] = useState(0)
  const [fundingSource, setFundingSource] = useState('CK_BALANCE')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isDuplicate, setIsDuplicate] = useState(false)
  const [priorTxnId, setPriorTxnId] = useState<string | undefined>()
  const [successTxnId, setSuccessTxnId] = useState<string | undefined>()
  const [balance, setBalance] = useState({ ckBalance: 0, ckMoneyBalance: 0, ckMoneyEnrolled: false, hasLinkedBank: false, hasLinkedDebit: false })

  useEffect(() => {
    fetch('/api/user/balance').then(r => r.json()).then(d => {
      setBalance(prev => ({ ...prev, ckBalance: d.ckBalance, ckMoneyBalance: d.ckMoneyBalance }))
    })
    if (session?.user?.id) {
      fetch('/api/user/profile').then(r => r.json()).then(d => {
        setBalance(prev => ({ ...prev, ckMoneyEnrolled: d.ckMoneyEnrolled ?? false, hasLinkedBank: (d.fundingSourceCount ?? 0) > 0, hasLinkedDebit: false }))
      }).catch(() => {})
    }
  }, [session])

  async function handleSend() {
    if (!recipient) return
    setError(null)

    const idempotencyKey = crypto.randomUUID()
    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey,
        recipientType: recipient.type,
        recipientValue: recipient.value,
        amountCents,
        fundingSource,
        note: note || undefined,
      }),
    })

    const data = await res.json()

    if (data.duplicate && !isDuplicate) {
      setIsDuplicate(true)
      setPriorTxnId(data.priorTransactionId)
      return
    }

    if (!res.ok && !data.duplicate) {
      setError(data.error ?? 'Payment failed. Please try again.')
      return
    }

    setSuccessTxnId(data.transaction?.id)
    setStep('success')
  }

  if (step === 'success' && successTxnId && recipient) {
    return (
      <div>
        <AppHeader title="Payment Sent" />
        <SendSuccess recipient={recipient} amountCents={amountCents} transactionId={successTxnId} />
      </div>
    )
  }

  if (step === 'review' && recipient) {
    return (
      <div>
        <AppHeader title="Review Payment" />
        {error && <div style={{ margin: '0 16px 12px', padding: '12px', backgroundColor: 'var(--ck-red-lt)', borderRadius: '8px', color: 'var(--ck-red)', fontSize: '0.875rem' }}>{error}</div>}
        <SendReview
          recipient={recipient}
          amountCents={amountCents}
          fundingSource={fundingSource}
          note={note}
          onConfirm={handleSend}
          onBack={() => { setStep('amount'); setIsDuplicate(false) }}
          isDuplicate={isDuplicate}
          priorTxnId={priorTxnId}
        />
      </div>
    )
  }

  if (step === 'amount' && recipient) {
    return (
      <div>
        <AppHeader title="Send Money" />
        <AmountInput
          recipient={recipient}
          ckBalance={balance.ckBalance}
          ckMoneyBalance={balance.ckMoneyBalance}
          ckMoneyEnrolled={balance.ckMoneyEnrolled}
          hasLinkedBank={balance.hasLinkedBank}
          hasLinkedDebit={balance.hasLinkedDebit}
          onConfirm={(cents, fs, n) => { setAmountCents(cents); setFundingSource(fs); setNote(n); setStep('review') }}
          onBack={() => setStep('search')}
        />
      </div>
    )
  }

  return (
    <div>
      <AppHeader title="Send Money" />
      <RecipientSearch onSelect={r => { setRecipient(r); setStep('amount') }} />
    </div>
  )
}
