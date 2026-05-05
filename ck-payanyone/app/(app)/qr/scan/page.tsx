'use client'
import { useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { QRScanner } from '@/components/qr/qr-scanner'

export default function QRScanPage() {
  const router = useRouter()

  const handleScan = useCallback((url: string) => {
    try {
      const parsed = new URL(url)
      const match  = parsed.pathname.match(/^\/pay\/@([a-zA-Z0-9_]+)$/)
      if (match) {
        router.push(`/pay/@${match[1]}`)
        return
      }
    } catch {
      /* not a valid URL */
    }
    alert(`Unrecognized QR code: ${url}`)
  }, [router])

  return (
    <div style={{ maxWidth: '430px', margin: '0 auto', minHeight: '100vh', background: '#F5F8FB' }}>
      <AppHeader title="Scan QR Code" showBack />
      <QRScanner onScan={handleScan} />
    </div>
  )
}
