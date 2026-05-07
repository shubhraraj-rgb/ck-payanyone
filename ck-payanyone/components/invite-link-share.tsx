'use client'
import { useState } from 'react'

interface Props {
  claimLink: string
  recipientEmail?: string | null
}

export function InviteLinkShare({ claimLink, recipientEmail }: Props) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(claimLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // fallback — select the text
    }
  }

  return (
    <div style={{
      border: '1.5px solid #FDE68A',
      backgroundColor: '#FFFBEB',
      borderRadius: '12px',
      padding: '14px',
      marginTop: '4px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
        <span style={{ fontSize: '16px' }}>📨</span>
        <p style={{ margin: 0, fontWeight: 700, fontSize: '0.82rem', color: '#92400E' }}>
          Share this link so they can claim the money
        </p>
      </div>

      {recipientEmail && (
        <p style={{ margin: '0 0 8px', fontSize: '0.78rem', color: '#92400E', lineHeight: 1.4 }}>
          Sent to <strong>{recipientEmail}</strong> — they need to create a Credit Karma account to claim it.
        </p>
      )}

      {/* Link display */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '8px',
        backgroundColor: '#fff', borderRadius: '8px',
        border: '1px solid #FDE68A', padding: '8px 10px',
        marginBottom: '8px',
      }}>
        <p style={{ flex: 1, margin: 0, fontSize: '0.72rem', color: '#6B6C72', fontFamily: 'monospace', wordBreak: 'break-all', lineHeight: 1.3 }}>
          {claimLink}
        </p>
      </div>

      <button
        onClick={copy}
        style={{
          width: '100%', padding: '10px', borderRadius: '8px', border: 'none',
          backgroundColor: copied ? '#E8F5EE' : '#1A7B3B',
          color: copied ? '#1A7B3B' : '#fff',
          fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer',
          transition: 'all 0.15s',
        }}
      >
        {copied ? '✓ Copied!' : 'Copy Claim Link'}
      </button>

      <p style={{ margin: '8px 0 0', fontSize: '0.72rem', color: '#92400E', textAlign: 'center' }}>
        Link expires in 21 days · Money is held until claimed
      </p>
    </div>
  )
}
