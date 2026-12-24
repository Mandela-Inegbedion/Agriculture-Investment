import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { requireAdmin, requireAuth } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'

const router = Router()
const addOneCalendarMonth = (date) => {
  const result = new Date(date)
  const day = result.getDate()
  result.setDate(1)
  result.setMonth(result.getMonth() + 1)
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate()
  result.setDate(Math.min(day, lastDay))
  return result
}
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

router.get('/withdrawals', async (_request, response, next) => {
  try {
    const withdrawals = await prisma.withdrawal.findMany({
      where: { status: { in: ['PENDING', 'APPROVED'] } },
      orderBy: { createdAt: 'asc' },
      include: { user: { select: { fullName: true, email: true } } },
    })
    return response.json({ withdrawals })
  } catch (error) {
    return next(error)
  }
})

router.post('/withdrawals/:withdrawalId/paid', async (request, response, next) => {
  try {
    const withdrawal = await prisma.withdrawal.findUnique({ where: { id: request.params.withdrawalId } })
    if (!withdrawal) return response.status(404).json({ error: 'Withdrawal request was not found.' })
    if (withdrawal.status === 'PAID') return response.json({ status: 'PAID' })
    if (!['PENDING', 'APPROVED'].includes(withdrawal.status)) return response.status(409).json({ error: 'This withdrawal request is no longer payable.' })

    await prisma.$transaction(async (transaction) => {
      const changed = await transaction.withdrawal.updateMany({
        where: { id: withdrawal.id, status: { in: ['PENDING', 'APPROVED'] } },
        data: { status: 'PAID' },
      })
      if (!changed.count) return
      await transaction.transaction.create({
        data: {
          userId: withdrawal.userId,
          type: 'WITHDRAWAL',
          status: 'CONFIRMED',
          amountUsd: withdrawal.amountUsd,
          reference: `withdrawal:${withdrawal.id}`,
          metadata: { btcAddress: withdrawal.btcAddress, markedPaidBy: request.user.id },
        },
      })
      await transaction.financialLedger.create({
        data: {
          entryType: 'USER_WITHDRAWAL',
          amountUsd: withdrawal.amountUsd,
          debitAccount: 'USER_AVAILABLE_BALANCE',
          creditAccount: 'BITCOIN_PAYABLE',
          reference: `withdrawal:${withdrawal.id}`,
          metadata: { withdrawalId: withdrawal.id, markedPaidBy: request.user.id },
        },
      })
      await transaction.auditLog.create({
        data: { actorId: request.user.id, action: 'MARK_WITHDRAWAL_PAID', entityType: 'Withdrawal', entityId: withdrawal.id, ipAddress: request.ip },
      })
    })
    return response.json({ status: 'PAID' })
  } catch (error) {
    if (error.code === 'P2002') return response.status(409).json({ error: 'This withdrawal has already been recorded.' })
    return next(error)
  }
})

router.post('/withdrawals/:withdrawalId/reject', validateBody(z.object({ note: z.string().trim().max(500).optional() })), async (request, response, next) => {
  try {
    const withdrawal = await prisma.withdrawal.findUnique({ where: { id: request.params.withdrawalId } })
    if (!withdrawal) return response.status(404).json({ error: 'Withdrawal request was not found.' })
    if (withdrawal.status !== 'PENDING') return response.status(409).json({ error: 'Only pending withdrawal requests can be rejected.' })
    const changed = await prisma.withdrawal.updateMany({ where: { id: withdrawal.id, status: 'PENDING' }, data: { status: 'REJECTED', adminNote: request.validatedBody.note || null } })
    if (!changed.count) return response.status(409).json({ error: 'This withdrawal request has already been updated.' })
    await prisma.auditLog.create({
      data: { actorId: request.user.id, action: 'REJECT_WITHDRAWAL', entityType: 'Withdrawal', entityId: withdrawal.id, ipAddress: request.ip, metadata: { note: request.validatedBody.note || null } },
    })
    return response.json({ status: 'REJECTED' })
  } catch (error) {
    return next(error)
  }
})

router.get('/payment-reviews', async (_request, response, next) => {
  try {
    const payments = await prisma.bitcoinPayment.findMany({
      where: { proofImageData: { not: null }, status: 'DETECTED' },
      orderBy: { proofSubmittedAt: 'asc' },
      include: {
        investment: {
          include: {
            user: { select: { fullName: true, email: true } },
            plan: { select: { name: true } },
          },
        },
      },
    })
    return response.json({ payments })
  } catch (error) {
    return next(error)
  }
})

router.post('/payment-reviews/:paymentId/approve', async (request, response, next) => {
  try {
    const payment = await prisma.bitcoinPayment.findUnique({
      where: { id: request.params.paymentId },
      include: { investment: { include: { plan: true } } },
    })
    if (!payment || !payment.proofImageData) return response.status(404).json({ error: 'Submitted payment screenshot was not found.' })
    if (payment.status === 'CONFIRMED') return response.json({ status: 'CONFIRMED' })
    if (payment.status !== 'DETECTED') return response.status(409).json({ error: 'This payment is no longer waiting for review.' })

    await prisma.$transaction(async (transaction) => {
      const current = await transaction.bitcoinPayment.findUnique({ where: { id: payment.id } })
      if (current.status === 'CONFIRMED') return
      await transaction.bitcoinPayment.update({
        where: { id: payment.id },
        data: { status: 'CONFIRMED', confirmations: 1, verifiedAt: new Date() },
      })
      const startsAt = new Date()
      const maturesAt = addOneCalendarMonth(startsAt)
      await transaction.investment.update({
        where: { id: payment.investmentId },
        data: { status: 'ACTIVE', startsAt, maturesAt },
      })
      await transaction.transaction.create({
        data: {
          userId: payment.investment.userId,
          investmentId: payment.investmentId,
          type: 'INVESTMENT',
          status: 'CONFIRMED',
          amountUsd: payment.investment.amountUsd,
          reference: `admin-proof:${payment.id}`,
          metadata: { verificationMethod: 'ADMIN_SCREENSHOT_REVIEW', verifiedBy: request.user.id },
        },
      })
      await transaction.financialLedger.create({
        data: {
          entryType: 'INVESTMENT_PAYMENT',
          amountUsd: payment.investment.amountUsd,
          debitAccount: 'BITCOIN_RECEIVABLE',
          creditAccount: 'USER_INVESTMENT',
          reference: `admin-proof:${payment.id}`,
          metadata: { investmentId: payment.investmentId, verifiedBy: request.user.id },
        },
      })
      await transaction.auditLog.create({
        data: {
          actorId: request.user.id,
          action: 'APPROVE_BITCOIN_PAYMENT_PROOF',
          entityType: 'BitcoinPayment',
          entityId: payment.id,
          ipAddress: request.ip,
          metadata: { investmentId: payment.investmentId },
        },
      })
    })
    return response.json({ status: 'CONFIRMED', investmentStatus: 'ACTIVE' })
  } catch (error) {
    if (error.code === 'P2002') return response.status(409).json({ error: 'This payment has already been recorded.' })
    return next(error)
  }
})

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
      select: { id: true, fullName: true, email: true, countryCode: true, phoneNumber: true, role: true, status: true, createdAt: true },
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
