import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { requireAdmin, requireAuth } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'

const router = Router()
const bitcoinAddressSchema = z.object({
  bitcoinAddress: z.string().trim().regex(/^(bc1[a-z0-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/, 'Enter a valid Bitcoin mainnet receiving address.'),
})
const projectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  sector: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(2000),
  location: z.string().trim().min(2).max(120),
  imageUrl: z.string().url().optional(),
})

router.use(requireAuth, requireAdmin)

router.get('/overview', async (_request, response, next) => {
  try {
    const [users, activeInvestments, pendingInvestments, totals, projects] = await Promise.all([
      prisma.user.count(),
      prisma.investment.count({ where: { status: 'ACTIVE' } }),
      prisma.investment.count({ where: { status: 'AWAITING_PAYMENT' } }),
      prisma.investment.aggregate({
        where: { status: { in: ['ACTIVE', 'MATURED', 'COMPLETED'] } },
        _sum: { amountUsd: true },
      }),
      prisma.agriculturalProject.count({ where: { active: true } }),
    ])
    return response.json({
      overview: {
        users,
        activeInvestments,
        pendingInvestments,
        projects,
        investedUsd: totals._sum.amountUsd?.toString() || '0',
      },
    })
  } catch (error) {
    return next(error)
  }
})

router.get('/users', async (_request, response, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { id: true, fullName: true, email: true, role: true, status: true, createdAt: true },
    })
    return response.json({ users })
  } catch (error) {
    return next(error)
  }
})

router.get('/projects', async (_request, response, next) => {
  try {
    const projects = await prisma.agriculturalProject.findMany({
      orderBy: { createdAt: 'desc' },
    })
    return response.json({ projects })
  } catch (error) {
    return next(error)
  }
})

router.get('/support', async (_request, response, next) => {
  try {
    const tickets = await prisma.supportTicket.findMany({
      where: { status: 'OPEN' },
      orderBy: { updatedAt: 'desc' },
      take: 100,
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        messages: {
          orderBy: { createdAt: 'asc' },
          take: 100,
          select: { id: true, body: true, senderRole: true, createdAt: true },
        },
      },
    })
    return response.json({ tickets })
  } catch (error) {
    return next(error)
  }
})

router.post('/support/:ticketId/messages', validateBody(z.object({ message: z.string().trim().min(1).max(2000) })), async (request, response, next) => {
  try {
    const ticket = await prisma.supportTicket.findFirst({
      where: { id: request.params.ticketId, status: 'OPEN' },
      select: { id: true },
    })
    if (!ticket) return response.status(404).json({ error: 'Open support conversation not found.' })

    const message = await prisma.$transaction(async (transaction) => {
      await transaction.supportTicket.update({ where: { id: ticket.id }, data: { updatedAt: new Date() } })
      return transaction.supportMessage.create({
        data: {
          ticketId: ticket.id,
          senderId: request.user.id,
          senderRole: 'ADMIN',
          body: request.validatedBody.message,
        },
        select: { id: true, body: true, senderRole: true, createdAt: true },
      })
    })
    return response.status(201).json({ message })
  } catch (error) {
    return next(error)
  }
})

router.put('/bitcoin-address', validateBody(bitcoinAddressSchema), async (request, response, next) => {
  try {
    const { bitcoinAddress } = request.validatedBody
    const settings = await prisma.platformSettings.upsert({
      where: { id: 'platform' },
      create: { id: 'platform', bitcoinAddress },
      update: { bitcoinAddress },
    })
    await prisma.auditLog.create({
      data: {
        actorId: request.user.id,
        action: 'UPDATE_BITCOIN_RECEIVING_ADDRESS',
        entityType: 'PlatformSettings',
        entityId: 'platform',
        ipAddress: request.ip,
        metadata: { addressChanged: true },
      },
    })
    return response.json({ bitcoinAddress: settings.bitcoinAddress })
  } catch (error) {
    return next(error)
  }
})

router.post('/projects', validateBody(projectSchema), async (request, response, next) => {
  try {
    const project = await prisma.agriculturalProject.create({ data: request.validatedBody })
    await prisma.auditLog.create({
      data: {
        actorId: request.user.id,
        action: 'CREATE_AGRICULTURAL_PROJECT',
        entityType: 'AgriculturalProject',
        entityId: project.id,
        ipAddress: request.ip,
      },
    })
    return response.status(201).json({ project })
  } catch (error) {
    return next(error)
  }
})

export default router
