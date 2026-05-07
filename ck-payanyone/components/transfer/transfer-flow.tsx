'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

// ─── Types ─────────────────────────────────────────────────────────────────────
interface FundingSource {
  id: string
  type: 'BANK' | 'DEBIT_CARD'
  displayName: string
  last4: string
  isDefault: boolean
  isVerified: boolean
}

type Screen =
  | 'home'
  | 'add-bank'
  | 'add-card'
  | 'edit-source'
  | 'add-money'
  | 'withdraw'
  | 'success'

interface Props {
  balance: number
  sources: FundingSource[]
  onReload: () => void
}

// ─── Icons ─────────────────────────────────────────────────────────────────────
const BankIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/>
    <line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/>
    <line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/>
  </svg>
)
const CardIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>
  </svg>
)
const PlusIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
  </svg>
)
const TrashIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
  </svg>
)

const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

// ─── Home screen ───────────────────────────────────────────────────────────────
function HomeScreen({ balance, sources, onScreen, onEdit, onReload }: {
  balance: number
  sources: FundingSource[]
  onScreen: (s: Screen) => void
  onEdit: (src: FundingSource) => void
  onReload: () => void
}) {
  async function setDefault(id: string) {
    await fetch('/api/user/funding-sources/default', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sourceId: id }) })
    onReload()
  }

  return (
    <div style={{ padding: '16px' }}>
      {/* Balance card */}
      <div style={{ backgroundColor: '#1A7B3B', borderRadius: '14px', padding: '20px', marginBottom: '20px', color: '#fff' }}>
        <p style={{ margin: '0 0 4px', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.6px', opacity: 0.8 }}>CK Balance</p>
        <p style={{ margin: '0 0 16px', fontSize: '2rem', fontWeight: 800 }}>{fmt(balance)}</p>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={() => sources.length > 0 ? onScreen('add-money') : onScreen('add-bank')}
            style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1.5px solid rgba(255,255,255,0.5)', backgroundColor: 'rgba(255,255,255,0.15)', color: '#fff', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer' }}
          >
            ↓ Add Money
          </button>
          <button
            onClick={() => sources.length > 0 ? onScreen('withdraw') : onScreen('add-bank')}
            disabled={balance <= 0}
            style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1.5px solid rgba(255,255,255,0.5)', backgroundColor: balance > 0 ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.05)', color: balance > 0 ? '#fff' : 'rgba(255,255,255,0.4)', fontWeight: 700, fontSize: '0.875rem', cursor: balance > 0 ? 'pointer' : 'not-allowed' }}
          >
            ↑ Withdraw
          </button>
        </div>
      </div>

      {/* Linked accounts */}
      <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: '#6B6C72' }}>
          Linked Accounts {sources.length > 0 ? `(${sources.length})` : ''}
        </p>
      </div>

      {sources.length === 0 && (
        <div style={{ textAlign: 'center', padding: '24px 16px', backgroundColor: '#F8FAFC', borderRadius: '12px', marginBottom: '12px' }}>
          <p style={{ margin: '0 0 4px', fontWeight: 600, color: '#1A1A1A' }}>No accounts linked yet</p>
          <p style={{ margin: '0 0 16px', fontSize: '0.8rem', color: '#6B6C72' }}>Link a bank or debit card to add or withdraw money</p>
        </div>
      )}

      {sources.map(src => (
        <div key={src.id} style={{
          display: 'flex', alignItems: 'center', gap: '12px',
          padding: '12px 14px', borderRadius: '10px', backgroundColor: '#F8FAFC',
          border: '1px solid var(--ck-border)', marginBottom: '8px',
        }}>
          <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: src.type === 'BANK' ? '#E8F5EE' : '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: src.type === 'BANK' ? '#1A7B3B' : '#2563EB', flexShrink: 0 }}>
            {src.type === 'BANK' ? <BankIcon /> : <CardIcon />}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontWeight: 600, fontSize: '0.875rem', color: '#1A1A1A' }}>{src.displayName}</p>
            <p style={{ margin: 0, fontSize: '0.75rem', color: '#6B6C72' }}>
              {src.type === 'BANK' ? 'Bank' : 'Debit card'} ···{src.last4}
              {src.isDefault && <span style={{ marginLeft: '6px', color: '#1A7B3B', fontWeight: 700 }}>· Default</span>}
            </p>
          </div>
          <button onClick={() => onEdit(src)} style={{ background: 'none', border: 'none', fontSize: '0.8rem', color: '#6B6C72', cursor: 'pointer', padding: '4px 8px' }}>
            Edit
          </button>
        </div>
      ))}

      {/* Add account buttons */}
      <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
        <button onClick={() => onScreen('add-bank')} style={{
          flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
          padding: '11px', borderRadius: '10px', border: '1.5px dashed #CBD5E1',
          backgroundColor: '#fff', color: '#1A7B3B', fontWeight: 600, fontSize: '0.825rem', cursor: 'pointer',
        }}>
          <PlusIcon /> Bank account
        </button>
        <button onClick={() => onScreen('add-card')} style={{
          flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
          padding: '11px', borderRadius: '10px', border: '1.5px dashed #CBD5E1',
          backgroundColor: '#fff', color: '#2563EB', fontWeight: 600, fontSize: '0.825rem', cursor: 'pointer',
        }}>
          <PlusIcon /> Debit card
        </button>
      </div>
    </div>
  )
}

