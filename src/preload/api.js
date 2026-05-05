import { ipcRenderer } from 'electron'

export const api = {
  login: (credentials) => ipcRenderer.invoke('auth-login', credentials),
  logout: () => ipcRenderer.invoke('auth-logout'),
  getCurrentUser: () => ipcRenderer.invoke('auth-get-current-user'),

  getProducts: () => ipcRenderer.invoke('get-products'),
  createProduct: (productData) => ipcRenderer.invoke('create-product', productData),
  updateProduct: (id, changes) => ipcRenderer.invoke('update-product', id, changes),
  deleteProduct: (id) => ipcRenderer.invoke('delete-product', id),

  getUsers: () => ipcRenderer.invoke('get-users'),
  createUser: (userData) => ipcRenderer.invoke('create-user', userData),
  updateUser: (id, changes) => ipcRenderer.invoke('update-user', id, changes),
  deleteUser: (id) => ipcRenderer.invoke('delete-user', id),

  getShiftDefs: () => ipcRenderer.invoke('get-shift-defs'),
  getCurrentShift: () => ipcRenderer.invoke('get-current-shift'),
  createShiftDef: (shiftData) => ipcRenderer.invoke('create-shift-def', shiftData),
  updateShiftDef: (shiftNo, changes) => ipcRenderer.invoke('update-shift-def', shiftNo, changes),
  deleteShiftDef: (shiftNo) => ipcRenderer.invoke('delete-shift-def', shiftNo),
  
  printHTML: (html) => ipcRenderer.invoke('print-html', html),
  getEntries: (filter) => ipcRenderer.invoke('get-entries', filter),
  getEntry: (entryId) => ipcRenderer.invoke('get-entry', entryId),
  createEntry: (entryData) => ipcRenderer.invoke('create-entry', entryData),
  updateEntry: (entryId, changes) => ipcRenderer.invoke('update-entry', entryId, changes),
  deleteEntry: (entryId) => ipcRenderer.invoke('delete-entry', entryId),
  bulkCreateAndPrint: (data) => ipcRenderer.invoke('bulk-create-and-print', data),
}
