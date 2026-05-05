import { z } from 'zod'

export const createRequestSchema = z.object({
  requesteeHandle: z.string().min(1, 'Recipient handle is required'),
  amount: z
    .number()
    .positive('Amount must be positive')
    .max(2500, 'Maximum request amount is $2,500'),
  note: z.string().max(140, 'Note must be 140 characters or fewer').optional(),
})

export const createInviteSchema = z
  .object({
    phone: z
      .string()
      .regex(/^\+1\d{10}$/, 'Phone must be in E.164 format: +1XXXXXXXXXX')
      .optional(),
    email: z.string().email('Invalid email address').optional(),
    amount: z
      .number()
      .positive('Amount must be positive')
      .max(2500, 'Maximum send amount is $2,500'),
    note: z.string().max(140, 'Note must be 140 characters or fewer').optional(),
  })
  .refine(data => data.phone || data.email, {
    message: 'Either phone or email is required',
    path: ['phone'],
  })

export type CreateRequestInput = z.infer<typeof createRequestSchema>
export type CreateInviteInput = z.infer<typeof createInviteSchema>
