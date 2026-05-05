import { prisma } from '@/lib/prisma'
import { getPrice } from '@/lib/crypto-prices'

export async function getInvestBalance(userId: string) {
  return prisma.balance.findUnique({
    where: { userId },
    select: { ckInvestFiatBalance: true, ckInvestCryptoValue: true },
  })
}

export async function getCryptoHoldings(userId: string) {
  return prisma.cryptoHolding.findMany({ where: { userId } })
}

export async function buyCrypto(userId: string, asset: string, dollarAmount: number) {
  const price = getPrice(asset)
  const quantity = dollarAmount / price

  return prisma.$transaction(async (tx) => {
    const balance = await tx.balance.findUnique({ where: { userId } })
    if (!balance || Number(balance.ckInvestFiatBalance) < dollarAmount) {
      throw new Error('Insufficient invest fiat balance')
    }

    await tx.balance.update({
      where: { userId },
      data: { ckInvestFiatBalance: { decrement: dollarAmount } },
    })

    const existing = await tx.cryptoHolding.findFirst({ where: { userId, asset: asset.toUpperCase() } })
    if (existing) {
      const newQty = Number(existing.quantity) + quantity
      const newCost = (Number(existing.avgCostBasis) * Number(existing.quantity) + dollarAmount) / newQty
      return tx.cryptoHolding.update({
        where: { id: existing.id },
        data: {
          quantity: newQty,
          avgCostBasis: newCost,
          currentValue: newQty * price,
        },
      })
    }

    return tx.cryptoHolding.create({
      data: {
        userId,
        asset: asset.toUpperCase(),
        quantity,
        avgCostBasis: price,
        currentValue: dollarAmount,
      },
    })
  })
}

export async function sellCrypto(userId: string, asset: string, dollarAmount: number) {
  const price = getPrice(asset)
  const quantityToSell = dollarAmount / price

  return prisma.$transaction(async (tx) => {
    const holding = await tx.cryptoHolding.findFirst({ where: { userId, asset: asset.toUpperCase() } })
    if (!holding || Number(holding.quantity) < quantityToSell) {
      throw new Error('Insufficient crypto holdings')
    }

    const newQty = Number(holding.quantity) - quantityToSell
    if (newQty < 0.00000001) {
      await tx.cryptoHolding.delete({ where: { id: holding.id } })
    } else {
      await tx.cryptoHolding.update({
        where: { id: holding.id },
        data: { quantity: newQty, currentValue: newQty * price },
      })
    }

    // T+1 simulation: credit fiat balance after 1 second
    setTimeout(async () => {
      await prisma.balance.update({
        where: { userId },
        data: { ckInvestFiatBalance: { increment: dollarAmount } },
      })
    }, 1000)

    return { sold: dollarAmount, asset, quantity: quantityToSell }
  })
}

export async function withdrawInvestFiat(userId: string, amount: number, destination: 'CK_BALANCE' | 'LINKED_BANK') {
  return prisma.$transaction(async (tx) => {
    const balance = await tx.balance.findUnique({ where: { userId } })
    if (!balance || Number(balance.ckInvestFiatBalance) < amount) {
      throw new Error('Insufficient invest fiat balance')
    }

    await tx.balance.update({
      where: { userId },
      data: { ckInvestFiatBalance: { decrement: amount } },
    })

    if (destination === 'CK_BALANCE') {
      await tx.balance.update({
        where: { userId },
        data: { ckBalance: { increment: amount } },
      })
    }
    return { withdrawn: amount, destination }
  })
}
