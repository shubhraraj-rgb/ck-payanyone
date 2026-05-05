interface FiatBalanceCardProps {
  fiatBalance: number
  cryptoValue: number
  onWithdraw: () => void
}

export function FiatBalanceCard({ fiatBalance, cryptoValue, onWithdraw }: FiatBalanceCardProps) {
  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
  return (
    <div style={{ margin: '16px', borderRadius: '16px', overflow: 'hidden', border: '1px solid var(--ck-border)' }}>
      <div style={{ background: 'var(--ck-navy)', color: '#fff', padding: '20px' }}>
        <p style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.8, marginBottom: '4px' }}>Fiat Balance</p>
        <p style={{ fontSize: '2rem', fontWeight: 700, marginBottom: '12px', fontVariantNumeric: 'tabular-nums' }}>{fmt(fiatBalance)}</p>
        <button onClick={onWithdraw} style={{
          padding: '8px 20px', borderRadius: '99px', border: '1px solid rgba(255,255,255,0.5)',
          background: 'transparent', color: '#fff', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer',
        }}>Withdraw</button>
      </div>
      <div style={{ padding: '14px 20px', backgroundColor: '#E8F0FF' }}>
        <p style={{ fontSize: '12px', color: 'var(--ck-navy)', margin: 0 }}>
          Crypto holdings value: <strong>{fmt(cryptoValue)}</strong>
        </p>
      </div>
    </div>
  )
}
