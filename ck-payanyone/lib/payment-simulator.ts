import { prisma } from '@/lib/prisma'

export type SimFundingSource = 'CK_BALANCE' | 'CK_MONEY' | 'BANK' | 'DEBIT_CARD'

export class PaymentSimulator {
  /** CK Balance: instant — CREATED → COMPLETED */
  static async simulateCKBalance(txnId: string): Promise<void> {
    await prisma.transaction.update({
      where: { id: txnId },
      data: { status: 'COMPLETED', settledAt: new Date() },
    })
  }

  /** Debit card: 500ms → COMPLETED */
  static simulateDebitCard(txnId: string): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(async () => {
        await prisma.transaction.update({
          where: { id: txnId },
          data: { status: 'COMPLETED', settledAt: new Date() },
        })
        resolve()
      }, 500)
    })
  }

  /** ACH / CK Money: 1s → PROCESSING, then 1s → COMPLETED (or FAILED) */
  static simulateACH(txnId: string, forceFailure: boolean = false): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(async () => {
        await prisma.transaction.update({
          where: { id: txnId },
          data: { status: 'PROCESSING', processedAt: new Date() },
        })
        setTimeout(async () => {
          if (forceFailure) {
            await prisma.transaction.update({
              where: { id: txnId },
              data: {
                status: 'FAILED',
                achReturnCode: 'R01',
                failureReason: 'Insufficient funds at originating bank',
              },
            })
          } else {
            await prisma.transaction.update({
              where: { id: txnId },
              data: { status: 'COMPLETED', settledAt: new Date() },
            })
          }
          resolve()
        }, 1000)
      }, 1000)
    })
  }

  static dispatch(txnId: string, fundingSource: SimFundingSource): Promise<void> {
    switch (fundingSource) {
      case 'CK_BALANCE':
      case 'CK_MONEY':
        return PaymentSimulator.simulateCKBalance(txnId)
      case 'DEBIT_CARD':
        return PaymentSimulator.simulateDebitCard(txnId)
      case 'BANK':
        return PaymentSimulator.simulateACH(txnId, false)
    }
  }
}
