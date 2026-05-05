import { prisma } from '@/lib/prisma'
import { randomUUID } from 'crypto'

interface CreateRequestArgs {
  requesterId: string
  requesteeHandle: string
  amount: number
  note?: string
}

export async function createRequest({
  requesterId,
  requesteeHandle,
  amount,
  note,
}: CreateRequestArgs) {
  const requestee = await prisma.user.findUnique({ where: { handle: requesteeHandle } })
  if (!requestee) throw new Error('User not found')
  if (requestee.id === requesterId) throw new Error('Cannot request money from yourself')

  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days

  return prisma.moneyRequest.create({
    data: {
      requesterId,
      requesteeId: requestee.id,
      amount: amount,
      note,
      status: 'PENDING',
      expiresAt,
    },
    include: {
      requester: { select: { id: true, displayName: true, handle: true } },
      requestee: { select: { id: true, displayName: true, handle: true } },
    },
  })
}

export async function getRequest(requestId: string) {
  return prisma.moneyRequest.findUnique({
    where: { id: requestId },
    include: {
      requester: { select: { id: true, displayName: true, handle: true } },
      requestee: { select: { id: true, displayName: true, handle: true } },
    },
  })
}

export async function listPendingRequests(userId: string) {
  return prisma.moneyRequest.findMany({
    where: {
      OR: [{ requesterId: userId }, { requesteeId: userId }],
      status: 'PENDING',
      expiresAt: { gt: new Date() },
    },
    include: {
      requester: { select: { id: true, displayName: true, handle: true } },
      requestee: { select: { id: true, displayName: true, handle: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
}

export async function fulfillRequest(requestId: string, requesteeId: string) {
  const request = await prisma.moneyRequest.findUnique({ where: { id: requestId } })
  if (!request) throw new Error('Request not found')
  if (request.requesteeId !== requesteeId) throw new Error('Forbidden')
  if (request.status !== 'PENDING') throw new Error(`Request is already ${request.status}`)
  if (request.expiresAt < new Date()) throw new Error('Request has expired')

  return prisma.$transaction(async tx => {
    const requesteeBalance = await tx.balance.findUnique({ where: { userId: requesteeId } })
    if (!requesteeBalance) throw new Error('Balance not found')
    if (Number(requesteeBalance.ckBalance) < Number(request.amount)) {
      throw new Error('Insufficient balance')
    }

    await tx.balance.update({
      where: { userId: requesteeId },
      data: { ckBalance: { decrement: request.amount } },
    })
    await tx.balance.update({
      where: { userId: request.requesterId },
      data: { ckBalance: { increment: request.amount } },
    })
    await tx.transaction.create({
      data: {
        idempotencyKey: randomUUID(),
        senderId: requesteeId,
        receiverId: request.requesterId,
        amount: request.amount,
        note: request.note,
        type: 'SEND',
        status: 'COMPLETED',
      },
    })
    return tx.moneyRequest.update({
      where: { id: requestId },
      data: { status: 'FULFILLED' },
    })
  })
}

export async function declineRequest(requestId: string, requesteeId: string) {
  const request = await prisma.moneyRequest.findUnique({ where: { id: requestId } })
  if (!request) throw new Error('Request not found')
  if (request.requesteeId !== requesteeId) throw new Error('Forbidden')
  if (request.status !== 'PENDING') throw new Error(`Request is already ${request.status}`)

  return prisma.moneyRequest.update({
    where: { id: requestId },
    data: { status: 'DECLINED' },
  })
}

export async function cancelRequest(requestId: string, requesterId: string) {
  const request = await prisma.moneyRequest.findUnique({ where: { id: requestId } })
  if (!request) throw new Error('Request not found')
  if (request.requesterId !== requesterId) throw new Error('Forbidden')
  if (request.status !== 'PENDING') throw new Error(`Request is already ${request.status}`)

  return prisma.moneyRequest.update({
    where: { id: requestId },
    data: { status: 'CANCELLED' },
  })
}

export async function expireRequests() {
  const result = await prisma.moneyRequest.updateMany({
    where: { status: 'PENDING', expiresAt: { lt: new Date() } },
    data: { status: 'EXPIRED' },
  })
  return result.count
}