// ─── Add Bank form ──────────────────────────────────────────────────────────────
function AddBankScreen({ onBack, onSuccess }: { onBack: () => void; onSuccess: () => void }) {
  const [form, setForm] = useState({ displayName: '', routingNumber: '', accountNumber: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }))
  const valid = form.displayName && form.routingNumber.length === 9 && form.accountNumber.length >= 4

  async function submit() {
    setLoading(true); setError(null)
    const res = await fetch('/api/user/funding-sources', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'BANK', ...form }),
    })
    const data = await res.json()
    setLoading(false)
    if (!res.ok) { setError(typeof data.error === 'string' ? data.error : 'Failed to add account.'); return }
    onSuccess()
  }

  return (
    <div style={{ padding: '20px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>←</button>
        <div>
          <p style={{ margin: 0, fontWeight: 700, fontSize: '1.05rem' }}>Link Bank Account</p>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B6C72' }}>ACH — funds arrive in 1–3 business days</p>
        </div>
      </div>

      {error && <div style={{ padding: '10px 14px', backgroundColor: '#FEE2E2', borderRadius: '8px', color: '#B91C1C', fontSize: '0.875rem', marginBottom: '14px' }}>{error}</div>}

      {[
        { key: 'displayName', label: 'Account nickname', placeholder: 'e.g. Chase Checking', type: 'text' },
        { key: 'routingNumber', label: 'Routing number', placeholder: '9-digit routing number', type: 'text', maxLength: 9 },
        { key: 'accountNumber', label: 'Account number', placeholder: 'Account number', type: 'text', maxLength: 17 },
      ].map(f => (
        <div key={f.key} style={{ marginBottom: '14px' }}>
          <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#6B6C72', display: 'block', marginBottom: '5px' }}>{f.label}</label>
          <input
            type={f.type} value={(form as any)[f.key]} onChange={set(f.key)}
            placeholder={f.placeholder} maxLength={f.maxLength}
            style={{ width: '100%', padding: '11px 14px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }}
          />
        </div>
      ))}

      <p style={{ fontSize: '0.75rem', color: '#6B6C72', marginBottom: '14px', lineHeight: 1.4 }}>
        🔒 Your banking information is encrypted and never stored in plain text.
      </p>

      <button onClick={submit} disabled={!valid || loading} style={{
        width: '100%', padding: '15px', borderRadius: '10px', border: 'none',
        backgroundColor: valid && !loading ? '#1A7B3B' : '#ccc',
        color: '#fff', fontWeight: 700, fontSize: '1rem', cursor: valid ? 'pointer' : 'not-allowed',
      }}>
        {loading ? 'Linking…' : 'Link Bank Account'}
      </button>
    </div>
  )
}

// ─── Add Card form ──────────────────────────────────────────────────────────────
function AddCardScreen({ onBack, onSuccess }: { onBack: () => void; onSuccess: () => void }) {
  const [form, setForm] = useState({ displayName: '', cardNumber: '', expiry: '', cvv: '', zip: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }))

  function formatExpiry(val: string) {
    const digits = val.replace(/\D/g, '').slice(0, 4)
    return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits
  }

  const valid = form.displayName && form.cardNumber.replace(/\s/g, '').length === 16 && /^\d{2}\/\d{2}$/.test(form.expiry) && form.cvv.length >= 3 && form.zip.length === 5

  async function submit() {
    setLoading(true); setError(null)
    const res = await fetch('/api/user/funding-sources', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'DEBIT_CARD', ...form, cardNumber: form.cardNumber.replace(/\s/g, '') }),
    })
    const data = await res.json()
    setLoading(false)
    if (!res.ok) { setError(typeof data.error === 'string' ? data.error : 'Failed to add card.'); return }
    onSuccess()
  }

  return (
    <div style={{ padding: '20px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>←</button>
        <div>
          <p style={{ margin: 0, fontWeight: 700, fontSize: '1.05rem' }}>Link Debit Card</p>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B6C72' }}>Instant transfers — debit cards only</p>
        </div>
      </div>

      {error && <div style={{ padding: '10px 14px', backgroundColor: '#FEE2E2', borderRadius: '8px', color: '#B91C1C', fontSize: '0.875rem', marginBottom: '14px' }}>{error}</div>}

      {/* Visual card preview */}
      <div style={{
        background: 'linear-gradient(135deg, #1D4ED8 0%, #2563EB 100%)',
        borderRadius: '12px', padding: '18px 20px', marginBottom: '20px', color: '#fff',
      }}>
        <p style={{ margin: '0 0 12px', fontSize: '0.7rem', letterSpacing: '0.08em', opacity: 0.7 }}>DEBIT CARD</p>
        <p style={{ margin: '0 0 16px', fontSize: '1.1rem', letterSpacing: '0.15em', fontFamily: 'monospace' }}>
          {form.cardNumber.replace(/\D/g, '').replace(/(.{4})/g, '$1 ').trim() || '•••• •••• •••• ••••'}
        </p>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>{form.displayName || 'Card nickname'}</span>
          <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>{form.expiry || 'MM/YY'}</span>
        </div>
      </div>

      <div style={{ marginBottom: '14px' }}>
        <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#6B6C72', display: 'block', marginBottom: '5px' }}>Card nickname</label>
        <input value={form.displayName} onChange={set('displayName')} placeholder="e.g. My Chase Visa"
          style={{ width: '100%', padding: '11px 14px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }} />
      </div>
      <div style={{ marginBottom: '14px' }}>
        <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#6B6C72', display: 'block', marginBottom: '5px' }}>Card number</label>
        <input value={form.cardNumber} onChange={e => setForm(f => ({ ...f, cardNumber: e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim() }))}
          placeholder="1234 5678 9012 3456" maxLength={19}
          style={{ width: '100%', padding: '11px 14px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box', fontFamily: 'monospace', letterSpacing: '0.05em' }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '14px' }}>
        {[
          { key: 'expiry', label: 'Expiry', placeholder: 'MM/YY', maxLength: 5, format: (v: string) => formatExpiry(v) },
          { key: 'cvv', label: 'CVV', placeholder: '•••', maxLength: 4 },
          { key: 'zip', label: 'ZIP', placeholder: '12345', maxLength: 5 },
        ].map(f => (
          <div key={f.key}>
            <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#6B6C72', display: 'block', marginBottom: '5px' }}>{f.label}</label>
            <input
              value={(form as any)[f.key]} maxLength={f.maxLength} placeholder={f.placeholder}
              onChange={e => setForm(prev => ({ ...prev, [f.key]: f.format ? f.format(e.target.value) : e.target.value.replace(/\D/g, '') }))}
              style={{ width: '100%', padding: '11px 10px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '0.875rem', outline: 'none', boxSizing: 'border-box', textAlign: 'center' }}
            />
          </div>
        ))}
      </div>

      <p style={{ fontSize: '0.75rem', color: '#6B6C72', marginBottom: '14px', lineHeight: 1.4 }}>
        🔒 Card data is encrypted end-to-end. We only store the last 4 digits.
      </p>

      <button onClick={submit} disabled={!valid || loading} style={{
        width: '100%', padding: '15px', borderRadius: '10px', border: 'none',
        backgroundColor: valid && !loading ? '#2563EB' : '#ccc',
        color: '#fff', fontWeight: 700, fontSize: '1rem', cursor: valid ? 'pointer' : 'not-allowed',
      }}>
        {loading ? 'Linking…' : 'Link Debit Card'}
      </button>
    </div>
  )
}

// ─── Edit source screen ─────────────────────────────────────────────────────────
function EditSourceScreen({ source, onBack, onReload }: { source: FundingSource; onBack: () => void; onReload: () => void }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isBank = source.type === 'BANK'

  async function setDefault() {
    setLoading(true)
    await fetch('/api/user/funding-sources/default', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sourceId: source.id }) })
    setLoading(false)
    onReload(); onBack()
  }

  async function remove() {
    if (!confirm(`Remove ${source.displayName}? This cannot be undone.`)) return
    setLoading(true); setError(null)
    const res = await fetch('/api/user/funding-sources', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sourceId: source.id }) })
    const data = await res.json()
    setLoading(false)
    if (!res.ok) { setError(data.error ?? 'Cannot remove this account.'); return }
    onReload(); onBack()
  }

  return (
    <div style={{ padding: '20px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>←</button>
        <p style={{ margin: 0, fontWeight: 700, fontSize: '1.05rem' }}>Edit Account</p>
      </div>

      {error && <div style={{ padding: '10px 14px', backgroundColor: '#FEE2E2', borderRadius: '8px', color: '#B91C1C', fontSize: '0.875rem', marginBottom: '14px' }}>{error}</div>}

      <div style={{ backgroundColor: '#F8FAFC', borderRadius: '12px', padding: '16px 18px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '8px', backgroundColor: isBank ? '#E8F5EE' : '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: isBank ? '#1A7B3B' : '#2563EB' }}>
            {isBank ? <BankIcon /> : <CardIcon />}
          </div>
          <div>
            <p style={{ margin: 0, fontWeight: 700, fontSize: '1rem' }}>{source.displayName}</p>
            <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B6C72' }}>
              {isBank ? 'Bank account' : 'Debit card'} ···{source.last4}
            </p>
          </div>
        </div>
        {source.isDefault && (
          <div style={{ marginTop: '10px', padding: '6px 10px', backgroundColor: '#E8F5EE', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1A7B3B' }}>✓ Default account</span>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {!source.isDefault && (
          <button onClick={setDefault} disabled={loading} style={{
            width: '100%', padding: '13px', borderRadius: '10px',
            border: '1.5px solid #1A7B3B', backgroundColor: '#fff',
            color: '#1A7B3B', fontWeight: 700, fontSize: '0.95rem', cursor: 'pointer',
          }}>
            Set as default
          </button>
        )}
        <button onClick={remove} disabled={loading} style={{
          width: '100%', padding: '13px', borderRadius: '10px',
          border: '1.5px solid #EF4444', backgroundColor: '#FEF2F2',
          color: '#EF4444', fontWeight: 700, fontSize: '0.95rem', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
        }}>
          <TrashIcon /> Remove account
        </button>
      </div>
    </div>
  )
}

// ─── Add Money screen ───────────────────────────────────────────────────────────
function AddMoneyScreen({ sources, balance, onBack, onSuccess }: { sources: FundingSource[]; balance: number; onBack: () => void; onSuccess: (amount: number) => void }) {
  const [selectedId, setSelectedId] = useState(sources.find(s => s.isDefault)?.id ?? sources[0]?.id ?? '')
  const [dollars, setDollars] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const amount = parseFloat(dollars || '0')
  const valid = amount > 0 && amount <= 10000 && !!selectedId
  const selected = sources.find(s => s.id === selectedId)

  async function submit() {
    setLoading(true); setError(null)
    const res = await fetch('/api/user/transfer', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ direction: 'deposit', sourceId: selectedId, amountDollars: amount }),
    })
    const data = await res.json()
    setLoading(false)
    if (!res.ok) { setError(data.error ?? 'Transfer failed.'); return }
    onSuccess(amount)
  }

  return (
    <div style={{ padding: '20px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>←</button>
        <div>
          <p style={{ margin: 0, fontWeight: 700, fontSize: '1.05rem' }}>Add Money</p>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B6C72' }}>Transfer from your bank or card into CK Balance</p>
        </div>
      </div>

      {error && <div style={{ padding: '10px 14px', backgroundColor: '#FEE2E2', borderRadius: '8px', color: '#B91C1C', fontSize: '0.875rem', marginBottom: '14px' }}>{error}</div>}

      {/* Amount */}
      <div style={{ textAlign: 'center', padding: '20px', backgroundColor: '#F8FAFC', borderRadius: '12px', marginBottom: '20px' }}>
        <p style={{ margin: '0 0 6px', fontSize: '0.75rem', fontWeight: 600, color: '#6B6C72', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Amount to add</p>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
          <span style={{ fontSize: '2rem', fontWeight: 700, color: '#6B6C72' }}>$</span>
          <input type="number" value={dollars} onChange={e => setDollars(e.target.value)} placeholder="0.00" min="1" max="10000" step="0.01" autoFocus
            style={{ fontSize: '2.5rem', fontWeight: 700, border: 'none', outline: 'none', width: '150px', textAlign: 'center', background: 'transparent' }} />
        </div>
        <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: '#6B6C72' }}>CK Balance after: {fmt(balance + (amount || 0))}</p>
      </div>

      {/* Source selector */}
      <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#6B6C72', display: 'block', marginBottom: '8px' }}>From account</label>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '20px' }}>
        {sources.map(src => (
          <button key={src.id} onClick={() => setSelectedId(src.id)} style={{
            display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', borderRadius: '10px',
            border: 'none', cursor: 'pointer', textAlign: 'left',
            backgroundColor: selectedId === src.id ? '#E8F5EE' : '#F8FAFC',
            boxShadow: `0 0 0 ${selectedId === src.id ? 2 : 1}px ${selectedId === src.id ? '#1A7B3B' : '#E8EDF0'}`,
          }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '6px', backgroundColor: src.type === 'BANK' ? '#E8F5EE' : '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: src.type === 'BANK' ? '#1A7B3B' : '#2563EB', flexShrink: 0 }}>
              {src.type === 'BANK' ? <BankIcon /> : <CardIcon />}
            </div>
            <div>
              <p style={{ margin: 0, fontWeight: 600, fontSize: '0.875rem' }}>{src.displayName}</p>
              <p style={{ margin: 0, fontSize: '0.75rem', color: '#6B6C72' }}>
                ···{src.last4} · {src.type === 'BANK' ? 'ACH 1–3 days' : 'Instant'}
              </p>
            </div>
          </button>
        ))}
      </div>

      <button onClick={submit} disabled={!valid || loading} style={{
        width: '100%', padding: '15px', borderRadius: '10px', border: 'none',
        backgroundColor: valid && !loading ? '#1A7B3B' : '#ccc',
        color: '#fff', fontWeight: 700, fontSize: '1rem', cursor: valid ? 'pointer' : 'not-allowed',
      }}>
        {loading ? 'Transferring…' : `Add ${amount > 0 ? fmt(amount) : 'money'}`}
      </button>

      {selected?.type === 'BANK' && (
        <p style={{ textAlign: 'center', fontSize: '0.75rem', color: '#6B6C72', marginTop: '10px' }}>
          Funds arrive in 1–3 business days via ACH
        </p>
      )}
    </div>
  )
}

// ─── Withdraw screen ────────────────────────────────────────────────────────────
function WithdrawScreen({ sources, balance, onBack, onSuccess }: { sources: FundingSource[]; balance: number; onBack: () => void; onSuccess: (amount: number) => void }) {
  const [selectedId, setSelectedId] = useState(sources.find(s => s.isDefault)?.id ?? sources[0]?.id ?? '')
  const [dollars, setDollars] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const amount = parseFloat(dollars || '0')
  const valid = amount > 0 && amount <= balance && !!selectedId
  const selected = sources.find(s => s.id === selectedId)

  async function submit() {
    setLoading(true); setError(null)
    const res = await fetch('/api/user/transfer', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ direction: 'withdraw', sourceId: selectedId, amountDollars: amount }),
    })
    const data = await res.json()
    setLoading(false)
    if (!res.ok) { setError(data.error ?? 'Withdrawal failed.'); return }
    onSuccess(amount)
  }

  return (
    <div style={{ padding: '20px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>←</button>
        <div>
          <p style={{ margin: 0, fontWeight: 700, fontSize: '1.05rem' }}>Withdraw</p>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B6C72' }}>Move money from CK Balance to your bank or card</p>
        </div>
      </div>

      {error && <div style={{ padding: '10px 14px', backgroundColor: '#FEE2E2', borderRadius: '8px', color: '#B91C1C', fontSize: '0.875rem', marginBottom: '14px' }}>{error}</div>}

      {/* Balance pill */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '8px' }}>
        <span style={{ fontSize: '0.8rem', color: '#1A7B3B', fontWeight: 700 }}>Available: {fmt(balance)}</span>
      </div>

      {/* Amount */}
      <div style={{ textAlign: 'center', padding: '20px', backgroundColor: '#F8FAFC', borderRadius: '12px', marginBottom: '20px' }}>
        <p style={{ margin: '0 0 6px', fontSize: '0.75rem', fontWeight: 600, color: '#6B6C72', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Amount to withdraw</p>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
          <span style={{ fontSize: '2rem', fontWeight: 700, color: '#6B6C72' }}>$</span>
          <input type="number" value={dollars} onChange={e => setDollars(e.target.value)} placeholder="0.00" min="1" max={balance} step="0.01" autoFocus
            style={{ fontSize: '2.5rem', fontWeight: 700, border: 'none', outline: 'none', width: '150px', textAlign: 'center', background: 'transparent' }} />
        </div>
        {amount > balance && <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: '#EF4444' }}>Exceeds your balance</p>}
        {amount > 0 && amount <= balance && <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: '#6B6C72' }}>CK Balance after: {fmt(balance - amount)}</p>}
      </div>

      {/* Destination */}
      <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#6B6C72', display: 'block', marginBottom: '8px' }}>To account</label>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '20px' }}>
        {sources.map(src => (
          <button key={src.id} onClick={() => setSelectedId(src.id)} style={{
            display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', borderRadius: '10px',
            border: 'none', cursor: 'pointer', textAlign: 'left',
            backgroundColor: selectedId === src.id ? '#E8F5EE' : '#F8FAFC',
            boxShadow: `0 0 0 ${selectedId === src.id ? 2 : 1}px ${selectedId === src.id ? '#1A7B3B' : '#E8EDF0'}`,
          }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '6px', backgroundColor: src.type === 'BANK' ? '#E8F5EE' : '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: src.type === 'BANK' ? '#1A7B3B' : '#2563EB', flexShrink: 0 }}>
              {src.type === 'BANK' ? <BankIcon /> : <CardIcon />}
            </div>
            <div>
              <p style={{ margin: 0, fontWeight: 600, fontSize: '0.875rem' }}>{src.displayName}</p>
              <p style={{ margin: 0, fontSize: '0.75rem', color: '#6B6C72' }}>
                ···{src.last4} · {src.type === 'BANK' ? 'ACH 1–3 days' : 'Instant'}
              </p>
            </div>
          </button>
        ))}
      </div>

      <button onClick={submit} disabled={!valid || loading} style={{
        width: '100%', padding: '15px', borderRadius: '10px', border: 'none',
        backgroundColor: valid && !loading ? '#1A7B3B' : '#ccc',
        color: '#fff', fontWeight: 700, fontSize: '1rem', cursor: valid ? 'pointer' : 'not-allowed',
      }}>
        {loading ? 'Withdrawing…' : `Withdraw ${amount > 0 ? fmt(amount) : 'funds'}`}
      </button>

      {selected?.type === 'BANK' && (
        <p style={{ textAlign: 'center', fontSize: '0.75rem', color: '#6B6C72', marginTop: '10px' }}>
          Funds arrive in 1–3 business days via ACH
        </p>
      )}
    </div>
  )
}

// ─── Success screen ─────────────────────────────────────────────────────────────
function SuccessScreen({ direction, amount, onDone }: { direction: 'deposit' | 'withdraw'; amount: number; onDone: () => void }) {
  const router = useRouter()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '48px 24px', textAlign: 'center' }}>
      <div style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: '#E8F5EE', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.2rem', marginBottom: '20px' }}>✓</div>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '8px' }}>
        {direction === 'deposit' ? 'Money added!' : 'Withdrawal initiated!'}
      </h2>
      <p style={{ fontSize: '1rem', color: '#6B6C72' }}>
        {fmt(amount)} {direction === 'deposit' ? 'is on its way to your CK Balance' : 'will arrive in your bank account'}
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', marginTop: '32px' }}>
        <button onClick={() => router.push('/home')} style={{ width: '100%', padding: '14px', borderRadius: '10px', border: 'none', backgroundColor: '#1A7B3B', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
          Done
        </button>
        <button onClick={onDone} style={{ width: '100%', padding: '14px', borderRadius: '10px', border: '1px solid var(--ck-border)', backgroundColor: '#fff', fontWeight: 600, cursor: 'pointer' }}>
          Back to Transfer
        </button>
      </div>
    </div>
  )
}

// ─── Orchestrator ───────────────────────────────────────────────────────────────
export function TransferFlow({ balance, sources, onReload }: Props) {
  const [screen, setScreen] = useState<Screen>('home')
  const [editingSource, setEditingSource] = useState<FundingSource | null>(null)
  const [successDirection, setSuccessDirection] = useState<'deposit' | 'withdraw'>('deposit')
  const [successAmount, setSuccessAmount] = useState(0)

  function goHome() { setScreen('home'); onReload() }

  if (screen === 'success') {
    return <SuccessScreen direction={successDirection} amount={successAmount} onDone={goHome} />
  }
  if (screen === 'add-bank') {
    return <AddBankScreen onBack={() => setScreen('home')} onSuccess={() => { onReload(); setScreen('home') }} />
  }
  if (screen === 'add-card') {
    return <AddCardScreen onBack={() => setScreen('home')} onSuccess={() => { onReload(); setScreen('home') }} />
  }
  if (screen === 'edit-source' && editingSource) {
    return <EditSourceScreen source={editingSource} onBack={() => setScreen('home')} onReload={onReload} />
  }
  if (screen === 'add-money') {
    return <AddMoneyScreen sources={sources} balance={balance}
      onBack={() => setScreen('home')}
      onSuccess={amount => { setSuccessDirection('deposit'); setSuccessAmount(amount); setScreen('success') }} />
  }
  if (screen === 'withdraw') {
    return <WithdrawScreen sources={sources} balance={balance}
      onBack={() => setScreen('home')}
      onSuccess={amount => { setSuccessDirection('withdraw'); setSuccessAmount(amount); setScreen('success') }} />
  }

  return (
    <HomeScreen
      balance={balance} sources={sources}
      onScreen={setScreen}
      onEdit={src => { setEditingSource(src); setScreen('edit-source') }}
      onReload={onReload}
    />
  )
}
