'use client'
import { useEffect, useState } from 'react'
import { InlineBanner } from '@/components/inline-banner'

export function MaintenancePoller() {
  const [banner, setBanner] = useState<{ message: string; restoredAt: string | null } | null>(null)

  useEffect(() => {
    async function check() {
      try {
        const res = await fetch('/api/system/status')
        const data = await res.json()
        if (data.maintenance) {
          setBanner({ message: data.message, restoredAt: data.restoredAt })
        } else {
          setBanner(null)
        }
      } catch {
        // network error — keep existing banner
      }
    }
    check()
    const id = setInterval(check, 60_000)
    return () => clearInterval(id)
  }, [])

  if (!banner) return null

  const message = banner.restoredAt
    ? `${banner.message} Est. restoration: ${banner.restoredAt}`
    : banner.message

  return <InlineBanner type="warning" message={message} />
}
