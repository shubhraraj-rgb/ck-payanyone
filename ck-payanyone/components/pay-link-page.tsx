'use client'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'

interface PayLinkPageProps {
  recipientHandle: string
  recipientName:   string | null
  recipientImage:  string | null
}

export function PayLinkPage({ recipientHandle, recipientName, recipientImage }: PayLinkPageProps) {
  const router            = useRouter()
  const { data: session } = useSession()

  function handlePay() {
    if (session?.user) {
      // UC-74: Logged-in CK user — go to send flow pre-filled
      router.push(`/send?to=${encodeURIComponent(recipientHandle)}`)
    } else {
      // UC-75: Non-CK user — go to signup, preserve intent
      const intent = encodeURIComponent(`pay:@${recipientHandle}`)
      router.push(`/signup?intent=${intent}`)
    }
  }

  const displayName = recipientName ?? `@${recipientHandle}`

  return (
    <div style={{
      maxWidth: '430px', margin: '0 auto', minHeight: '100vh',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      background: '#F5F8FB',
    }}>
      {/* Header bar */}
      <div style={{
        width: '100%', backgroundColor: 'var(--ck-navy)', padding: '20px',
        textAlign: 'center', color: '#fff',
      }}>
        <span style={{ fontSize: '0.875rem', letterSpacing: '0.04em', opacity: 0.8 }}>
          Credit Karma Pay
        </span>
      </div>

      {/* Recipient card */}
      <div style={{
        margin: '40px 24px 0',
        background: '#fff', borderRadius: '16px',
        border: '1px solid var(--ck-border)',
        padding: '32px 24px',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        gap: '16px', width: 'calc(100% - 48px)',
        boxShadow: '0 2px 12px rgba(0,37,74,0.06)',
      }}>
        {recipientImage ? (
          <img
            src={recipientImage}
            alt={displayName}
            width={80} height={80}
            style={{ borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--ck-blue)' }}
          />
        ) : (
          <div style={{
            width: '80px', height: '80px', borderRadius: '50%',
            backgroundColor: 'var(--ck-blue)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '2rem', color: '#fff', fontWeight: 700,
          }}>
            {(recipientName?.[0] ?? recipientHandle[0]).toUpperCase()}
          </div>
        )}

        <div style={{ textAlign: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--ck-navy)' }}>
            {displayName}
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.875rem', color: '#778899' }}>
            @{recipientHandle}
          </p>
        </div>

        <button
          onClick={handlePay}
          style={{
            width: '100%', padding: '14px', borderRadius: '24px',
            backgroundColor: 'var(--ck-blue)', color: '#fff',
            border: 'none', fontSize: '1rem', fontWeight: 700,
            cursor: 'pointer', marginTop: '8px',
          }}
        >
          {session?.user ? `Pay ${displayName}` : 'Sign up to Pay'}
        </button>

        {!session?.user && (
          <p style={{ margin: 0, fontSize: '0.8125rem', color: '#778899', textAlign: 'center' }}>
            Already have an account?{' '}
            <a
              href={`/login?callbackUrl=${encodeURIComponent(`/pay/@${recipientHandle}`)}`}
              style={{ color: 'var(--ck-blue)', fontWeight: 600, textDecoration: 'none' }}
            >
              Log in
            </a>
          </p>
        )}
      </div>

      <p style={{
        marginTop: '32px', fontSize: '0.8125rem', color: '#778899',
        textAlign: 'center', padding: '0 24px',
      }}>
        Payments powered by Credit Karma — secure and fee-free.
      </p>
    </div>
  )
}
