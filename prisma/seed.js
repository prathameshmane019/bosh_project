import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { PrismaClient } from '../generated/prisma/index.js'

const dbUrl = process.env.DATABASE_URL || 'file:./data.db'
const adapter = new PrismaBetterSqlite3({ url: dbUrl })
const prisma = new PrismaClient({ adapter })

async function main() {
  const shifts = [
    { shiftNo: 1, label: 'Morning',   startHour: 6,  endHour: 14 },
    { shiftNo: 2, label: 'Afternoon', startHour: 14, endHour: 22 },
    { shiftNo: 3, label: 'Night',     startHour: 22, endHour: 6  },
  ]

  for (const shift of shifts) {
    await prisma.shiftDef.upsert({
      where: { shiftNo: shift.shiftNo },
      update: shift,
      create: shift,
    })
  }
  console.log('✔ Shifts seeded')

  await prisma.user.upsert({
    where: { id: 'ADMIN01' },
    update: {},
    create: {
      id: 'ADMIN01',
      name: 'System Admin',
      role: 'ADMIN',
      passwordHash: await bcrypt.hash('admin123', 10),
      isActive: true,
    },
  })
  console.log('✔ Admin seeded')

  await prisma.product.upsert({
    where: { id: '1234567890' },
    update: {},
    create: {
      id: '1234567890',
      name: 'Bosch Chassis Unit A',
      description: 'Front chassis assembly',
    },
  })
  console.log('✔ Product seeded')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(async () => { await prisma.$disconnect() })