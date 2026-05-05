'use client'
import { useEffect, useRef, useState, useCallback } from 'react'
import jsQR from 'jsqr'

interface QRScannerProps {
  onScan: (url: string) => void
}

type ScannerState = 'requesting' | 'active' | 'error'

export function QRScanner({ onScan }: QRScannerProps) {
  const videoRef  = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef    = useRef<number>(0)

  const [state, setState]    = useState<ScannerState>('requesting')
  const [errorMsg, setError] = useState<string | null>(null)

  const scanFrame = useCallback(() => {
    const video  = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || video.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) {
      rafRef.current = requestAnimationFrame(scanFrame)
      return
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    canvas.width  = video.videoWidth
    canvas.height = video.videoHeight
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert',
    })

    if (code?.data) {
      cancelAnimationFrame(rafRef.current)
      streamRef.current?.getTracks().forEach(t => t.stop())
      onScan(code.data)
      return
    }

    rafRef.current = requestAnimationFrame(scanFrame)
  }, [onScan])

  useEffect(() => {
    let mounted = true

    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
        })
        if (!mounted) {
          stream.getTracks().forEach(t => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }
        setState('active')
        rafRef.current = requestAnimationFrame(scanFrame)
      } catch (err: any) {
        if (!mounted) return
        setState('error')
        setError(
          err.name === 'NotAllowedError'
            ? 'Camera permission denied. Please allow camera access and try again.'
            : 'Could not access camera. Make sure no other app is using it.'
        )
      }
    }

    startCamera()

    return () => {
      mounted = false
      cancelAnimationFrame(rafRef.current)
      streamRef.current?.getTracks().forEach(t => t.stop())
    }
  }, [scanFrame])

  return (
    <div style={{ position: 'relative', width: '100%', maxWidth: '430px', margin: '0 auto' }}>
      <video
        ref={videoRef}
        muted
        playsInline
        style={{
          width: '100%', display: state === 'active' ? 'block' : 'none',
          borderRadius: '0 0 16px 16px',
        }}
      />

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {state === 'requesting' && (
        <div style={{
          height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexDirection: 'column', gap: '16px', color: '#445566',
        }}>
          <div style={{ fontSize: '40px' }}>📷</div>
          <p style={{ margin: 0, fontSize: '0.9375rem', fontWeight: 500 }}>
            Starting camera…
          </p>
        </div>
      )}

      {state === 'error' && (
        <div style={{
          height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexDirection: 'column', gap: '12px', padding: '24px', textAlign: 'center',
        }}>
          <div style={{ fontSize: '40px' }}>⚠️</div>
          <p style={{ margin: 0, fontSize: '0.9375rem', color: '#B00020', fontWeight: 500 }}>
            {errorMsg}
          </p>
        </div>
      )}

      {state === 'active' && (
        <div style={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '200px', height: '200px',
          border: '3px solid var(--ck-blue)',
          borderRadius: '12px',
          boxShadow: '0 0 0 9999px rgba(0,37,74,0.45)',
          pointerEvents: 'none',
        }} />
      )}

      {state === 'active' && (
        <p style={{
          textAlign: 'center', margin: '16px 0 0',
          fontSize: '0.875rem', color: '#556677',
        }}>
          Point at a Credit Karma QR code
        </p>
      )}
    </div>
  )
}
