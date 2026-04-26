import { registerAuthHandlers } from './auth.js'
import { registerProductHandlers } from './products.js'
import { registerShiftHandlers } from './shifts.js'
import { registerUserHandlers } from './users.js'
import { registerEntryHandlers } from './entries.js'

export const registerIpcHandlers = () => {
  registerAuthHandlers()
  registerProductHandlers()
  registerShiftHandlers()
  registerUserHandlers()
  registerEntryHandlers()
}
