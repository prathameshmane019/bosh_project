export default function Navigation({ user, currentPage, onNavigate, onLogout }) {
  if (!user) {
    return null
  }

  const navButton = (label, pageName) => (
    <button
      type="button"
      onClick={() => onNavigate(pageName)}
      className={`rounded-full px-4 py-2 text-sm font-medium transition ${
        currentPage === pageName
          ? 'bg-slate-900 text-white shadow-sm'
          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
      }`}
    >
      {label}
    </button>
  )

  return (
    <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-xs uppercase tracking-[0.3em] text-slate-500">Bosch Production</div>
          <div className="text-xl font-semibold text-slate-900">Operator dashboard</div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {navButton('Dashboard', 'dashboard')}
          {navButton('Part no', 'entries')}
          {navButton('Products', 'products')}
          {user.role === 'ADMIN' && navButton('Shifts', 'shifts')}
          {user.role === 'ADMIN' && navButton('Users', 'users')}
        </div>

        <div className="flex flex-wrap items-center gap-3 justify-center">
          <span className="text-slate-600">{user.name || user.id}</span>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-full bg-rose-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-700"
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  )
}
