export const state = {
  currentUser: null,
}

export const sanitizeUser = (user) => {
  if (!user) return null
  const { passwordHash, ...safeUser } = user
  return safeUser
}

export const getCurrentUser = () => state.currentUser
export const setCurrentUser = (user) => {
  state.currentUser = sanitizeUser(user)
  return state.currentUser
}

export const clearCurrentUser = () => {
  state.currentUser = null
}

export const requireAuth = () => {
  if (!state.currentUser) {
    throw new Error('Authentication required')
  }
  return state.currentUser
}

export const requireAdmin = () => {
  const user = requireAuth()
  if (user.role !== 'ADMIN') {
    throw new Error('Admin privileges required')
  }
  return user
}

export const assertPayload = (payload, requiredFields) => {
  for (const field of requiredFields) {
    if (payload[field] === undefined || payload[field] === null) {
      throw new Error(`Missing required field: ${field}`)
    }
  }
}
