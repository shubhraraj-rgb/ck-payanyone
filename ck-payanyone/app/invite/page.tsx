import { Suspense } from 'react'
import { InviteLanding } from './invite-landing'

export default function InvitePage() {
  return (
    <Suspense fallback={
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' }}>
        <p style={{ color: '#6B6C72' }}>Loading…</p>
      </div>
    }>
      <InviteLanding />
    </Suspense>
  )
}
