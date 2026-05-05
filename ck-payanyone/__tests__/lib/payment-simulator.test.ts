import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    transaction: {
      update: vi.fn(),
    },
  },
}))

import { PaymentSimulator } from '@/lib/payment-simulator'
import { prisma } from '@/lib/prisma'

describe('PaymentSimulator', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(prisma.transaction.update).mockResolvedValue({} as any)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
  })

  it('simulateCKBalance transitions to COMPLETED immediately', async () => {
    await PaymentSimulator.simulateCKBalance('txn-1')
    expect(prisma.transaction.update).toHaveBeenCalledWith({
      where: { id: 'txn-1' },
      data: { status: 'COMPLETED', settledAt: expect.any(Date) },
    })
  })

  it('simulateDebitCard transitions to COMPLETED after 500ms', async () => {
    const promise = PaymentSimulator.simulateDebitCard('txn-2')
    expect(prisma.transaction.update).not.toHaveBeenCalled()
    vi.advanceTimersByTime(500)
    await promise
    expect(prisma.transaction.update).toHaveBeenCalledWith({
      where: { id: 'txn-2' },
      data: { status: 'COMPLETED', settledAt: expect.any(Date) },
    })
  })

  it('simulateACH transitions PROCESSING then COMPLETED', async () => {
    const promise = PaymentSimulator.simulateACH('txn-3', false)
    vi.advanceTimersByTime(1000)
    await Promise.resolve()
    expect(prisma.transaction.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'PROCESSING' }) })
    )
    vi.advanceTimersByTime(1000)
    await promise
    expect(prisma.transaction.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'COMPLETED' }) })
    )
  })

  it('simulateACH transitions to FAILED when forceFailure=true', async () => {
    const promise = PaymentSimulator.simulateACH('txn-4', true)
    await vi.runAllTimersAsync()
    await promise
    expect(prisma.transaction.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'FAILED', achReturnCode: 'R01' }) })
    )
  })

  it('dispatch calls simulateCKBalance for CK_BALANCE', async () => {
    const spy = vi.spyOn(PaymentSimulator, 'simulateCKBalance').mockResolvedValue()
    await PaymentSimulator.dispatch('txn-5', 'CK_BALANCE')
    expect(spy).toHaveBeenCalledWith('txn-5')
  })

  it('dispatch calls simulateDebitCard for DEBIT_CARD', async () => {
    const spy = vi.spyOn(PaymentSimulator, 'simulateDebitCard').mockResolvedValue()
    await PaymentSimulator.dispatch('txn-6', 'DEBIT_CARD')
    expect(spy).toHaveBeenCalledWith('txn-6')
  })

  it('dispatch calls simulateACH for BANK', async () => {
    const spy = vi.spyOn(PaymentSimulator, 'simulateACH').mockResolvedValue()
    await PaymentSimulator.dispatch('txn-7', 'BANK')
    expect(spy).toHaveBeenCalledWith('txn-7', false)
  })
})
