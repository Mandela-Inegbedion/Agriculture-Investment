import { prisma } from './db.js'
import bcrypt from 'bcryptjs'

const defaultPlans = [
  { name: 'Starter', minimumAmountUsd: '100.00', maximumAmountUsd: '499.00', durationMonths: 6 },
  { name: 'Growth', minimumAmountUsd: '500.00', maximumAmountUsd: '1999.00', durationMonths: 9 },
  { name: 'Premium', minimumAmountUsd: '2000.00', maximumAmountUsd: '4999.00', durationMonths: 12 },
  { name: 'Enterprise', minimumAmountUsd: '5000.00', maximumAmountUsd: null, durationMonths: 24 },
]

export async function initializePlatform() {
  const [planCount] = await Promise.all([prisma.investmentPlan.count()])

  if (planCount === 0) {
    await prisma.investmentPlan.createMany({
      data: defaultPlans.map((plan) => ({
        ...plan,
        projectedReturnInfo: {
          description: 'Project-specific assumptions are not yet published.',
          guaranteed: false,
        },
      })),
    })
  }

  const receivingAddress = process.env.BITCOIN_RECEIVING_ADDRESS?.trim()
  await prisma.platformSettings.upsert({
    where: { id: 'platform' },
    create: {
      id: 'platform',
      bitcoinAddress: receivingAddress || null,
      btcPriceProvider: process.env.MEMPOOL_API_URL || 'https://mempool.space',
    },
    update: receivingAddress ? { bitcoinAddress: receivingAddress } : {},
  })

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const adminPassword = process.env.ADMIN_PASSWORD
  const adminName = process.env.ADMIN_NAME?.trim()
  const hasAdminConfig = Boolean(adminEmail || adminPassword || adminName)

  if (hasAdminConfig && (!adminEmail || !adminPassword || !adminName)) {
    throw new Error('Set ADMIN_EMAIL, ADMIN_PASSWORD, and ADMIN_NAME together to seed the administrator account.')
  }

  if (adminEmail) {
    const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } })
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(adminPassword, 12)
      const admin = await prisma.user.create({
        data: { fullName: adminName, email: adminEmail, passwordHash, role: 'ADMIN' },
      })
      await prisma.auditLog.create({
        data: {
          actorId: admin.id,
          action: 'SEED_INITIAL_ADMIN',
          entityType: 'User',
          entityId: admin.id,
        },
      })
    } else if (existingAdmin.role !== 'ADMIN') {
      const passwordHash = await bcrypt.hash(adminPassword, 12)
      await prisma.user.update({
        where: { id: existingAdmin.id },
        data: { fullName: adminName, passwordHash, role: 'ADMIN' },
      })
      await prisma.auditLog.create({
        data: {
          actorId: existingAdmin.id,
          action: 'PROMOTE_CONFIGURED_ADMIN',
          entityType: 'User',
          entityId: existingAdmin.id,
        },
      })
    }
  }
}
