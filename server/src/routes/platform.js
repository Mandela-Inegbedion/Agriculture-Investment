import { Router } from 'express'
import { prisma } from '../db.js'

const router = Router()

router.get('/plans', async (_request, response, next) => {
  try {
    const plans = await prisma.investmentPlan.findMany({
      where: { active: true },
      orderBy: { minimumAmountUsd: 'asc' },
      select: {
        id: true,
        name: true,
        minimumAmountUsd: true,
        maximumAmountUsd: true,
        durationMonths: true,
        projectedReturnInfo: true,
      },
    })
    return response.json({ plans: plans.map((plan) => ({ ...plan, durationMonths: 1 })) })
  } catch (error) {
    return next(error)
  }
})

router.get('/stats', async (_request, response, next) => {
  try {
    const [projects, activeInvestors, invested, locations] = await Promise.all([
      prisma.agriculturalProject.count({ where: { active: true } }),
      prisma.user.count({ where: { investments: { some: { status: 'ACTIVE' } } } }),
      prisma.investment.aggregate({
        where: { status: { in: ['ACTIVE', 'MATURED', 'COMPLETED'] } },
        _sum: { amountUsd: true },
      }),
      prisma.agriculturalProject.findMany({
        where: { active: true },
        select: { location: true },
        distinct: ['location'],
      }),
    ])

    return response.json({
      stats: {
        projects,
        activeInvestors,
        totalInvestedUsd: invested._sum.amountUsd?.toString() || '0',
        countries: locations.length,
      },
    })
  } catch (error) {
    return next(error)
  }
})

router.get('/projects', async (_request, response, next) => {
  try {
    const projects = await prisma.agriculturalProject.findMany({
      where: { active: true },
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, sector: true, description: true, location: true, imageUrl: true },
    })
    return response.json({ projects })
  } catch (error) {
    return next(error)
  }
})

router.get('/payment-settings', async (_request, response, next) => {
  try {
    const settings = await prisma.platformSettings.findUnique({
      where: { id: 'platform' },
      select: { bitcoinAddress: true },
    })
    return response.json({ bitcoinAddress: settings?.bitcoinAddress || null })
  } catch (error) {
    return next(error)
  }
})

export default router
