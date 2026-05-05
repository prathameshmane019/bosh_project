import { ipcMain } from 'electron'
import { prisma } from '../database.js'
import { assertPayload, requireAdmin, requireAuth } from './utils.js'

// ── Typed error helper ────────────────────────────────────────────────────────
class AppError extends Error {
  constructor(message, code = 'UNKNOWN_ERROR') {
    super(message)
    this.code = code
    this.name = 'AppError'
  }
}

// Extract a human-readable field name from Prisma's meta.target.
// SQLite driver sets target as a string like "product.id" or "product.(id)"
// PostgreSQL/MySQL set it as an array like ["id"].
function extractPrismaFields(meta) {
  const raw = meta?.target
  if (!raw) return null
  if (Array.isArray(raw)) return raw.join(', ')
  // Strip table prefix: "product.id" → "id", also handles "(id)"
  const cleaned = String(raw)
    .split('.')
    .pop()
    .replace(/[()]/g, '')
    .trim()
  return cleaned || null
}

// Map any error (Prisma, AppError, generic) into a plain human-readable message.
// We do NOT pack JSON anymore — the renderer just receives a clean string.
function toIpcError(err) {
  const prismaCode = err?.code // "P2002", "P2025", etc. (only on PrismaClientKnownRequestError)

  if (prismaCode === 'P2002') {
    const field = extractPrismaFields(err.meta)
    const fieldMsg = field ? `with that ${field}` : 'matching that value'
    return new Error(`A product ${fieldMsg} already exists. Please use a different value.`)
  }

  if (prismaCode === 'P2025') {
    return new Error('Product not found. It may have been deleted already.')
  }

  if (prismaCode === 'P2003') {
    return new Error('Cannot delete this product — it is still referenced by one or more entries.')
  }

  if (prismaCode === 'P2001') {
    return new Error('Product not found.')
  }

  // AppError or validation errors — message is already user-friendly
  if (err.name === 'AppError' || err.code === 'VALIDATION_ERROR') {
    return new Error(err.message)
  }

  // Auth errors from requireAdmin / requireAuth
  if (err.message?.toLowerCase().includes('unauthorized') || err.message?.toLowerCase().includes('forbidden')) {
    return new Error('You do not have permission to perform this action.')
  }

  // Catch-all: strip Prisma internals from the message
  const msg = err.message ?? 'An unexpected error occurred.'
  // Prisma raw messages contain "\nInvalid `prisma.xxx`" — trim that noise
  const clean = msg.split('\n')[0].trim()
  return new Error(clean || 'An unexpected error occurred.')
}

// ── Handlers ──────────────────────────────────────────────────────────────────
export const registerProductHandlers = () => {
  ipcMain.handle('get-products', async () => {
    try {
      requireAuth()
      return await prisma.product.findMany({ orderBy: { id: 'asc' } })
    } catch (err) {
      throw toIpcError(err)
    }
  })

  ipcMain.handle('create-product', async (_, productData) => {
    try {
      requireAdmin()
      assertPayload(productData, ['id', 'quantity', 'description'])

      // Trim whitespace to avoid accidental duplicates
      const data = {
        id: String(productData.id).trim(),
        quantity: Number(productData.quantity),
        description: String(productData.description ?? '').trim(),
      }

      if (!data.id) throw new AppError('Product ID cannot be empty.', 'VALIDATION_ERROR')
      if (!data.quantity || data.quantity < 1) throw new AppError('Product quantity must be at least 1.', 'VALIDATION_ERROR')

      return await prisma.product.create({ data })
    } catch (err) {
      throw toIpcError(err)
    }
  })

  ipcMain.handle('update-product', async (_, id, changes = {}) => {
    try {
      requireAdmin()

      if (!id) throw new AppError('Product ID is required.', 'VALIDATION_ERROR')

      const data = {}
      if (changes.quantity !== undefined) data.quantity = Number(changes.quantity)
      if (changes.description !== undefined) data.description = String(changes.description).trim()

      if (Object.keys(data).length === 0) {
        throw new AppError('No valid fields provided for update.', 'VALIDATION_ERROR')
      }
      if (data.quantity !== undefined && (data.quantity < 1 || isNaN(data.quantity))) {
        throw new AppError('Product quantity must be at least 1.', 'VALIDATION_ERROR')
      }

      return await prisma.product.update({ where: { id }, data })
    } catch (err) {
      throw toIpcError(err)
    }
  })

  ipcMain.handle('delete-product', async (_, id) => {
    try {
      requireAdmin()
      if (!id) throw new AppError('Product ID is required.', 'VALIDATION_ERROR')
      await prisma.product.delete({ where: { id } })
      return { success: true }
    } catch (err) {
      throw toIpcError(err)
    }
  })
}