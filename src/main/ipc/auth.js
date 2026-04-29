import { ipcMain } from 'electron'
import bcrypt from 'bcryptjs'
import { prisma } from '../database.js'
import { clearCurrentUser, getCurrentUser, setCurrentUser } from './utils.js'

export const registerAuthHandlers = () => {
  ipcMain.handle('auth-login', async (_, { id, password }) => {
    if (!id || !password) {
      throw new Error('Invalid credentials')
    }

    const user = await prisma.user.findUnique({ where: { id } })
    if (!user || !user.isActive) {
      throw new Error('Invalid credentials')
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash)
    if (!passwordMatches) {
      throw new Error('Invalid credentials')
    }

    return setCurrentUser(user)
  })

  ipcMain.handle('auth-logout', async () => {
    clearCurrentUser()
    return { success: true }
  })

  ipcMain.handle('auth-get-current-user', async () => {
    return getCurrentUser()
  })
}
