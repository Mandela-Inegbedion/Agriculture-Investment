import { createApp } from './app.js'
import { prisma } from './db.js'
import { initializePlatform } from './seed.js'

const port = Number(process.env.PORT || 4010)
const app = createApp()

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set to a random secret of at least 32 characters.')
}

await prisma.$connect()
await initializePlatform()
app.listen(port, () => console.log(`AgroNuvia API listening on port ${port}`))

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}
