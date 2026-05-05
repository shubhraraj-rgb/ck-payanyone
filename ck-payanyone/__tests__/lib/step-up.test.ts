import { describe, it, expect, vi, beforeEach } from 'vitest'
import { generateStepUpCode, verifyStepUpCode } from '@/lib/step-up'

describe('step-up OTP', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  it('generates a 6-digit code', () => {
    const code = generateStepUpCode('user-1')
    expect(code).toMatch(/^\d{6}$/)
  })

  it('verifies correct code', () => {
    const code = generateStepUpCode('user-1')
    expect(verifyStepUpCode('user-1', code)).toBe(true)
  })

  it('rejects incorrect code', () => {
    generateStepUpCode('user-1')
    expect(verifyStepUpCode('user-1', '000000')).toBe(false)
  })

  it('rejects code after 5 minutes', () => {
    const code = generateStepUpCode('user-1')
    vi.advanceTimersByTime(5 * 60 * 1000 + 1)
    expect(verifyStepUpCode('user-1', code)).toBe(false)
  })
})
