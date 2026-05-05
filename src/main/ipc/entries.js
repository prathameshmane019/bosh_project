import { BrowserWindow, ipcMain } from 'electron'
import { prisma } from '../database.js'
import { assertPayload, requireAuth } from './utils.js'
import QRCode from 'qrcode'

// ─────────────────────────────────────────────────────────────────────────────
// Default print settings
// ─────────────────────────────────────────────────────────────────────────────
const DEFAULT_PRINT_SETTINGS = {
  cols: 2,
  pageSize: 'A4', // 'A4' | 'Letter'
  orientation: 'portrait', // 'portrait' | 'landscape'
  marginMm: 8,
  gapMm: 3,
  showDate: true,
  showQty: true,
  showPartNo: true,
  showPartDesc: true,
  showOperator: true,
  showStatus: true,
  qrSizeMm: 28,
  fontSize: 2.6 // mm
}

// ─────────────────────────────────────────────────────────────────────────────
// QR helpers
// ─────────────────────────────────────────────────────────────────────────────
async function generateQRDataURL(text, size = 200) {
  try {
    return await QRCode.toDataURL(text, {
      errorCorrectionLevel: 'L',
      type: 'image/png',
      width: size,
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' }
    })
  } catch (err) {
    console.error('QR generation error:', err)
    return null
  }
}

async function buildQRCache(entries) {
  const cache = {}
  await Promise.all(
    entries.map(async (entry) => {
      const id = entry.entryId || ''
      if (id && !cache[id]) {
        cache[id] = await generateQRDataURL(id, 200)
      }
    })
  )
  return cache
}

