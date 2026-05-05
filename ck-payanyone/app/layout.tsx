import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'CK Pay Anyone',
  description: 'Credit Karma P2P Payments',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
