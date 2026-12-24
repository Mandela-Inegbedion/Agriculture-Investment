import { createApp } from './app.js'
import { prisma } from './db.js'
import { initializePlatform } from './seed.js'

const port = Number(process.env.PORT || 4010)
const app = createApp()

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set to a random secret of at least 32 characters.')
}

let connected = false
for (let attempt = 1; attempt <= 10; attempt += 1) {
  try {
    await prisma.$connect()
    connected = true
    break
  } catch (error) {
    console.error(`Database connection attempt ${attempt}/10 failed (${error.code || error.name}).`)
    if (attempt < 10) await new Promise((resolve) => setTimeout(resolve, 3000))
  }
}
if (!connected) throw new Error('Database connection failed after 10 attempts. Check Supabase availability and DATABASE_URL.')
await initializePlatform()
app.listen(port, () => console.log(`AgroNuvia API listening on port ${port}`))

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}
