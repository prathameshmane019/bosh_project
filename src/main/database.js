import 'dotenv/config'
import path from 'path'
import { app } from 'electron'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { createRequire } from 'module'
import Module from 'module'
import fs from 'fs'

// ── Fix module resolution for packaged app ────────────────────────────────────
if (app.isPackaged) {
  const resourcesNodeModules = path.join(process.resourcesPath, 'node_modules')
  const originalNodeModulePaths = Module._nodeModulePaths.bind(Module)
  Module._nodeModulePaths = (from) => {
    const paths = originalNodeModulePaths(from)
    if (!paths.includes(resourcesNodeModules)) paths.push(resourcesNodeModules)
    return paths
  }
}

const require = createRequire(import.meta.url)

// ── DB URL ────────────────────────────────────────────────────────────────────
function getDbUrl() {
  const envUrl = process.env.DATABASE_URL ?? ''
  console.log('[DB] DATABASE_URL env:', envUrl)
  console.log('[DB] app.isPackaged:', app.isPackaged)
  console.log('[DB] process.resourcesPath:', process.resourcesPath)
  if (app.isPackaged) {
    const relativePath = envUrl.replace(/^file:/, '') || 'data.db'
    const dbFile = path.basename(relativePath)
    const dbPath = path.join(app.getPath('userData'), dbFile)
    return `file:${dbPath}`
  }
  return envUrl || 'file:./data.db'
}

export const dbUrl = getDbUrl()
console.log('[DB] url:', dbUrl)

function ensureDatabase() {
  const dbPath = dbUrl.replace('file:', '')

  const bundledDb = path.join(
    process.resourcesPath,
    'database',
    'data.db'
  )

  const shouldCopy =
    !fs.existsSync(dbPath) ||
    fs.statSync(dbPath).size === 0

  if (shouldCopy) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true })

    fs.copyFileSync(bundledDb, dbPath)

    console.log('[DB] copied bundled database')
  }

  console.log('[DB] using:', dbPath)
}
ensureDatabase()

// ── Load Prisma client ────────────────────────────────────────────────────────
function loadPrismaClient() {
  const clientPath = app.isPackaged
    ? path.join(process.resourcesPath, 'generated', 'prisma', 'index.js')
    : path.join(__dirname, '..', '..', 'generated', 'prisma', 'index.js')

  console.log('[Prisma] loading from:', clientPath)
  return require(clientPath).PrismaClient
}

const PrismaClient = loadPrismaClient()
const adapter = new PrismaBetterSqlite3({ url: dbUrl })

export const prisma = new PrismaClient({ adapter })

// ── Run migrations ────────────────────────────────────────────────────────────
export async function runMigrations() {
  try {
    console.log('[DB] Running migrations...')
    await prisma.$queryRaw`PRAGMA foreign_keys = ON;`
    console.log('[DB] Migrations completed')
  } catch (error) {
    console.error('[DB] Migration error:', error)
    throw error
  }
}