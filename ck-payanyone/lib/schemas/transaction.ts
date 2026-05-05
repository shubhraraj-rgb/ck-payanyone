import { z } from 'zod'

// Note: CK_BALANCE and CK_MONEY are handled server-side from user balances
// The FundingSourceType DB enum only has BANK and DEBIT_CARD
// But the API accepts all 4 funding source types
export const apiFundingSourceSchema = z.enum(['CK_BALANCE', 'CK_MONEY', 'BANK', 'DEBIT_CARD'])

export const recipientTypeSchema = z.enum(['HANDLE', 'PHONE', 'EMAIL'])

export const sendPayloadSchema = z.object({
  idempotencyKey: z.string().uuid(),
  recipientType: recipientTypeSchema,
  recipientValue: z.string().min(1),
  amountCents: z.number().int().positive().max(499900),
  fundingSource: apiFundingSourceSchema,
  note: z.string().max(280).optional(),
})

export const cancelPayloadSchema = z.object({
  reason: z.string().max(140).optional(),
})

export type SendPayload = z.infer<typeof sendPayloadSchema>
export type CancelPayload = z.infer<typeof cancelPayloadSchema>
export type ApiFundingSource = z.infer<typeof apiFundingSourceSchema>
export type RecipientType = z.infer<typeof recipientTypeSchema>
