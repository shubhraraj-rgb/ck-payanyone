'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Destination = 'CK_BALANCE' | 'CK_MONEY' | 'CK_INVEST' | 'LINKED_BANK' | 'LINKED_CARD'

export function ReceivePrefsClient({ current, ckMoneyEnrolled, ckInvestEnrolled }: {
  current: string
  ckMoneyEnrolled: boolean
  ckInvestEnrolled: boolean
}) {
  const [selected, setSelected] = useState<Destination>(current as Destination)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const router = useRouter()

  const options = [
    { value: 'CK_BALANCE' as Destination, label: 'CK Balance', description: 'Default. Instantly available for sending.', disabled: false },
    { value: 'CK_MONEY' as Destination, label: 'CK Money', description: 'High-yield savings account.', disabled: !ckMoneyEnrolled },
    { value: 'LINKED_BANK' as Destination, label: 'Linked Bank', description: 'Transfer to your bank (1–3 days).', disabled: false },
    { value: 'LINKED_CARD' as Destination, label: 'Linked Debit Card', description: 'Instant push to your debit card.', disabled: false },
    { value: 'CK_INVEST' as Destination, label: 'CK Invest', description: 'Invest received funds automatically.', disabled: !ckInvestEnrolled },
  ]

  async function handleSave() {
    setSaving(true)
    const res = await fetch('/api/user/receive-pref', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: selected }),
    })
    setSaving(false)
    if (res.ok) { setSaved(true); router.refresh(); setTimeout(() => setSaved(false), 2000) }
  }

  return (
    <div style={{ padding: '20px 16px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {options.map(opt => {
          const isSelected = selected === opt.value
          return (
            <button key={opt.value} disabled={opt.disabled} onClick={() => !opt.disabled && setSelected(opt.value)} style={{
              display: 'flex', alignItems: 'center', gap: '14px', padding: '14px 16px',
              borderRadius: '12px', border: 'none', cursor: opt.disabled ? 'not-allowed' : 'pointer',
              backgroundColor: isSelected ? '#E8F0FF' : '#fff',
              boxShadow: `0 0 0 ${isSelected ? 2 : 1}px ${isSelected ? 'var(--ck-blue)' : 'var(--ck-border)'}`,
              textAlign: 'left', opacity: opt.disabled ? 0.5 : 1,
            }}>
              <div style={{
                width: '20px', height: '20px', borderRadius: '50%', flexShrink: 0,
                border: `2px solid ${isSelected ? 'var(--ck-blue)' : 'var(--ck-border)'}`,
                backgroundColor: isSelected ? 'var(--ck-blue)' : '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {isSelected && <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#fff' }} />}
              </div>
              <div>
                <p style={{ fontWeight: 600, fontSize: '0.9rem', margin: '0 0 2px' }}>{opt.label}</p>
                <p style={{ fontSize: '0.78rem', color: 'var(--ck-muted)', margin: 0 }}>{opt.description}</p>
              </div>
            </button>
          )
        })}
      </div>
      <button onClick={handleSave} disabled={saving || selected === current} style={{
        width: '100%', padding: '16px', marginTop: '24px', borderRadius: '10px', border: 'none',
        backgroundColor: saved ? 'var(--ck-green-primary)' : saving || selected === current ? '#ccc' : 'var(--ck-blue)',
        color: '#fff', fontWeight: 700, fontSize: '1rem', cursor: saving ? 'not-allowed' : 'pointer',
      }}>
        {saved ? '✓ Saved' : saving ? 'Saving…' : 'Save Preference'}
      </button>
    </div>
  )
}
