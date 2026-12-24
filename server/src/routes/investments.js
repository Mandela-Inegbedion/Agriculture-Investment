import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'

const router = Router()
const createSchema = z.object({
  planId: z.string().min(1),
  amountUsd: z.coerce.number().finite().positive().max(100000000),
})
const proofSchema = z.object({ imageData: z.string().min(100).max(7_000_000).regex(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/) })
const addOneCalendarMonth = (date) => {
  const result = new Date(date)
  const day = result.getDate()
  result.setDate(1)
  result.setMonth(result.getMonth() + 1)
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate()
  result.setDate(Math.min(day, lastDay))
  return result
}

async function matureInvestments(userId) {
  const due = await prisma.investment.findMany({
    where: { userId, status: 'ACTIVE', maturesAt: { lte: new Date() } },
    select: { id: true, userId: true, amountUsd: true },
  })
  for (const investment of due) {
    await prisma.$transaction(async (transaction) => {
      const changed = await transaction.investment.updateMany({
        where: { id: investment.id, status: 'ACTIVE', maturesAt: { lte: new Date() } },
        data: { status: 'MATURED' },
      })
      if (!changed.count) return
      const total = (Number(investment.amountUsd) * 2).toFixed(2)
      await transaction.transaction.create({
        data: {
          userId: investment.userId,
          investmentId: investment.id,
          type: 'RETURN',
          status: 'CONFIRMED',
          amountUsd: total,
          reference: `maturity:${investment.id}`,
          metadata: { principalUsd: Number(investment.amountUsd), profitUsd: Number(investment.amountUsd), returnPercent: 100 },
        },
      })
      await transaction.financialLedger.create({
        data: {
          entryType: 'INVESTMENT_MATURITY',
          amountUsd: total,
          debitAccount: 'INVESTMENT_RESERVE',
          creditAccount: 'USER_AVAILABLE_BALANCE',
          reference: `maturity:${investment.id}`,
          metadata: { investmentId: investment.id },
        },
      })
    })
  }
}

async function getAvailableBalance(userId) {
  const [matured, reserved] = await Promise.all([
    prisma.investment.aggregate({ where: { userId, status: 'MATURED' }, _sum: { amountUsd: true } }),
    prisma.withdrawal.aggregate({ where: { userId, status: { in: ['PENDING', 'APPROVED', 'PAID'] } }, _sum: { amountUsd: true } }),
  ])
  const earned = Number(matured._sum.amountUsd || 0) * 2
  return Math.max(0, Number((earned - Number(reserved._sum.amountUsd || 0)).toFixed(2)))
}

router.use(requireAuth)

