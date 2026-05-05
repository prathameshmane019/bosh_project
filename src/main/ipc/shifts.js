import { ipcMain } from 'electron'
import { prisma } from '../database.js'
import { requireAdmin, requireAuth, assertPayload } from './utils.js'

export const registerShiftHandlers = () => {
  ipcMain.handle('get-shift-defs', async () => {
    requireAuth()
    return prisma.shiftDef.findMany({ orderBy: { shiftNo: 'asc' } })
  })

  ipcMain.handle('get-current-shift', async () => {
    requireAuth()
    const now = new Date()
    const currentHour = now.getHours()
    const currentMin = now.getMinutes()
    const shifts = await prisma.shiftDef.findMany({ orderBy: { shiftNo: 'asc' } })
    
    for (const shift of shifts) {
      const { startHour, startMin, endHour, endMin } = shift
      const shiftStart = startHour * 60 + startMin
      const shiftEnd = endHour * 60 + endMin
      const currentTime = currentHour * 60 + currentMin
      
      if (shiftStart < shiftEnd) {
        // Normal shift (doesn't wrap midnight)
        if (currentTime >= shiftStart && currentTime < shiftEnd) {
          return shift
        }
      } else {
        // Night shift wrapping around midnight
        if (currentTime >= shiftStart || currentTime < shiftEnd) {
          return shift
        }
      }
    }
    // Fallback to first shift if none matches
    return shifts[0] || null
  })

  ipcMain.handle('create-shift-def', async (_, shiftData) => {
    requireAdmin()
    assertPayload(shiftData, ['shiftNo', 'label', 'startHour', 'endHour'])
    return prisma.shiftDef.create({ data: shiftData })
  })

  ipcMain.handle('update-shift-def', async (_, shiftNo, changes = {}) => {
    requireAdmin()
    if (shiftNo === undefined || shiftNo === null) {
      throw new Error('Shift number is required')
    }
    if (!changes.label && changes.startHour === undefined && changes.endHour === undefined) {
      throw new Error('No valid fields provided for update')
    }
    return prisma.shiftDef.update({ where: { shiftNo }, data: changes })
  })

  ipcMain.handle('delete-shift-def', async (_, shiftNo) => {
    requireAdmin()
    if (shiftNo === undefined || shiftNo === null) {
      throw new Error('Shift number is required')
    }
    await prisma.shiftDef.delete({ where: { shiftNo } })
    return { success: true }
  })
}
