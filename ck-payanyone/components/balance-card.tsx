interface BalanceCardProps {
  ckBalance: number
  ckMoneyBalance: number
  ckInvestFiatBalance: number
  ckInvestCryptoValue: number
  ckMoneyEnrolled: boolean
  ckInvestEnrolled: boolean
}

export function BalanceCard({ ckBalance, ckMoneyBalance, ckInvestFiatBalance, ckInvestCryptoValue, ckMoneyEnrolled, ckInvestEnrolled }: BalanceCardProps) {
  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

  return (
    <div style={{
      backgroundColor: '#fff',
      border: '1px solid #E8EDF0',
      padding: '24px 20px 20px',
      margin: '16px',
      borderRadius: '16px',
      boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
    }}>
      <p style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', color: '#6B6C72', marginBottom: '6px' }}>
        CK Balance
      </p>
      <p style={{ fontSize: '2.5rem', fontWeight: 700, margin: '0 0 12px', fontVariantNumeric: 'tabular-nums', color: '#1A1A1A' }}>
        {fmt(ckBalance)}
      </p>

      {(ckMoneyEnrolled || ckInvestEnrolled) && (
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', borderTop: '1px solid #E8EDF0', paddingTop: '12px' }}>
          {ckMoneyEnrolled && (
            <div>
              <p style={{ fontSize: '10px', color: '#6B6C72', marginBottom: '2px' }}>CK Money</p>
              <p style={{ fontSize: '0.9rem', fontWeight: 600, color: '#1A1A1A' }}>{fmt(ckMoneyBalance)}</p>
            </div>
          )}
          {ckInvestEnrolled && (
            <div>
              <p style={{ fontSize: '10px', color: '#6B6C72', marginBottom: '2px' }}>Invest</p>
              <p style={{ fontSize: '0.9rem', fontWeight: 600, color: '#1A1A1A' }}>{fmt(ckInvestFiatBalance + ckInvestCryptoValue)}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
