import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { prisma } from '../db.js'
import { validateBody } from '../middleware/validate.js'

const router = Router()
const subscribeSchema = z.object({ email: z.string().trim().email().max(254) })

router.post('/newsletter', rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
}), validateBody(subscribeSchema), async (request, response, next) => {
  try {
    const email = request.validatedBody.email.toLowerCase()
    await prisma.newsletterSubscriber.upsert({
      where: { email },
      create: { email },
      update: { active: true },
    })
    return response.status(201).json({ message: 'Thanks for subscribing to AgroNuvia updates.' })
  } catch (error) {
    return next(error)
  }
})

export default router
