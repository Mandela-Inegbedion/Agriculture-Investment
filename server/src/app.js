import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import authRouter from './routes/auth.js'
import platformRouter from './routes/platform.js'
import investmentsRouter from './routes/investments.js'
import adminRouter from './routes/admin.js'
import newsletterRouter from './routes/newsletter.js'
import supportRouter from './routes/support.js'

export function createApp() {
  const app = express()
  const allowedClientOrigins = new Set([
    ...(process.env.CLIENT_URL || 'http://localhost:5174').split(',').map((origin) => origin.trim()).filter(Boolean),
    'http://localhost:5174',
    'http://127.0.0.1:5174',
    'https://multiplyyourmoney.net',
    'https://www.multiplyyourmoney.net',
  ])

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({
    origin: (origin, callback) => callback(null, !origin || allowedClientOrigins.has(origin)),
    credentials: true,
  }))
  app.use(express.json({ limit: '8mb' }))
  app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  }))

  app.use('/api/auth', authRouter)
  app.use('/api', platformRouter)
  app.use('/api/investments', investmentsRouter)
  app.use('/api/admin', adminRouter)
  app.use('/api', newsletterRouter)
  app.use('/api/support', supportRouter)

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok', service: 'AgroNuvia API' })
  })

  app.use((_request, response) => {
    response.status(404).json({ error: 'Route not found' })
  })

  app.use((error, _request, response, _next) => {
    console.error(error)
    response.status(error.status || 500).json({
      error: error.status ? error.message : 'Internal server error',
    })
  })

  return app
}
