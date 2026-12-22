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
const txSchema = z.object({ transactionHash: z.string().regex(/^[a-fA-F0-9]{64}$/) })
const satoshis = 100000000

async function getBitcoinPriceUsd() {
  const baseUrl = process.env.MEMPOOL_API_URL || 'https://mempool.space'
  const response = await fetch(`${baseUrl}/api/v1/prices`, { signal: AbortSignal.timeout(8000) })
  if (!response.ok) throw new Error('Bitcoin price service is currently unavailable.')
  const prices = await response.json()
  if (!Number.isFinite(prices.USD) || prices.USD <= 0) throw new Error('Bitcoin price service returned an invalid quote.')
  return prices.USD
}

router.use(requireAuth)

router.get('/', async (request, response, next) => {
  try {
    const investments = await prisma.investment.findMany({
      where: { userId: request.user.id },
      include: {
        plan: { select: { name: true, durationMonths: true } },
        project: { select: { name: true } },
        payments: {
          select: { id: true, receivingAddress: true, requestedBtcAmount: true, transactionHash: true, status: true, confirmations: true, expiresAt: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    })
    return response.json({ investments })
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

    const btcUsd = await getBitcoinPriceUsd()
    const amountBtc = Number((amountUsd / btcUsd).toFixed(8))
    if (amountBtc <= 0) return response.status(400).json({ error: 'The investment amount is too small to quote in Bitcoin.' })
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000)

    const investment = await prisma.investment.create({
      data: {
        userId: request.user.id,
        planId: plan.id,
        amountUsd: amountUsd.toFixed(2),
        btcAmount: amountBtc.toFixed(8),
        status: 'AWAITING_PAYMENT',
        payments: {
          create: {
            receivingAddress: settings.bitcoinAddress,
            requestedBtcAmount: amountBtc.toFixed(8),
            expiresAt,
          },
        },
      },
      include: { payments: true, plan: { select: { name: true, durationMonths: true } } },
    })

    return response.status(201).json({
      investment,
      quote: { btcUsd, expiresAt },
      message: 'Send the quoted Bitcoin amount. The investment activates only after an on-chain confirmation is verified.',
    })
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'TypeError') {
      return response.status(502).json({ error: 'Could not retrieve a live Bitcoin quote. Please try again.' })
    }
    return next(error)
  }
})

router.post('/:id/verify-payment', validateBody(txSchema), async (request, response, next) => {
  try {
    const investment = await prisma.investment.findFirst({
      where: { id: request.params.id, userId: request.user.id },
      include: { plan: true, payments: { orderBy: { createdAt: 'desc' }, take: 1 } },
    })
    const payment = investment?.payments[0]
    if (!investment || !payment) return response.status(404).json({ error: 'Investment payment was not found.' })
    if (payment.status === 'CONFIRMED') return response.json({ status: 'CONFIRMED', investmentStatus: investment.status })

    const transactionHash = request.validatedBody.transactionHash.toLowerCase()
    const baseUrl = process.env.MEMPOOL_API_URL || 'https://mempool.space'
    const chainResponse = await fetch(`${baseUrl}/api/tx/${transactionHash}`, { signal: AbortSignal.timeout(10000) })
    if (chainResponse.status === 404) return response.status(404).json({ error: 'This transaction is not visible on the Bitcoin network yet. Try again shortly.' })
    if (!chainResponse.ok) return response.status(502).json({ error: 'Bitcoin verification service is unavailable. Please try again.' })
    const chainTransaction = await chainResponse.json()
    const receivedSats = chainTransaction.vout
      .filter((output) => output.scriptpubkey_address === payment.receivingAddress)
      .reduce((total, output) => total + output.value, 0)
    const requiredSats = Math.round(Number(payment.requestedBtcAmount) * satoshis)

    if (receivedSats < requiredSats) {
      return response.status(422).json({ error: 'The transaction does not pay the required amount to the company address.' })
    }
    if (!chainTransaction.status?.confirmed) {
      await prisma.bitcoinPayment.update({
        where: { id: payment.id },
        data: { transactionHash, status: 'CONFIRMING', confirmations: 0 },
      })
      return response.status(202).json({ status: 'CONFIRMING', message: 'Payment detected but not yet confirmed on-chain. Check again after confirmation.' })
    }

    await prisma.$transaction(async (transaction) => {
      const current = await transaction.bitcoinPayment.findUnique({ where: { id: payment.id } })
      if (current.status === 'CONFIRMED') return
      await transaction.bitcoinPayment.update({
        where: { id: payment.id },
        data: { transactionHash, status: 'CONFIRMED', confirmations: 1, verifiedAt: new Date() },
      })
      const startsAt = new Date()
      const maturesAt = new Date(startsAt)
      maturesAt.setMonth(maturesAt.getMonth() + investment.plan.durationMonths)
      await transaction.investment.update({
        where: { id: investment.id },
        data: { status: 'ACTIVE', startsAt, maturesAt },
      })
      await transaction.transaction.create({
        data: {
          userId: investment.userId,
          investmentId: investment.id,
          type: 'INVESTMENT',
          status: 'CONFIRMED',
          amountUsd: investment.amountUsd,
          amountBtc: payment.requestedBtcAmount,
          reference: `btc:${transactionHash}`,
          metadata: { confirmations: 1 },
        },
      })
      await transaction.financialLedger.create({
        data: {
          entryType: 'INVESTMENT_PAYMENT',
          amountUsd: investment.amountUsd,
          debitAccount: 'BITCOIN_RECEIVABLE',
          creditAccount: 'USER_INVESTMENT',
          reference: `btc:${transactionHash}`,
          metadata: { investmentId: investment.id, transactionHash },
        },
      })
    })

    return response.json({ status: 'CONFIRMED', investmentStatus: 'ACTIVE' })
  } catch (error) {
    if (error.code === 'P2002') return response.status(409).json({ error: 'This Bitcoin transaction has already been applied.' })
    if (error.name === 'TimeoutError' || error.name === 'TypeError') {
      return response.status(502).json({ error: 'Could not reach the Bitcoin verification service. Please try again.' })
    }
    return next(error)
  }
})

export default router
