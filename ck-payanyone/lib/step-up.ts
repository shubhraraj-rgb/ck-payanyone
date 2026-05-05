interface StepUpEntry { code: string; expiresAt: number }
const store = new Map<string, StepUpEntry>()

export function generateStepUpCode(userId: string): string {
  const code = Math.floor(100000 + Math.random() * 900000).toString()
  store.set(userId, { code, expiresAt: Date.now() + 5 * 60 * 1000 })
  return code
}

export function verifyStepUpCode(userId: string, code: string): boolean {
  const entry = store.get(userId)
  if (!entry) return false
  if (Date.now() > entry.expiresAt) { store.delete(userId); return false }
  if (entry.code !== code) return false
  store.delete(userId)
  return true
}
