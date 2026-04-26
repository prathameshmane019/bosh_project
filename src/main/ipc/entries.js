import { BrowserWindow, ipcMain } from 'electron'
import { prisma } from '../database.js'
import { assertPayload, requireAdmin, requireAuth, getCurrentUser } from './utils.js'

const normalizeProductId = (productId) => {
  const digits = String(productId).replace(/\D/g, '')
  const normalized = digits.length >= 10 ? digits.slice(-10) : digits.padStart(10, '0')
  return normalized
}

const formatDateCode = (dateStr) => {
  const [year, month, day] = String(dateStr).split('-')
  if (!year || !month || !day) {
    throw new Error('Invalid date format for entry ID generation')
  }
  return `${day.padStart(2, '0')}${month.padStart(2, '0')}${year.slice(-2)}`
}
 
const generateEntryId = async ({ productId, shiftNo, dateStr }) => {
  const code = normalizeProductId(productId)
  const dateCode = formatDateCode(dateStr)
  const shiftCode = String(shiftNo)

  // Use Counter table to get and increment the counter atomically
  const counter = await prisma.counter.upsert({
    where: {
      productId_date_shiftNo: {
        productId,
        date: dateStr,
        shiftNo,
      },
    },
    create: {
      productId,
      date: dateStr,
      shiftNo,
      lastValue: 1,
    },
    update: {
      lastValue: {
        increment: 1,
      },
    },
  })

  const counterValue = String(counter.lastValue).padStart(4, '0')
  return `${code}${dateCode}${shiftCode}${counterValue}`
}

const getSafeEntry = async (entryId) => {
  return prisma.entry.findUnique({
    where: { entryId },
    include: {
      product: true,
      operator: {
        select: {
          id: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      },
      shift: true,
    },
  })
}

export const registerEntryHandlers = () => {
  ipcMain.handle('get-entries', async (_, filter = {}) => {
    const user = requireAuth()
    const where = { ...filter }
    if (user.role !== 'ADMIN') {
      where.operatorId = user.id
    }
    return prisma.entry.findMany({
      where,
      include: {
        product: true,
        operator: {
          select: {
            id: true,
            name: true,
            role: true,
            isActive: true,
          },
        },
        shift: true,
      },
      orderBy: { createdAt: 'desc' },
    })
  })


  ipcMain.handle('print-html', (_, html) => {
  const win = new BrowserWindow()
  win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
  win.webContents.once('did-finish-load', () => {
    win.webContents.print({ silent: false, printBackground: true }, () => win.close())
  })
})

  ipcMain.handle('get-entry', async (_, entryId) => {
    const user = requireAuth()
    if (!entryId) {
      throw new Error('Entry ID is required')
    }

    const entry = await getSafeEntry(entryId)
    if (!entry) {
      throw new Error('Entry not found')
    }
    if (user.role !== 'ADMIN' && entry.operator.id !== user.id) {
      throw new Error('Unauthorized to access this entry')
    }
    return entry
  })

  ipcMain.handle('create-entry', async (_, rawData) => {
    const user = requireAuth()
    assertPayload(rawData, ['productId', 'shiftNo', 'quantity', 'dateStr'])

    const operatorId = user.role === 'ADMIN' ? rawData.operatorId || user.id : user.id

    // Use provided shift and date (frontend provides these)
    const shiftNo = Number(rawData.shiftNo)
    const dateStr = rawData.dateStr

    // Generate Entry ID (this increments the counter)
    const entryId = await generateEntryId({
      productId: rawData.productId,
      shiftNo,
      dateStr,
    })

    return prisma.entry.create({
      data: {
        entryId,
        productId: rawData.productId,
        operatorId,
        shiftNo,
        quantity: rawData.quantity,
        qrData: entryId, // Store same as entryId for reference
        dateStr,
        status: rawData.status || 'ACCEPTED',
      },
      include: {
        product: true,
        operator: {
          select: {
            id: true,
            name: true,
            role: true,
            isActive: true,
          },
        },
        shift: true,
      },
    })
  })

  ipcMain.handle('update-entry', async (_, entryId, changes = {}) => {
    const user = requireAuth()
    if (!entryId) {
      throw new Error('Entry ID is required')
    }

    const existing = await prisma.entry.findUnique({ where: { entryId } })
    if (!existing) {
      throw new Error('Entry not found')
    }

    if (user.role !== 'ADMIN' && existing.operatorId !== user.id) {
      throw new Error('Unauthorized to update this entry')
    }

    const data = {}
    if (changes.productId !== undefined) {
      if (user.role !== 'ADMIN') {
        throw new Error('Only ADMIN can change the product')
      }
      data.productId = changes.productId
    }
    if (changes.operatorId !== undefined) {
      if (user.role !== 'ADMIN') {
        throw new Error('Only ADMIN can change the operator')
      }
      data.operatorId = changes.operatorId
    }
    if (changes.shiftNo !== undefined) data.shiftNo = changes.shiftNo
    if (changes.quantity !== undefined) data.quantity = changes.quantity
    if (changes.status !== undefined) data.status = changes.status
    if (changes.dateStr !== undefined) data.dateStr = changes.dateStr

    if (Object.keys(data).length === 0) {
      throw new Error('No valid fields provided for update')
    }

    return prisma.entry.update({
      where: { entryId },
      data,
      include: {
        product: true,
        operator: {
          select: {
            id: true,
            name: true,
            role: true,
            isActive: true,
          },
        },
        shift: true,
      },
    })
  })

  ipcMain.handle('delete-entry', async (_, entryId) => {
    const user = requireAuth()
    if (!entryId) {
      throw new Error('Entry ID is required')
    }

    const existing = await prisma.entry.findUnique({ where: { entryId } })
    if (!existing) {
      throw new Error('Entry not found')
    }

    if (user.role !== 'ADMIN' && existing.operatorId !== user.id) {
      throw new Error('Unauthorized to delete this entry')
    }

    await prisma.entry.delete({ where: { entryId } })
    return { success: true }
  })
}