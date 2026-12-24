import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'
import { prisma } from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'

const router = Router()
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})

const registerSchema = z.object({
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
  countryCode: z.string().regex(/^[A-Z]{2}$/, 'Select a valid country.'),
  phoneNumber: z.string()
    .trim()
    .min(8)
    .max(25)
    .regex(/^\+[1-9][0-9\s().-]*$/, 'Include your country calling code, for example +1.')
    .transform((value) => value.replace(/[\s().-]/g, ''))
    .refine((value) => /^\+[1-9]\d{6,14}$/.test(value), 'Enter a valid international phone number.'),
  email: z.string().trim().email().max(254),
  password: z.string()
    .min(12)
    .max(128)
    .regex(/[A-Z]/, 'Include an uppercase letter.')
    .regex(/[a-z]/, 'Include a lowercase letter.')
    .regex(/\d/, 'Include a number.')
    .regex(/[^A-Za-z0-9]/, 'Include a symbol.'),
})

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
})

function publicUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    countryCode: user.countryCode,
    phoneNumber: user.phoneNumber,
    role: user.role,
  }
}

function issueToken(user) {
  return jwt.sign({ role: user.role }, process.env.JWT_SECRET, { subject: user.id, expiresIn: '12h' })
}

router.post('/register', authLimit, validateBody(registerSchema), async (request, response, next) => {
  try {
    const { firstName, lastName, countryCode, phoneNumber, email, password } = request.validatedBody
    const fullName = `${firstName} ${lastName}`
    const normalizedEmail = email.toLowerCase()
    const exists = await prisma.user.findUnique({ where: { email: normalizedEmail }, select: { id: true } })
    if (exists) return response.status(409).json({ error: 'An account with this email already exists.' })

    const passwordHash = await bcrypt.hash(password, 12)
    const user = await prisma.user.create({
      data: { fullName, email: normalizedEmail, countryCode, phoneNumber, passwordHash },
    })

    return response.status(201).json({ token: issueToken(user), user: publicUser(user) })
  } catch (error) {
    if (error.code === 'P2002') return response.status(409).json({ error: 'An account with this email already exists.' })
    return next(error)
  }
})

router.post('/login', authLimit, validateBody(loginSchema), async (request, response, next) => {
  try {
    const { email, password } = request.validatedBody
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } })
    const passwordMatches = user && await bcrypt.compare(password, user.passwordHash)
    if (!passwordMatches || user.status !== 'ACTIVE') {
      return response.status(401).json({ error: 'Email or password is incorrect, or this account is unavailable.' })
    }

    return response.json({ token: issueToken(user), user: publicUser(user) })
  } catch (error) {
    return next(error)
  }
})

router.get('/me', requireAuth, async (request, response, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: request.user.id },
      select: { id: true, fullName: true, email: true, countryCode: true, phoneNumber: true, role: true, status: true, createdAt: true },
    })
    if (!user || user.status !== 'ACTIVE') return response.status(401).json({ error: 'This account is unavailable.' })
    return response.json({ user })
  } catch (error) {
    return next(error)
  }
})

export default router
