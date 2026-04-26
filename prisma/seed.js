import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client.js";
import bcrypt from "bcryptjs";

// Self-contained — does not import from src/main/database
// because that file requires Electron's `app` module
const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL });
const prisma  = new PrismaClient({ adapter });

async function main() {

  // ── Shifts ──────────────────────────────────────────────────────────────
  const shifts = [
    { shiftNo: 1, label: 'Morning',   startHour: 6,  endHour: 14 },
    { shiftNo: 2, label: 'Afternoon', startHour: 14, endHour: 22 },
    { shiftNo: 3, label: 'Night',     startHour: 22, endHour: 6  },
  ]

  for (const shift of shifts) {
    await prisma.shiftDef.upsert({
      where:  { shiftNo: shift.shiftNo },
      update: { label: shift.label, startHour: shift.startHour, endHour: shift.endHour },
      create: shift,
    })
  }
  console.log('✔ Shifts seeded')

  // ── Admin ────────────────────────────────────────────────────────────────
  await prisma.user.upsert({
    where:  { id: 'ADMIN01' },
    update: {},
    create: {
      id:           'ADMIN01',
      name:         'System Admin',
      role:         'ADMIN',
      passwordHash: await bcrypt.hash('admin123', 10),
      isActive:     true,
    },
  })
  console.log('✔ Admin seeded  →  ADMIN01 / admin123')

  // ── Operator ─────────────────────────────────────────────────────────────
  await prisma.user.upsert({
    where:  { id: 'OP001' },
    update: {},
    create: {
      id:           'OP001',
      name:         'Operator One',
      role:         'OPERATOR',
      passwordHash: await bcrypt.hash('op123', 10),
      isActive:     true,
    },
  })
  console.log('✔ Operator seeded  →  OP001 / op123')

  // ── Product ──────────────────────────────────────────────────────────────
  await prisma.product.upsert({
    where:  { id: '1234567890' },
    update: {},
    create: {
      id:          '1234567890',
      name:        'Bosch Chassis Unit A',
      description: 'Front chassis assembly',
    },
  })
  console.log('✔ Sample product seeded')
}

main()
  .catch(e => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())