// ─────────────────────────────────────────────────────────────────────────────
// Build print HTML
// ─────────────────────────────────────────────────────────────────────────────
function buildPrintHTML(entries, settings, qrCache) {
  const {
    cols,
    pageSize,
    orientation,
    marginMm,
    gapMm,
    showDate,
    showQty,
    showPartNo,
    showPartDesc,
    showOperator,
    showStatus,
    qrSizeMm,
    fontSize
  } = settings

  const rawDims = {
    A4: { w: 210, h: 297 },
    Letter: { w: 215.9, h: 279.4 }
  }
  const raw = rawDims[pageSize] || rawDims.A4
  const pw = (orientation === 'landscape' ? raw.h : raw.w) - marginMm * 2

  const cardW = Math.floor((pw - (cols - 1) * gapMm) / cols)
  const qrColW = qrSizeMm + 4

  const buildCard = (entry) => {
    const id = entry.entryId || ''
    const qrSrc = qrCache[id] || ''
    const fields = []
    if (showDate) fields.push(`<div><b>Date:</b> ${entry.dateStr}</div>`)
    if (showQty) fields.push(`<div><b>Qty:</b> ${entry.product?.quantity || 1}</div>`)
    if (showPartNo)
      fields.push(`<div><b>Part No:</b> ${entry.product?.id || entry.productId}</div>`)
    if (showPartDesc)
      fields.push(`<div><b>Part Desc:</b> ${entry.product?.description || ''}</div>`)
    if (showOperator) fields.push(`<div><b>Login Person:</b> ${entry.operator?.name || ''}</div>`)
    if (showOperator && entry.operatorName)
      fields.push(`<div><b>Operator Name:</b> ${entry.operatorName}</div>`)
    if (showStatus) fields.push(`<div class="status">${entry.status}</div>`)

    return `
      <div class="card" style="width:${cardW}mm;">
        <div class="left" style="font-size:${fontSize}mm;">
          ${fields.join('')}
        </div>
        <div class="right" style="width:${qrColW}mm;">
          ${
            qrSrc
              ? `<img src="${qrSrc}" style="width:${qrSizeMm}mm;height:${qrSizeMm}mm;" />`
              : `<div class="qr-empty">—</div>`
          }
        </div>
      </div>`
  }

  const gridStyle = `
    display:grid;
    grid-template-columns:repeat(${cols},${cardW}mm);
    gap:${gapMm}mm;
  `

  const pages = `<div class="grid" style="${gridStyle}">${entries.map(buildCard).join('')}</div>`

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<title>Part Numbers</title>
<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
@page{
  size:${pageSize} ${orientation};
  margin:${marginMm}mm;
}
body{font-family:Arial,sans-serif;font-size:12px;}
.card{display:flex;border:1px solid #000;padding:4mm;}
.left{flex:1;}
.right{display:flex;align-items:flex-start;justify-content:center;}
.status{text-transform:uppercase;font-weight:bold;}
</style>
</head>
<body>${pages}</body>
</html>`
}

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
        shiftNo
      }
    },
    create: {
      productId,
      date: dateStr,
      shiftNo,
      lastValue: 1
    },
    update: {
      lastValue: {
        increment: 1
      }
    }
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
          createdAt: true
        }
      },
      shift: true
    }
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
            isActive: true
          }
        },
        shift: true
      },
      orderBy: { createdAt: 'desc' }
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
    assertPayload(rawData, ['productId', 'shiftNo', 'dateStr'])

    const operatorId = user.role === 'ADMIN' ? rawData.operatorId || user.id : user.id

    // Use provided shift and date (frontend provides these)
    const shiftNo = Number(rawData.shiftNo)
    const dateStr = rawData.dateStr

    // Generate Entry ID (this increments the counter)
    const entryId = await generateEntryId({
      productId: rawData.productId,
      shiftNo,
      dateStr
    })

    return prisma.entry.create({
      data: {
        entryId,
        productId: rawData.productId,
        operatorId,
        shiftNo,
        qrData: entryId, // Store same as entryId for reference
        dateStr,
        status: rawData.status || 'ACCEPTED'
      },
      include: {
        product: true,
        operator: {
          select: {
            id: true,
            name: true,
            role: true,
            isActive: true
          }
        },
        shift: true
      }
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
            isActive: true
          }
        },
        shift: true
      }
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

  ipcMain.handle('bulk-create-and-print', async (_, { productId, quantity, operatorName }) => {
    const user = requireAuth()
    assertPayload({ productId, quantity }, ['productId', 'quantity'])

    const qty = Number(quantity)
    if (qty <= 0 || qty > 1000) {
      throw new Error('Quantity must be between 1 and 1000')
    }

    const operatorNameValue = typeof operatorName === 'string' ? operatorName.trim() : ''

    // Get current shift and date
    const now = new Date()
    const dateStr = now.toISOString().split('T')[0] // YYYY-MM-DD
    const shifts = await prisma.shiftDef.findMany({ orderBy: { shiftNo: 'asc' } })
    const currentHour = now.getHours()
    const currentMin = now.getMinutes()
    const currentTime = currentHour * 60 + currentMin
    let currentShift = null
    for (const shift of shifts) {
      const { startHour, startMin, endHour, endMin } = shift
      const shiftStart = startHour * 60 + startMin
      const shiftEnd = endHour * 60 + endMin
      if (shiftStart < shiftEnd) {
        if (currentTime >= shiftStart && currentTime < shiftEnd) {
          currentShift = shift
          break
        }
      } else {
        if (currentTime >= shiftStart || currentTime < shiftEnd) {
          currentShift = shift
          break
        }
      }
    }
    if (!currentShift) {
      currentShift = shifts[0]
    }

    // Create entries
    const entries = []
    for (let i = 0; i < qty; i++) {
      const entryId = await generateEntryId({
        productId,
        shiftNo: currentShift.shiftNo,
        dateStr
      })

      const entry = await prisma.entry.create({
        data: {
          entryId,
          productId,
          operatorId: user.id,
          shiftNo: currentShift.shiftNo,
          qrData: entryId,
          dateStr,
          status: 'ACCEPTED'
        },
        include: {
          product: true,
          operator: {
            select: {
              id: true,
              name: true,
              role: true,
              isActive: true
            }
          },
          shift: true
        }
      })
      entry.operatorName = operatorNameValue
      entries.push(entry)
    }

    // Generate print HTML and print
    const qrCache = await buildQRCache(entries)
    const html = buildPrintHTML(entries, DEFAULT_PRINT_SETTINGS, qrCache)

    // Print
    const { BrowserWindow } = await import('electron')
    const win = new BrowserWindow()
    win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
    win.webContents.once('did-finish-load', () => {
      win.webContents.print({ silent: false, printBackground: true }, () => win.close())
    })

    return entries
  })
}
