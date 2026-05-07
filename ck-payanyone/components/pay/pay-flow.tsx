'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

// ─── Types ────────────────────────────────────────────────────────────────────
type Recipient = { type: 'HANDLE' | 'EMAIL' | 'PHONE'; value: string; displayName?: string; handle?: string }

// Sources of funds I control
type MySource = 'CK_BALANCE' | 'CK_MONEY' | 'BANK' | 'DEBIT_CARD'
// Where I can receive money into
type MyDestination = 'CK_BALANCE' | 'CK_MONEY' | 'CK_INVEST' | 'LINKED_BANK' | 'LINKED_CARD'

// Step in the flow
type Step = 'source' | 'person' | 'my_destination' | 'amount' | 'review' | 'success'

interface Balance {
  ckBalance: number
  ckMoneyBalance: number
  ckMoneyEnrolled: boolean
  ckInvestFiatBalance?: number
  ckInvestEnrolled?: boolean
  hasLinkedBank: boolean
  hasLinkedCard?: boolean
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
const fmtCents = (c: number) => fmt(c / 100)

// ─── Step 1: Source picker ────────────────────────────────────────────────────
// Choosing a "my" source → you're SENDING
// Choosing "person" → you're REQUESTING (they are the source)
function SourcePicker({
  balance,
  onPickMySource,
  onPickRequest,
}: {
  balance: Balance
  onPickMySource: (src: MySource) => void
  onPickRequest: () => void
}) {
  const mySources: { value: MySource; label: string; emoji: string; sub: string; available: boolean }[] = [
    {
      value: 'CK_BALANCE',
      label: 'CK Balance',
      emoji: '💳',
      sub: fmt(balance.ckBalance),
      available: true, // always visible; we'll warn at review if insufficient
    },
    {
      value: 'CK_MONEY',
      label: 'CK Money',
      emoji: '🏦',
      sub: balance.ckMoneyEnrolled ? fmt(balance.ckMoneyBalance) : 'Not enrolled',
      available: balance.ckMoneyEnrolled,
    },
    {
      value: 'BANK',
      label: 'Linked Bank',
      emoji: '🏛️',
      sub: 'ACH · 1–3 days',
      available: balance.hasLinkedBank,
    },
    {
      value: 'DEBIT_CARD',
      label: 'Linked Debit Card',
      emoji: '💳',
      sub: 'Instant',
      available: balance.hasLinkedCard ?? false,
    },
  ].filter(s => s.available)

  return (
    <div style={{ padding: '24px 16px' }}>
      {/* My sources → sending */}
      <p style={{ margin: '0 0 10px', fontSize: '0.75rem', fontWeight: 700, color: '#6B6C72', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
        Pay from (you're sending)
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '24px' }}>
        {mySources.length > 0 ? mySources.map(src => (
          <button
            key={src.value}
            onClick={() => onPickMySource(src.value)}
            style={{
              display: 'flex', alignItems: 'center', gap: '14px',
              padding: '14px 16px', borderRadius: '12px',
              border: '1.5px solid #E8EDF0', backgroundColor: '#fff',
              cursor: 'pointer', textAlign: 'left',
            }}
          >
            <span style={{ fontSize: '22px', lineHeight: 1 }}>{src.emoji}</span>
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0, fontWeight: 700, fontSize: '0.95rem', color: '#1A1A1A' }}>{src.label}</p>
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B6C72' }}>{src.sub}</p>
            </div>
            <span style={{ color: '#CBD5E1', fontSize: '18px' }}>›</span>
          </button>
        )) : (
          <div style={{ padding: '14px', backgroundColor: '#FFF7ED', borderRadius: '10px', border: '1px solid #FDE68A', fontSize: '0.85rem', color: '#92400E' }}>
            No funding sources available. Add a bank or card via Transfer first.
          </div>
        )}
      </div>

      {/* Divider */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <div style={{ flex: 1, height: '1px', backgroundColor: '#E8EDF0' }} />
        <span style={{ fontSize: '0.75rem', color: '#9CA3AF', fontWeight: 600 }}>OR</span>
        <div style={{ flex: 1, height: '1px', backgroundColor: '#E8EDF0' }} />
      </div>

      {/* Request → person is the source */}
      <p style={{ margin: '0 0 10px', fontSize: '0.75rem', fontWeight: 700, color: '#6B6C72', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
        Request from someone (they pay you)
      </p>
      <button
        onClick={onPickRequest}
        style={{
          display: 'flex', alignItems: 'center', gap: '14px',
          width: '100%', padding: '14px 16px', borderRadius: '12px',
          border: '1.5px solid #BFDBFE', backgroundColor: '#EFF6FF',
          cursor: 'pointer', textAlign: 'left',
        }}
      >
        <span style={{ fontSize: '22px', lineHeight: 1 }}>👤</span>
        <div style={{ flex: 1 }}>
          <p style={{ margin: 0, fontWeight: 700, fontSize: '0.95rem', color: '#1D4ED8' }}>A person</p>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#3B82F6' }}>Send them a payment request</p>
        </div>
        <span style={{ color: '#93C5FD', fontSize: '18px' }}>›</span>
      </button>
    </div>
  )
}

// ─── Detect query format ──────────────────────────────────────────────────────
function detectQueryType(q: string): 'handle' | 'email' | 'phone' | 'name' | 'unknown' {
  const trimmed = q.trim()
  if (trimmed.startsWith('@')) return 'handle'
  if (trimmed.includes('@') && trimmed.includes('.')) return 'email'
  if (/^\+?[\d\s\-().]{7,}$/.test(trimmed)) return 'phone'
  if (/^[a-zA-Z\s'-]{2,}$/.test(trimmed)) return 'name'
  return 'unknown'
}

// ─── Person picker (send: who to pay; request: who to ask) ───────────────────
function PersonPicker({
  isSend,
  onSelect,
  onBack,
}: {
  isSend: boolean
  onSelect: (r: Recipient) => void
  onBack: () => void
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Recipient[]>([])
  const [searching, setSearching] = useState(false)
  const [inputError, setInputError] = useState<string | null>(null)

  async function handleSearch(q: string) {
    setQuery(q)
    setInputError(null)
    if (q.length < 2) { setResults([]); return }
    setSearching(true)
    const res = await fetch(`/api/user/search?q=${encodeURIComponent(q)}`)
    if (res.ok) { const d = await res.json(); setResults(d.users ?? []) }
    setSearching(false)
  }

  function handleManual() {
    const q = query.trim()
    if (!q) return
    const type = detectQueryType(q)
    if (type === 'name') {
      setInputError("We can't send to a name — please use their @handle, email address, or phone number.")
      return
    }
    if (type === 'unknown') {
      setInputError('Please enter a valid @handle, email address, or phone number.')
      return
    }
    if (type === 'handle') onSelect({ type: 'HANDLE', value: q.slice(1), displayName: q })
    else if (type === 'email') onSelect({ type: 'EMAIL', value: q, displayName: q })
    else if (type === 'phone') onSelect({ type: 'PHONE', value: q.replace(/\D/g, ''), displayName: q })
  }

  const queryType = query.length >= 2 ? detectQueryType(query) : null
  const isNameQuery = queryType === 'name'
  const canSendManually = queryType === 'email' || queryType === 'phone' || queryType === 'handle'
  const accentColor = isSend ? '#1A7B3B' : '#2563EB'

  return (
    <div style={{ padding: '20px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#1A1A1A' }}>←</button>
        <div>
          <p style={{ margin: 0, fontWeight: 700, fontSize: '1rem' }}>{isSend ? 'Who are you paying?' : 'Who should pay you?'}</p>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B6C72' }}>Use @handle, email address, or phone number</p>
        </div>
      </div>

      <input
        value={query}
        onChange={e => handleSearch(e.target.value)}
        placeholder="@handle, email, or phone number"
        autoFocus
        style={{
          width: '100%', padding: '13px 16px', borderRadius: '10px', fontSize: '1rem',
          outline: 'none', boxSizing: 'border-box',
          border: `1.5px solid ${inputError ? '#EF4444' : 'var(--ck-border)'}`,
        }}
      />

      {/* Format hint chips */}
      {!query && (
        <div style={{ display: 'flex', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
          {['@handle', 'email@example.com', '555-867-5309'].map(hint => (
            <span key={hint} style={{ fontSize: '0.72rem', padding: '3px 10px', borderRadius: '99px', backgroundColor: '#F1F5F9', color: '#64748B', fontFamily: 'monospace' }}>
              {hint}
            </span>
          ))}
        </div>
      )}

      {searching && <p style={{ marginTop: '10px', fontSize: '0.85rem', color: '#6B6C72' }}>Searching…</p>}

      {results.length > 0 && (
        <div style={{ marginTop: '8px', border: '1px solid var(--ck-border)', borderRadius: '10px', overflow: 'hidden' }}>
          {results.map((r, i) => (
            <button key={i} onClick={() => onSelect(r)} style={{
              width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', backgroundColor: '#fff',
              cursor: 'pointer', borderBottom: i < results.length - 1 ? '1px solid var(--ck-border)' : 'none',
              display: 'flex', alignItems: 'center', gap: '12px',
            }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: '#E8F5EE', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#1A7B3B', fontSize: '13px', flexShrink: 0 }}>
                {(r.displayName ?? r.value).slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p style={{ margin: 0, fontWeight: 600, fontSize: '0.9rem' }}>{r.displayName ?? r.value}</p>
                {r.handle && <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B6C72' }}>@{r.handle}</p>}
              </div>
            </button>
          ))}
        </div>
      )}

      {query.length >= 2 && results.length === 0 && !searching && (
        <div style={{ marginTop: '12px' }}>
          {isNameQuery && (
            <div style={{ padding: '14px', backgroundColor: '#FFF7ED', borderRadius: '10px', border: '1px solid #FDE68A', marginBottom: '12px' }}>
              <p style={{ margin: '0 0 4px', fontWeight: 700, fontSize: '0.875rem', color: '#92400E' }}>
                We can&apos;t search by name
              </p>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#92400E', lineHeight: 1.4 }}>
                Credit Karma doesn&apos;t share users by name to protect privacy. Ask <strong>&quot;{query}&quot;</strong> for their:
              </p>
              <ul style={{ margin: '8px 0 0', paddingLeft: '18px', fontSize: '0.82rem', color: '#92400E', lineHeight: 1.6 }}>
                <li><strong>@handle</strong> — e.g. <span style={{ fontFamily: 'monospace' }}>@johnsmith</span></li>
                <li><strong>Email</strong> — e.g. <span style={{ fontFamily: 'monospace' }}>john@gmail.com</span></li>
                <li><strong>Phone</strong> — e.g. <span style={{ fontFamily: 'monospace' }}>555-867-5309</span></li>
              </ul>
            </div>
          )}

          {canSendManually && (
            <>
              <p style={{ fontSize: '0.85rem', color: '#6B6C72', margin: '0 0 10px' }}>
                No Credit Karma account found for <strong>{query}</strong>.{' '}
                {isSend
                  ? "You can still send — they'll get an invite to claim the money."
                  : "You can still request — they'll get a link to pay you."}
              </p>
              <button onClick={handleManual} style={{
                width: '100%', padding: '14px', borderRadius: '10px', border: 'none',
                backgroundColor: accentColor, color: '#fff', fontWeight: 700, cursor: 'pointer',
              }}>
                {isSend ? `Send to ${query}` : `Request from ${query}`}
              </button>
            </>
          )}

          {inputError && (
            <div style={{ padding: '12px 14px', backgroundColor: '#FEE2E2', borderRadius: '10px', marginTop: '8px' }}>
              <p style={{ margin: 0, fontSize: '0.85rem', color: '#B91C1C' }}>{inputError}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── My destination picker (request flow: where does money land?) ─────────────
function MyDestinationPicker({
  balance,
  onSelect,
  onBack,
}: {
  balance: Balance
  onSelect: (dest: MyDestination) => void
  onBack: () => void
}) {
  const destinations: { value: MyDestination; label: string; emoji: string; sub: string; available: boolean }[] = [
    { value: 'CK_BALANCE', label: 'CK Balance', emoji: '💳', sub: `Current: ${fmt(balance.ckBalance)}`, available: true },
    { value: 'CK_MONEY', label: 'CK Money', emoji: '🏦', sub: balance.ckMoneyEnrolled ? `Current: ${fmt(balance.ckMoneyBalance)}` : 'Not enrolled', available: balance.ckMoneyEnrolled },
    { value: 'CK_INVEST', label: 'CK Invest', emoji: '📈', sub: balance.ckInvestEnrolled ? `Current: ${fmt(balance.ckInvestFiatBalance ?? 0)}` : 'Not enrolled', available: balance.ckInvestEnrolled ?? false },
    { value: 'LINKED_BANK', label: 'Linked Bank Account', emoji: '🏛️', sub: 'ACH · 1–3 days', available: balance.hasLinkedBank },
    { value: 'LINKED_CARD', label: 'Linked Debit Card', emoji: '💳', sub: 'Instant', available: balance.hasLinkedCard ?? false },
  ].filter(d => d.available)

  return (
    <div style={{ padding: '20px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#1A1A1A' }}>←</button>
        <div>
          <p style={{ margin: 0, fontWeight: 700, fontSize: '1rem' }}>Where should money go?</p>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B6C72' }}>Choose where you receive the funds</p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {destinations.map(d => (
          <button
            key={d.value}
            onClick={() => onSelect(d.value)}
            style={{
              display: 'flex', alignItems: 'center', gap: '14px',
              padding: '14px 16px', borderRadius: '12px',
              border: '1.5px solid #BFDBFE', backgroundColor: '#EFF6FF',
              cursor: 'pointer', textAlign: 'left',
            }}
          >
            <span style={{ fontSize: '22px', lineHeight: 1 }}>{d.emoji}</span>
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0, fontWeight: 700, fontSize: '0.95rem', color: '#1D4ED8' }}>{d.label}</p>
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#3B82F6' }}>{d.sub}</p>
            </div>
            <span style={{ color: '#93C5FD', fontSize: '18px' }}>›</span>
          </button>
        ))}

        {destinations.length === 0 && (
          <div style={{ padding: '14px', backgroundColor: '#FFF7ED', borderRadius: '10px', border: '1px solid #FDE68A', fontSize: '0.85rem', color: '#92400E' }}>
            No receive destinations available. Add a bank or card via Transfer first.
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Amount step ──────────────────────────────────────────────────────────────
function AmountStep({
  isSend,
  recipient,
  onConfirm,
  onBack,
}: {
  isSend: boolean
  recipient: Recipient
  onConfirm: (cents: number, note: string) => void
  onBack: () => void
}) {
  const [dollars, setDollars] = useState('')
  const [note, setNote] = useState('')

  const cents = Math.round(parseFloat(dollars || '0') * 100)
  const valid = cents > 0 && cents <= 499900
  const name = recipient.displayName ?? recipient.value
  const accentColor = isSend ? '#1A7B3B' : '#2563EB'

  return (
    <div style={{ padding: '20px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>←</button>
        <div>
          <p style={{ margin: 0, fontWeight: 700 }}>{isSend ? `Paying ${name}` : `Requesting from ${name}`}</p>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B6C72' }}>
            {recipient.type === 'HANDLE' ? `@${recipient.value}` : recipient.value}
          </p>
        </div>
      </div>

      <div style={{ textAlign: 'center', marginBottom: '24px', padding: '20px', backgroundColor: '#F8FAFC', borderRadius: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
          <span style={{ fontSize: '2rem', fontWeight: 700, color: '#6B6C72' }}>$</span>
          <input
            type="number" value={dollars} onChange={e => setDollars(e.target.value)}
            placeholder="0.00" min="0.01" max="4999" step="0.01" autoFocus
            style={{ fontSize: '2.5rem', fontWeight: 700, border: 'none', outline: 'none', width: '150px', textAlign: 'center', background: 'transparent' }}
          />
        </div>
        <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: '#6B6C72' }}>
          {isSend ? 'they receive' : 'you receive'}
        </p>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#6B6C72', display: 'block', marginBottom: '6px' }}>Note (optional)</label>
        <input
          value={note} onChange={e => setNote(e.target.value)} maxLength={280} placeholder="What's it for?"
          style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }}
        />
      </div>

      <button onClick={() => onConfirm(cents, note)} disabled={!valid} style={{
        width: '100%', padding: '15px', borderRadius: '10px', border: 'none',
        backgroundColor: !valid ? '#ccc' : accentColor,
        color: '#fff', fontWeight: 700, fontSize: '1rem', cursor: valid ? 'pointer' : 'not-allowed',
      }}>
        Review {isSend ? 'Payment' : 'Request'}
      </button>
    </div>
  )
}

// ─── Review step ──────────────────────────────────────────────────────────────
const SOURCE_LABELS: Record<string, string> = {
  CK_BALANCE: 'CK Balance',
  CK_MONEY: 'CK Money',
  BANK: 'Linked Bank (ACH)',
  DEBIT_CARD: 'Linked Debit Card',
}
const DEST_LABELS: Record<string, string> = {
  CK_BALANCE: 'CK Balance',
  CK_MONEY: 'CK Money',
  CK_INVEST: 'CK Invest',
  LINKED_BANK: 'Linked Bank',
  LINKED_CARD: 'Linked Debit Card',
}

function ReviewStep({
  isSend,
  recipient,
  cents,
  mySource,
  myDest,
  note,
  onConfirm,
  onBack,
}: {
  isSend: boolean
  recipient: Recipient
  cents: number
  mySource?: MySource
  myDest?: MyDestination
  note: string
  onConfirm: () => Promise<void>
  onBack: () => void
}) {
  const [loading, setLoading] = useState(false)
  const accentColor = isSend ? '#1A7B3B' : '#2563EB'

  async function go() {
    setLoading(true)
    await onConfirm()
    setLoading(false)
  }

  const isAch = mySource === 'BANK'
  const arrivalText = isSend
    ? (isAch ? '1–3 business days' : 'Instant')
    : 'Once they accept'

  return (
    <div style={{ padding: '20px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>←</button>
        <h2 style={{ margin: 0, fontWeight: 700, fontSize: '1.1rem' }}>{isSend ? 'Confirm Payment' : 'Confirm Request'}</h2>
      </div>

      <div style={{ backgroundColor: '#F8FAFC', borderRadius: '12px', padding: '20px', marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <Row label={isSend ? 'To' : 'From'} value={recipient.displayName ?? recipient.value} />
        <Row label="Amount" value={fmtCents(cents)} bold />
        {isSend && mySource && <Row label="Pay from" value={SOURCE_LABELS[mySource] ?? mySource} />}
        {!isSend && myDest && <Row label="Receive into" value={DEST_LABELS[myDest] ?? myDest} />}
        {note ? <Row label="Note" value={note} /> : null}
        <Row label={isSend ? 'Arrives' : 'Payment due'} value={arrivalText} green />
      </div>

      <button onClick={go} disabled={loading} style={{
        width: '100%', padding: '15px', borderRadius: '10px', border: 'none',
        backgroundColor: loading ? '#ccc' : accentColor,
        color: '#fff', fontWeight: 700, fontSize: '1rem', cursor: loading ? 'not-allowed' : 'pointer',
      }}>
        {loading
          ? (isSend ? 'Sending…' : 'Requesting…')
          : (isSend ? `Send ${fmtCents(cents)}` : `Request ${fmtCents(cents)}`)}
      </button>
    </div>
  )
}

function Row({ label, value, bold, green }: { label: string; value: string; bold?: boolean; green?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <span style={{ fontSize: '0.875rem', color: '#6B6C72' }}>{label}</span>
      <span style={{ fontSize: '0.875rem', fontWeight: bold ? 700 : 600, color: green ? '#1A7B3B' : '#1A1A1A' }}>{value}</span>
    </div>
  )
}

// ─── Success step ─────────────────────────────────────────────────────────────
function SuccessStep({
  isSend,
  recipient,
  cents,
  txnId,
  inviteToken,
}: {
  isSend: boolean
  recipient: Recipient
  cents: number
  txnId?: string
  inviteToken?: string
}) {
  const router = useRouter()
  const [copied, setCopied] = useState(false)
  const name = recipient.displayName ?? recipient.value
  const isInvite = !!inviteToken
  const claimLink = inviteToken ? `${window.location.origin}/invite?token=${inviteToken}` : null

  async function copy() {
    if (!claimLink) return
    await navigator.clipboard.writeText(claimLink).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '32px 24px', textAlign: 'center' }}>
      <div style={{
        width: '80px', height: '80px', borderRadius: '50%',
        backgroundColor: isSend ? '#E8F5EE' : '#EFF6FF',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '2.2rem', marginBottom: '16px',
      }}>
        {isInvite ? '📨' : isSend ? '✓' : '📨'}
      </div>

      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '8px' }}>
        {isInvite ? 'Invite sent!' : isSend ? 'Sent!' : 'Request sent!'}
      </h2>
      <p style={{ fontSize: '0.95rem', color: '#6B6C72', marginBottom: isInvite ? '20px' : '4px' }}>
        {isInvite
          ? `${fmtCents(cents)} is held for ${name} to claim`
          : isSend
            ? `${fmtCents(cents)} to ${name}`
            : `${fmtCents(cents)} requested from ${name}`}
      </p>

      {claimLink && (
        <div style={{ width: '100%', padding: '14px', backgroundColor: '#FFFBEB', border: '1.5px solid #FDE68A', borderRadius: '12px', marginBottom: '16px', textAlign: 'left' }}>
          <p style={{ margin: '0 0 4px', fontWeight: 700, fontSize: '0.8rem', color: '#92400E' }}>
            📨 Share this link with {name}
          </p>
          <p style={{ margin: '0 0 10px', fontSize: '0.75rem', color: '#92400E', lineHeight: 1.4 }}>
            They need to create a Credit Karma account to claim the money. Link expires in 21 days.
          </p>
          <div style={{ backgroundColor: '#fff', border: '1px solid #FDE68A', borderRadius: '6px', padding: '7px 10px', marginBottom: '8px' }}>
            <p style={{ margin: 0, fontSize: '0.68rem', color: '#6B6C72', fontFamily: 'monospace', wordBreak: 'break-all' }}>{claimLink}</p>
          </div>
          <button onClick={copy} style={{
            width: '100%', padding: '9px', borderRadius: '8px', border: 'none',
            backgroundColor: copied ? '#E8F5EE' : '#1A7B3B',
            color: copied ? '#1A7B3B' : '#fff', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer',
          }}>
            {copied ? '✓ Copied!' : 'Copy Claim Link'}
          </button>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', marginTop: '8px' }}>
        <button onClick={() => router.push('/home')} style={{
          width: '100%', padding: '14px', borderRadius: '10px', border: 'none',
          backgroundColor: isSend ? '#1A7B3B' : '#2563EB', color: '#fff', fontWeight: 700, cursor: 'pointer',
        }}>
          Done
        </button>
        {txnId && (
          <button onClick={() => router.push(`/activity/${txnId}`)} style={{
            width: '100%', padding: '14px', borderRadius: '10px', border: '1px solid var(--ck-border)',
            backgroundColor: '#fff', fontWeight: 600, cursor: 'pointer',
          }}>
            View Transaction
          </button>
        )}
      </div>
    </div>
  )
}

// ─── Main orchestrator ────────────────────────────────────────────────────────
export function PayFlow({ balance }: { balance: Balance }) {
  const [step, setStep] = useState<Step>('source')
  const [isSend, setIsSend] = useState(true)
  const [mySource, setMySource] = useState<MySource | undefined>()
  const [myDest, setMyDest] = useState<MyDestination | undefined>()
  const [recipient, setRecipient] = useState<Recipient | null>(null)
  const [cents, setCents] = useState(0)
  const [note, setNote] = useState('')
  const [txnId, setTxnId] = useState<string | undefined>()
  const [inviteToken, setInviteToken] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)

  // Source chosen → send mode; pick person next
  function handleMySource(src: MySource) {
    setMySource(src)
    setIsSend(true)
    setStep('person')
  }

  // Request button chosen → request mode; pick person next
  function handleRequest() {
    setIsSend(false)
    setStep('person')
  }

  // Person chosen → for send go to amount; for request go to destination picker
  function handlePersonSelect(r: Recipient) {
    setRecipient(r)
    if (isSend) {
      setStep('amount')
    } else {
      setStep('my_destination')
    }
  }

  async function handleConfirm() {
    if (!recipient) return
    setError(null)

    if (!isSend) {
      // Request flow — show success (request API wired separately)
      setStep('success')
      return
    }

    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey: crypto.randomUUID(),
        recipientType: recipient.type,
        recipientValue: recipient.value,
        amountCents: cents,
        fundingSource: mySource,
        note: note || undefined,
      }),
    })
    const data = await res.json()

    if (data.duplicate) { setError('Duplicate — you already sent this recently.'); return }
    if (!res.ok) { setError(data.error ?? 'Payment failed.'); return }

    setTxnId(data.transaction?.id)
    setInviteToken(data.transaction?.inviteToken ?? undefined)
    setStep('success')
  }

  if (step === 'success' && recipient) {
    return <SuccessStep isSend={isSend} recipient={recipient} cents={cents} txnId={txnId} inviteToken={inviteToken} />
  }

  if (step === 'review' && recipient) {
    return (
      <>
        {error && (
          <div style={{ margin: '0 16px 8px', padding: '10px', backgroundColor: '#FEE2E2', borderRadius: '8px', color: '#B91C1C', fontSize: '0.875rem' }}>
            {error}
          </div>
        )}
        <ReviewStep
          isSend={isSend}
          recipient={recipient}
          cents={cents}
          mySource={mySource}
          myDest={myDest}
          note={note}
          onConfirm={handleConfirm}
          onBack={() => setStep('amount')}
        />
      </>
    )
  }

  if (step === 'amount' && recipient) {
    return (
      <AmountStep
        isSend={isSend}
        recipient={recipient}
        onConfirm={(c, n) => { setCents(c); setNote(n); setStep('review') }}
        onBack={() => isSend ? setStep('person') : setStep('my_destination')}
      />
    )
  }

  if (step === 'my_destination') {
    return (
      <MyDestinationPicker
        balance={balance}
        onSelect={dest => { setMyDest(dest); setStep('amount') }}
        onBack={() => setStep('person')}
      />
    )
  }

  if (step === 'person') {
    return (
      <PersonPicker
        isSend={isSend}
        onSelect={handlePersonSelect}
        onBack={() => setStep('source')}
      />
    )
  }

  return (
    <SourcePicker
      balance={balance}
      onPickMySource={handleMySource}
      onPickRequest={handleRequest}
    />
  )
}
