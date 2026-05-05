'use client'
import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'

interface QRDisplayProps {
  handle: string
  userName?: string | null
}

export function QRDisplay({ handle, userName }: QRDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [shareSupported, setShareSupported] = useState(false)
  const [copied, setCopied] = useState(false)

  const payUrl = `https://creditkarma.com/pay/@${handle}`

  useEffect(() => {
    setShareSupported(!!navigator.share)
  }, [])

  useEffect(() => {
    if (!canvasRef.current) return
    QRCode.toCanvas(canvasRef.current, payUrl, {
      width: 260,
      margin: 2,
      color: {
        dark:  '#00254A',
        light: '#FFFFFF',
      },
    }).catch(console.error)
  }, [payUrl])

  async function handleShare() {
    try {
      await navigator.share({
        title: `Pay ${userName ?? '@' + handle} on Credit Karma`,
        url:   payUrl,
      })
    } catch {
      await handleCopy()
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(payUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard access denied */
    }
  }

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '32px 24px', gap: '24px',
    }}>
      <div style={{ textAlign: 'center' }}>
        <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--ck-navy)' }}>
          {userName ?? `@${handle}`}
        </h2>
        <p style={{ margin: '4px 0 0', fontSize: '0.875rem', color: '#778899' }}>
          Scan to pay me on Credit Karma
        </p>
      </div>

      <div style={{
        border: '2px solid var(--ck-border)', borderRadius: '16px',
        padding: '16px', background: '#fff',
        boxShadow: '0 4px 16px rgba(0,37,74,0.08)',
      }}>
        <canvas ref={canvasRef} style={{ display: 'block', borderRadius: '8px' }} />
      </div>

      <div style={{
        background: '#F0F4FA', borderRadius: '8px', padding: '10px 16px',
        fontSize: '0.875rem', color: 'var(--ck-navy)', fontWeight: 600,
        wordBreak: 'break-all', textAlign: 'center', maxWidth: '280px',
      }}>
        {payUrl}
      </div>

      <div style={{ display: 'flex', gap: '12px', width: '100%', maxWidth: '320px' }}>
        {shareSupported && (
          <button
            onClick={handleShare}
            style={{
              flex: 1, padding: '12px', borderRadius: '24px',
              backgroundColor: 'var(--ck-blue)', color: '#fff',
              border: 'none', fontWeight: 700, fontSize: '0.9375rem',
              cursor: 'pointer',
            }}
          >
            Share Link
          </button>
        )}
        <button
          onClick={handleCopy}
          style={{
            flex: 1, padding: '12px', borderRadius: '24px',
            backgroundColor: copied ? 'var(--ck-green-primary)' : '#fff',
            color: copied ? '#fff' : 'var(--ck-navy)',
            border: `1px solid ${copied ? 'var(--ck-green-primary)' : 'var(--ck-border)'}`,
            fontWeight: 700, fontSize: '0.9375rem', cursor: 'pointer',
            transition: 'all 0.2s',
          }}
        >
          {copied ? 'Copied!' : 'Copy Link'}
        </button>
      </div>
    </div>
  )
}
