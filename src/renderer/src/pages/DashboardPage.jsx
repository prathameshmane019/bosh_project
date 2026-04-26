import { useEffect, useState } from 'react'

export default function DashboardPage({ user }) {
  const [stats, setStats] = useState({ products: 0, entries: 0, shifts: 0, users: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let mounted = true
    const loadStats = async () => {
      try {
        const [products, entries, shifts] = await Promise.all([
          window.api.getProducts(),
          window.api.getEntries(),
          window.api.getShiftDefs(),
        ])
        const users = user.role === 'ADMIN' ? await window.api.getUsers() : []

        if (mounted) {
          setStats({
            products: products.length,
            entries: entries.length,
            shifts: shifts.length,
            users: users.length,
          })
        }
      } catch (error) {
        console.error(error)
        if (mounted) setError(error.message || 'Unable to load dashboard stats')
      } finally {
        if (mounted) setLoading(false)
      }
    }

    loadStats()
    return () => {
      mounted = false
    }
  }, [user.role])

  return (
    <div className="grid gap-6">
      <div className="    p-6">
        <div className="text-xs uppercase tracking-[0.3em] text-slate-500">Dashboard</div>
        <h1 className="mt-2 text-4xl font-semibold text-slate-900">Operational overview</h1>
        <p className="mt-4 max-w-3xl text-slate-600">
          Welcome back, <span className="font-semibold text-slate-900">{user?.name || user?.id}</span>. Use the navigation to explore production data.
        </p>
      </div>

      {loading ? (
        <div className="rounded-[28px] border border-slate-200 bg-white p-8 text-slate-700 shadow-sm">Loading stats…</div>
      ) : error ? (
        <div className="rounded-[28px] border border-rose-200 bg-rose-50 p-6 text-rose-700 shadow-sm">{error}</div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="text-xs uppercase tracking-[0.18em] text-slate-500">Products</div>
            <p className="mt-4 text-4xl font-semibold text-slate-900">{stats.products}</p>
          </div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="text-xs uppercase tracking-[0.18em] text-slate-500">Entries</div>
            <p className="mt-4 text-4xl font-semibold text-slate-900">{stats.entries}</p>
          </div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="text-xs uppercase tracking-[0.18em] text-slate-500">Shifts</div>
            <p className="mt-4 text-4xl font-semibold text-slate-900">{stats.shifts}</p>
          </div>
          {user.role === 'ADMIN' && (
            <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
              <div className="text-xs uppercase tracking-[0.18em] text-slate-500">Users</div>
              <p className="mt-4 text-4xl font-semibold text-slate-900">{stats.users}</p>
            </div>
          )}
        </div>
      )}

      <div className="rounded-[28px] border border-slate-200 bg-white p-6 text-slate-700 shadow-sm">
        Your access level is <span className="font-semibold text-slate-900">{user.role}</span>. Admins can manage products and users; operators can manage their own entries.
      </div>
    </div>
  )
}
