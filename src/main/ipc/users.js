import { ipcMain } from 'electron'
import bcrypt from 'bcryptjs'
import { prisma } from '../database.js'
import { requireAdmin, assertPayload } from './utils.js'

export const registerUserHandlers = () => {
  ipcMain.handle('get-users', async () => {
    requireAdmin()
    return prisma.user.findMany({
      select: {
        id: true,
        name: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { name: 'asc' },
    })
  })

  ipcMain.handle('create-user', async (_, userData) => {
    requireAdmin()
    assertPayload(userData, ['id', 'name', 'role', 'password'])
    const passwordHash = await bcrypt.hash(userData.password, 10)
    return prisma.user.create({
      data: {
        id: userData.id,
        name: userData.name,
        role: userData.role,
        isActive: userData.isActive !== undefined ? userData.isActive : true,
        passwordHash,
      },
    })
  })

  ipcMain.handle('update-user', async (_, id, changes = {}) => {
    requireAdmin()
    if (!id) {
      throw new Error('User ID is required')
    }
    const updateData = {}
    if (changes.name !== undefined) updateData.name = changes.name
    if (changes.role !== undefined) updateData.role = changes.role
    if (changes.isActive !== undefined) updateData.isActive = changes.isActive
    if (changes.password !== undefined) updateData.passwordHash = await bcrypt.hash(changes.password, 10)
    if (!Object.keys(updateData).length) {
      throw new Error('No valid fields provided for update')
    }
    return prisma.user.update({ where: { id }, data: updateData })
  })

  ipcMain.handle('delete-user', async (_, id) => {
    requireAdmin()
    if (!id) {
      throw new Error('User ID is required')
    }
    await prisma.user.delete({ where: { id } })
    return { success: true }
  })
}
