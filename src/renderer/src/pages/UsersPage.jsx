import { useEffect, useState } from 'react'

export default function UsersPage({ user }) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [formMode, setFormMode] = useState('create')
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({ id: '', name: '', role: 'OPERATOR', password: '', isActive: true })

  const canManage = user?.role === 'ADMIN'

  const loadUsers = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await window.api.getUsers()
      setUsers(data)
    } catch (err) {
      setError(err.message || 'Unable to load users')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadUsers()
  }, [])

  const startCreate = () => {
    setFormMode('create')
    setFormData({ id: '', name: '', role: 'OPERATOR', password: '', isActive: true })
    setFormOpen(true)
  }

  const startEdit = (record) => {
    setFormMode('edit')
    setFormData({
      id: record.id,
      name: record.name,
      role: record.role,
      password: '',
      isActive: record.isActive,
    })
    setFormOpen(true)
  }

  const handleDelete = async (userId) => {
    if (!window.confirm('Delete this user?')) return
    try {
      await window.api.deleteUser(userId)
      loadUsers()
    } catch (err) {
      setError(err.message || 'Unable to delete user')
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      if (formMode === 'create') {
        await window.api.createUser({
          id: formData.id,
          name: formData.name,
          role: formData.role,
          password: formData.password,
          isActive: formData.isActive,
        })
      } else {
        const updates = {
          name: formData.name,
          role: formData.role,
          isActive: formData.isActive,
        }
        if (formData.password) {
          updates.password = formData.password
        }
        await window.api.updateUser(formData.id, updates)
      }
      setFormOpen(false)
      loadUsers()
    } catch (err) {
      setError(err.message || 'Failed to save user')
    } finally {
      setSaving(false)
    }
  }

  if (!canManage) {
    return (
      <div className="rounded-[28px] border border-rose-200 bg-rose-50 p-10 text-center text-rose-700 shadow-sm">
        <h2 className="text-2xl font-semibold text-slate-900">Access denied</h2>
        <p className="mt-3 text-sm text-slate-700">User management is only available to admins.</p>
      </div>
    )
  }

  return (
    <div className="grid gap-6 pb-8">
      <div className="flex p-6 flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="text-xs uppercase tracking-[0.3em] text-slate-500">Users</div>
          <h1 className="mt-2 text-4xl font-semibold text-slate-900">Team members</h1>
          <p className="mt-4 max-w-3xl text-slate-600 leading-7">Administrators can manage user accounts and access directly.</p>
        </div>
        <button
          type="button"
          onClick={startCreate}
          className="w-full rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 sm:w-auto"
        >
          New user
        </button>
      </div>

      {loading ? (
        <div className="rounded-[28px] border border-slate-200 bg-white p-6 text-slate-700 shadow-sm">Loading users…</div>
      ) : error ? (
        <div className="rounded-[28px] border border-rose-200 bg-rose-50 p-6 text-rose-700 shadow-sm">{error}</div>
      ) : (
        <div className="overflow-x-auto rounded-[28px] border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm text-slate-700">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-[0.18em] text-slate-500">
              <tr>
                <th className="px-4 py-4">ID</th>
                <th className="px-4 py-4">Name</th>
                <th className="px-4 py-4">Role</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-4 py-4">Created</th>
                <th className="px-4 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                    No users found.
                  </td>
                </tr>
              ) : (
                users.map((record) => (
                  <tr key={record.id} className="hover:bg-slate-50">
                    <td className="px-4 py-4 font-medium text-slate-900">{record.id}</td>
                    <td className="px-4 py-4">{record.name}</td>
                    <td className="px-4 py-4">{record.role}</td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${record.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                        {record.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-4">{new Date(record.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-4 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(record)}
                          className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(record.id)}
                          className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-2xl rounded-[32px] bg-white p-6 shadow-xl">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-2xl font-semibold text-slate-900">{formMode === 'create' ? 'New user' : 'Edit user'}</h2>
                <p className="text-sm text-slate-500">Manage user access, roles, and status.</p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-full bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="space-y-2 text-sm text-slate-700 md:col-span-2">
                <span>User ID</span>
                <input
                  type="text"
                  value={formData.id}
                  onChange={(event) => setFormData({ ...formData, id: event.target.value })}
                  required
                  disabled={formMode === 'edit'}
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none"
                />
              </label>

              <label className="space-y-2 text-sm text-slate-700">
                <span>Name</span>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(event) => setFormData({ ...formData, name: event.target.value })}
                  required
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none"
                />
              </label>

              <label className="space-y-2 text-sm text-slate-700">
                <span>Role</span>
                <select
                  value={formData.role}
                  onChange={(event) => setFormData({ ...formData, role: event.target.value })}
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none"
                >
                  <option value="ADMIN">ADMIN</option>
                  <option value="OPERATOR">OPERATOR</option>
                </select>
              </label>

              <label className="space-y-2 text-sm text-slate-700">
                <span>{formMode === 'create' ? 'Password' : 'Password (leave blank to keep)'}</span>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(event) => setFormData({ ...formData, password: event.target.value })}
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none"
                  {...(formMode === 'create' ? { required: true } : {})}
                />
              </label>

              <label className="space-y-2 text-sm text-slate-700 md:col-span-2">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(event) => setFormData({ ...formData, isActive: event.target.checked })}
                    className="h-5 w-5 rounded border-slate-300 text-slate-900"
                  />
                  <span>Active account</span>
                </div>
              </label>

              {error && (
                <div className="md:col-span-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                  {error}
                </div>
              )}

              <div className="md:col-span-2 flex flex-col gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-full border border-slate-300 bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Save user'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
