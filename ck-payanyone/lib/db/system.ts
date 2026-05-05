import { prisma } from '@/lib/prisma'

export interface SystemStatus {
  maintenance: boolean
  message: string
  restoredAt: string | null
}

export async function getSystemStatus(): Promise<SystemStatus> {
  const [maint, msg, restored] = await Promise.all([
    prisma.systemSetting.findUnique({ where: { key: 'maintenance' } }),
    prisma.systemSetting.findUnique({ where: { key: 'maintenance_message' } }),
    prisma.systemSetting.findUnique({ where: { key: 'maintenance_restored_at' } }),
  ])
  return {
    maintenance: maint?.value === 'true',
    message: msg?.value ?? 'We are performing scheduled maintenance. Service will resume shortly.',
    restoredAt: restored?.value ?? null,
  }
}

export async function setMaintenanceMode(
  enabled: boolean,
  message?: string,
  restoredAt?: string | null,
): Promise<void> {
  await prisma.systemSetting.upsert({
    where: { key: 'maintenance' },
    create: { key: 'maintenance', value: String(enabled) },
    update: { value: String(enabled) },
  })
  if (message !== undefined) {
    await prisma.systemSetting.upsert({
      where: { key: 'maintenance_message' },
      create: { key: 'maintenance_message', value: message },
      update: { value: message },
    })
  }
  if (restoredAt !== undefined) {
    const val = restoredAt ?? ''
    await prisma.systemSetting.upsert({
      where: { key: 'maintenance_restored_at' },
      create: { key: 'maintenance_restored_at', value: val },
      update: { value: val },
    })
  }
}
