import twilio from 'twilio'

const accountSid = process.env.TWILIO_ACCOUNT_SID
const authToken = process.env.TWILIO_AUTH_TOKEN
const fromNumber = process.env.TWILIO_PHONE_NUMBER  // your Twilio number

function getClient() {
  if (!accountSid || !authToken) throw new Error('Twilio credentials not configured')
  return twilio(accountSid, authToken)
}

export interface SendInviteSmsOptions {
  toPhone: string        // E.164 format, e.g. +16502721863
  senderName: string
  amountDollars: number
  claimLink: string
  note?: string | null
}

export async function sendInviteSms({
  toPhone,
  senderName,
  amountDollars,
  claimLink,
  note,
}: SendInviteSmsOptions): Promise<void> {
  if (!accountSid || !authToken || !fromNumber) {
    console.warn('[SMS] Twilio not configured — skipping SMS to', toPhone)
    return
  }

  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

  const noteText = note ? ` for "${note}"` : ''
  const body = [
    `${senderName} sent you ${fmt(amountDollars)}${noteText} via Credit Karma.`,
    `Claim your money here (expires in 21 days):`,
    claimLink,
  ].join('\n')

  const client = getClient()
  await client.messages.create({ body, from: fromNumber, to: toPhone })
  console.log(`[SMS] Invite sent to ${toPhone}`)
}
