import { prisma } from '../db.js'

const email = process.argv[2]?.trim().toLowerCase()

if (!email) {
  console.error('Usage: npm run admin:promote -- user@example.com')
  process.exitCode = 1
} else {
  try {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } })
    if (!user) throw new Error('No account with that email exists. Register the account first.')

    await prisma.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } })
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'PROMOTE_ADMIN_FROM_CLI',
        entityType: 'User',
        entityId: user.id,
      },
    })
    console.log('Administrator role assigned.')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  } finally {
    await prisma.$disconnect()
  }
}
