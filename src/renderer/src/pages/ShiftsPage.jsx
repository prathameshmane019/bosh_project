import { useEffect, useState } from 'react'

function formatShiftHour(hour) {
  const padded = String(hour).padStart(2, '0')
  return `${padded}:00`
}

export default function ShiftsPage({ user }) {
  const [shifts, setShifts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [formMode, setFormMode] = useState('create')
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({ shiftNo: '', label: '', startHour: 0, endHour: 0 })

  const canManage = user?.role === 'ADMIN'

  const loadShifts = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await window.api.getShiftDefs()
      setShifts(data)
    } catch (err) {
      setError(err.message || 'Unable to load shifts')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadShifts()
  }, [])

  const startCreate = () => {
    setFormMode('create')
    setFormData({ shiftNo: '', label: '', startHour: 0, endHour: 0 })
    setFormOpen(true)
  }

  const startEdit = (shift) => {
    setFormMode('edit')
    setFormData({
      shiftNo: shift.shiftNo,
      label: shift.label,
      startHour: shift.startHour,
      endHour: shift.endHour,
    })
    setFormOpen(true)
  }

  const handleDelete = async (shiftNo) => {
    if (!window.confirm('Delete this shift?')) return
    try {
      await window.api.deleteShiftDef(shiftNo)
      loadShifts()
    } catch (err) {
      setError(err.message || 'Unable to delete shift')
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      if (formMode === 'create') {
        await window.api.createShiftDef({
          shiftNo: Number(formData.shiftNo),
          label: formData.label,
          startHour: Number(formData.startHour),
          endHour: Number(formData.endHour),
        })
      } else {
        await window.api.updateShiftDef(Number(formData.shiftNo), {
          label: formData.label,
          startHour: Number(formData.startHour),
          endHour: Number(formData.endHour),
        })
      }
      setFormOpen(false)
      loadShifts()
    } catch (err) {
      setError(err.message || 'Failed to save shift')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-6 pb-8">
      <div className="flex p-6 flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
        <div className="text-xs uppercase tracking-[0.24em] text-sky-500/80">Shifts</div>
        <div className="space-y-3">
          <h1 className="text-4xl font-semibold">Shift definitions</h1>
          <p className="max-w-3xl leading-7 text-slate-600">Review and manage production shift definitions for the system.</p>
        </div>
        </div>
           {canManage && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          
          <button
            type="button"
            onClick={startCreate}
            className="w-full rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 sm:w-auto"
          >
            New shift
          </button>
        </div>
      )}
      </div>

   

      {loading ? (
        <div className="rounded-[28px] border border-slate-200 bg-white p-6 text-slate-700 shadow-sm">Loading shift definitions…</div>
      ) : error ? (
        <div className="rounded-[28px] border border-rose-200 bg-rose-50 p-6 text-rose-700 shadow-sm">{error}</div>
      ) : (
        <div className="overflow-x-auto rounded-[28px] border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm text-slate-700">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-[0.18em] text-slate-500">
              <tr>
                <th className="px-4 py-4">Shift</th>
                <th className="px-4 py-4">Label</th>
                <th className="px-4 py-4">Start</th>
                <th className="px-4 py-4">End</th>
                {canManage && <th className="px-4 py-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {shifts.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 5 : 4} className="px-4 py-6 text-center text-slate-500">
                    No shifts found.
                  </td>
                </tr>
              ) : (
                shifts.map((shift) => (
                  <tr key={shift.shiftNo} className="hover:bg-slate-50">
                    <td className="px-4 py-4 font-medium text-slate-900">{shift.shiftNo}</td>
                    <td className="px-4 py-4">{shift.label}</td>
                    <td className="px-4 py-4">{formatShiftHour(shift.startHour)}</td>
                    <td className="px-4 py-4">{formatShiftHour(shift.endHour)}</td>
                    {canManage && (
                      <td className="px-4 py-4 text-right">
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(shift)}
                            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(shift.shiftNo)}
                            className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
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
                <h2 className="text-2xl font-semibold text-slate-900">{formMode === 'create' ? 'New shift' : 'Edit shift'}</h2>
                <p className="text-sm text-slate-500">Define the shift details and save.</p>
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
              <label className="space-y-2 text-sm text-slate-700">
                <span>Shift number</span>
                <input
                  type="number"
                  min="1"
                  value={formData.shiftNo}
                  onChange={(event) => setFormData({ ...formData, shiftNo: event.target.value })}
                  required
                  disabled={formMode === 'edit'}
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none"
                />
              </label>

              <label className="space-y-2 text-sm text-slate-700">
                <span>Label</span>
                <input
                  type="text"
                  value={formData.label}
                  onChange={(event) => setFormData({ ...formData, label: event.target.value })}
                  required
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none"
                />
              </label>

              <label className="space-y-2 text-sm text-slate-700">
                <span>Start hour</span>
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={formData.startHour}
                  onChange={(event) => setFormData({ ...formData, startHour: event.target.value })}
                  required
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none"
                />
              </label>

              <label className="space-y-2 text-sm text-slate-700">
                <span>End hour</span>
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={formData.endHour}
                  onChange={(event) => setFormData({ ...formData, endHour: event.target.value })}
                  required
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none"
                />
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
                  {saving ? 'Saving…' : 'Save shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