router.get('/', async (request, response, next) => {
  try {
    await matureInvestments(request.user.id)
    const investments = await prisma.investment.findMany({
      where: { userId: request.user.id },
      include: {
        plan: { select: { name: true, durationMonths: true } },
        project: { select: { name: true } },
        payments: {
          select: { id: true, receivingAddress: true, status: true, proofSubmittedAt: true, expiresAt: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    })
    return response.json({
      investments: investments.map((investment) => ({
        ...investment,
        hasPaymentProof: Boolean(investment.payments[0]?.proofSubmittedAt),
        profitUsd: investment.status === 'MATURED' || investment.status === 'COMPLETED' ? Number(investment.amountUsd) : 0,
        totalValueUsd: investment.status === 'MATURED' || investment.status === 'COMPLETED' ? Number(investment.amountUsd) * 2 : Number(investment.amountUsd),
      })),
      availableBalanceUsd: await getAvailableBalance(request.user.id),
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/', validateBody(createSchema), async (request, response, next) => {
  try {
    const amountUsd = request.validatedBody.amountUsd
    const [plan, settings] = await Promise.all([
      prisma.investmentPlan.findFirst({ where: { id: request.validatedBody.planId, active: true } }),
      prisma.platformSettings.findUnique({ where: { id: 'platform' }, select: { bitcoinAddress: true } }),
    ])
    if (!plan) return response.status(404).json({ error: 'This investment plan is not available.' })
    if (!settings?.bitcoinAddress) {
      return response.status(503).json({ error: 'Bitcoin payments are not configured yet. Please contact AgroNuvia support.' })
    }
    if (amountUsd < Number(plan.minimumAmountUsd) || (plan.maximumAmountUsd && amountUsd > Number(plan.maximumAmountUsd))) {
      return response.status(400).json({ error: 'The amount is outside this plan’s investment limits.' })
    }

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)

    const investment = await prisma.investment.create({
      data: {
        userId: request.user.id,
        planId: plan.id,
        amountUsd: amountUsd.toFixed(2),
        btcAmount: '0.00000000',
        status: 'AWAITING_PAYMENT',
        payments: {
          create: {
            receivingAddress: settings.bitcoinAddress,
            requestedBtcAmount: '0.00000000',
            expiresAt,
          },
        },
      },
      include: { payments: true, plan: { select: { name: true, durationMonths: true } } },
    })

    return response.status(201).json({
      investment,
      message: 'Send the investment amount to the displayed Bitcoin address, then submit one payment screenshot for admin review.',
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/withdrawals', validateBody(z.object({
  btcAddress: z.string().trim().regex(/^(bc1[a-z0-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/, 'Enter a valid Bitcoin mainnet address.'),
  amountUsd: z.coerce.number().finite().positive().max(100000000),
})), async (request, response, next) => {
  try {
    await matureInvestments(request.user.id)
    const amountUsd = Number(request.validatedBody.amountUsd.toFixed(2))
    const withdrawal = await prisma.$transaction(async (transaction) => {
      const matured = await transaction.investment.aggregate({ where: { userId: request.user.id, status: 'MATURED' }, _sum: { amountUsd: true } })
      const reserved = await transaction.withdrawal.aggregate({ where: { userId: request.user.id, status: { in: ['PENDING', 'APPROVED', 'PAID'] } }, _sum: { amountUsd: true } })
      const available = Number(matured._sum.amountUsd || 0) * 2 - Number(reserved._sum.amountUsd || 0)
      if (amountUsd > available + 0.001) {
        const error = new Error('The withdrawal amount exceeds your available matured balance.')
        error.status = 400
        throw error
      }
      return transaction.withdrawal.create({
        data: { userId: request.user.id, amountUsd: amountUsd.toFixed(2), btcAddress: request.validatedBody.btcAddress },
      })
    }, { isolationLevel: 'Serializable' })
    return response.status(201).json({ withdrawal, message: 'Withdrawal requested. Payout processing can take up to 24 hours.' })
  } catch (error) {
    return next(error)
  }
})

router.get('/withdrawals', async (request, response, next) => {
  try {
    const withdrawals = await prisma.withdrawal.findMany({ where: { userId: request.user.id }, orderBy: { createdAt: 'desc' } })
    return response.json({ withdrawals })
  } catch (error) {
    return next(error)
  }
})

router.post('/:id/payment-proof', validateBody(proofSchema), async (request, response, next) => {
  try {
    const investment = await prisma.investment.findFirst({
      where: { id: request.params.id, userId: request.user.id },
      include: { payments: { orderBy: { createdAt: 'desc' }, take: 1 } },
    })
    const payment = investment?.payments[0]
    if (!investment || !payment) return response.status(404).json({ error: 'Investment payment was not found.' })
    if (investment.status === 'ACTIVE' || payment.status === 'CONFIRMED') {
      return response.status(409).json({ error: 'This payment has already been approved.' })
    }

    await prisma.bitcoinPayment.update({
      where: { id: payment.id },
      data: { proofImageData: request.validatedBody.imageData, proofSubmittedAt: new Date(), status: 'DETECTED' },
    })
    return response.status(202).json({ status: 'DETECTED', message: 'Payment screenshot sent to the admin team for review.' })
  } catch (error) {
    return next(error)
  }
})

export default router
