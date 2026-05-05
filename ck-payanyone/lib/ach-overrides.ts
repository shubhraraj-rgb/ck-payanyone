// lib/ach-overrides.ts
const overrides = new Map<string, string>()

export function setAchOverride(userId: string, rCode: string): void {
  overrides.set(userId, rCode)
}

export function consumeAchOverride(userId: string): string | null {
  const code = overrides.get(userId) ?? null
  if (code) overrides.delete(userId)
  return code
}

export function getAchOverride(userId: string): string | null {
  return overrides.get(userId) ?? null
}

export const ACH_R_CODE_MESSAGES: Record<string, string> = {
  R01: 'Insufficient funds in your linked bank account.',
  R02: 'Your bank account has been closed.',
  R03: 'The account number does not exist at your bank.',
  R08: 'Payment stopped by your bank.',
  R10: 'Your bank has rejected this debit.',
  R29: 'Your bank does not allow this type of debit.',
}
