import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { AppHeader } from '@/components/app-header'
import Link from 'next/link'
import { signOut } from '@/lib/auth'

export default async function ProfilePage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  const profile = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, displayName: true, handle: true, email: true, kycTier: true },
  })
  if (!profile) redirect('/login')

  const items = [
    { label: 'Edit Profile', href: '/profile/edit', icon: '✏️' },
    { label: 'Funding Sources', href: '/profile/funding-sources', icon: '💳' },
    { label: 'Receive Preferences', href: '/profile/receive-prefs', icon: '📥' },
    { label: 'Account Limits & KYC', href: '/profile/limits', icon: '🔒' },
    { label: 'Privacy & Blocked Users', href: '/profile/privacy', icon: '🚫' },
    { label: 'Security & Devices', href: '/profile/security', icon: '🛡️' },
    { label: 'Notifications', href: '/profile/notifications', icon: '🔔' },
    { label: 'Close Account', href: '/profile/close-account', icon: '⚠️' },
  ]

  return (
    <div>
      <AppHeader title="Profile" />
      <div style={{ padding: '20px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
          <div style={{ width: '60px', height: '60px', borderRadius: '50%', backgroundColor: '#E8F0FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', fontWeight: 700, color: 'var(--ck-blue)' }}>
            {(profile.displayName ?? 'U').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p style={{ fontWeight: 700, fontSize: '1.1rem', margin: '0 0 2px' }}>{profile.displayName ?? 'User'}</p>
            <p style={{ color: 'var(--ck-muted)', fontSize: '0.875rem', margin: 0 }}>{profile.handle ? `@${profile.handle}` : 'No handle set'}</p>
          </div>
        </div>

        {items.map(item => (
          <Link key={item.href} href={item.href} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '16px 0', borderBottom: '1px solid var(--ck-border)', textDecoration: 'none', color: 'inherit',
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '12px', fontWeight: 500, fontSize: '0.95rem' }}>
              <span>{item.icon}</span>{item.label}
            </span>
            <span style={{ color: 'var(--ck-muted)' }}>›</span>
          </Link>
        ))}

        <form action={async () => { 'use server'; await signOut({ redirectTo: '/' }) }}>
          <button type="submit" style={{ marginTop: '24px', width: '100%', padding: '14px', borderRadius: '8px', border: '1px solid #B00020', color: '#B00020', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>
            Sign Out
          </button>
        </form>
      </div>
    </div>
  )
}
