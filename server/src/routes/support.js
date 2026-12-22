import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'

const router = Router()
const messageSchema = z.object({ message: z.string().trim().min(1).max(2000) })

router.use(requireAuth)

router.get('/messages', async (request, response, next) => {
  try {
    const ticket = await prisma.supportTicket.findFirst({
      where: { userId: request.user.id, status: 'OPEN' },
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
          take: 100,
          select: { id: true, body: true, senderRole: true, createdAt: true },
        },
      },
    })
    return response.json({ ticket })
  } catch (error) {
    return next(error)
  }
})

router.post('/messages', validateBody(messageSchema), async (request, response, next) => {
  try {
    const body = request.validatedBody.message
    const openTicket = await prisma.supportTicket.findFirst({
      where: { userId: request.user.id, status: 'OPEN' },
      orderBy: { updatedAt: 'desc' },
      select: { id: true },
    })

    const ticket = openTicket
      ? await prisma.$transaction(async (transaction) => {
        await transaction.supportTicket.update({ where: { id: openTicket.id }, data: { updatedAt: new Date() } })
        await transaction.supportMessage.create({
          data: { ticketId: openTicket.id, senderId: request.user.id, senderRole: 'USER', body },
        })
        return transaction.supportTicket.findUnique({
          where: { id: openTicket.id },
          include: {
            messages: {
              orderBy: { createdAt: 'asc' },
              take: 100,
              select: { id: true, body: true, senderRole: true, createdAt: true },
            },
          },
        })
      })
      : await prisma.supportTicket.create({
        data: {
          userId: request.user.id,
          subject: 'AgroNuvia support conversation',
          message: body,
          messages: {
            create: { senderId: request.user.id, senderRole: 'USER', body },
          },
        },
        include: {
          messages: {
            orderBy: { createdAt: 'asc' },
            take: 100,
            select: { id: true, body: true, senderRole: true, createdAt: true },
          },
        },
      })

    return response.status(201).json({ ticket })
  } catch (error) {
    return next(error)
  }
})

export default router
