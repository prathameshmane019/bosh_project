import { useEffect, useState } from 'react'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import EntriesPage from './pages/EntriesPage'
import ProductsPage from './pages/ProductsPage'
import UsersPage from './pages/UsersPage'
import ShiftsPage from './pages/ShiftsPage'
import NotFoundPage from './pages/NotFoundPage'
import Navigation from './components/Navigation'

const PAGES = {
  LOGIN: 'login',
  DASHBOARD: 'dashboard',
  ENTRIES: 'entries',
  PRODUCTS: 'products',
  SHIFTS: 'shifts',
  USERS: 'users',
  NOT_FOUND: 'notfound'
}

function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(PAGES.LOGIN)

  useEffect(() => {
    let mounted = true
    const loadUser = async () => {
      try {
        const currentUser = await window.api.getCurrentUser()
        if (mounted) {
          setUser(currentUser)
          setPage(currentUser ? PAGES.DASHBOARD : PAGES.LOGIN)
        }
      } catch (error) {
        console.error('Failed to load current user', error)
      } finally {
        if (mounted) setLoading(false)
      }
    }
    loadUser()
    return () => {
      mounted = false
    }
  }, [])

  const handleLogin = (loggedUser) => {
    setUser(loggedUser)
    setPage(PAGES.DASHBOARD)
  }

  const handleLogout = async () => {
    try {
      await window.api.logout()
    } catch (error) {
      console.error(error)
    }
    setUser(null)
    setPage(PAGES.LOGIN)
  }

  const handleNavigate = (targetPage) => {
    setPage(targetPage)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-6">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white px-8 py-10 text-center text-sm text-slate-900 shadow-lg shadow-slate-200/50">
          <div className="animate-pulse">Loading…</div>
        </div>
      </div>
    )
  }

  if (!user) {
    return <LoginPage onLogin={handleLogin} />
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex min-h-screen   flex-col px-4 py-6 sm:px-6">
        <Navigation
          user={user}
          currentPage={page}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
        />
        <main className="mt-6 flex-1">
          {page === PAGES.DASHBOARD && <DashboardPage user={user} />}
          {page === PAGES.ENTRIES && <EntriesPage user={user} />}
          {page === PAGES.PRODUCTS && <ProductsPage user={user} />}
          {page === PAGES.SHIFTS && user.role === 'ADMIN' && <ShiftsPage user={user} />}
          {page === PAGES.SHIFTS && user.role !== 'ADMIN' && (
            <div className="rounded-[28px] border border-rose-200 bg-rose-50 p-10 text-center text-rose-700 shadow-sm">
              <h2 className="text-2xl font-semibold text-slate-900">Access denied</h2>
              <p className="mt-3 text-sm text-slate-700">Shift management is available only to admins.</p>
            </div>
          )} 
          {page === PAGES.USERS && user.role === 'ADMIN' && <UsersPage user={user} />}
          {page === PAGES.USERS && user.role !== 'ADMIN' && (
            <div className="rounded-[28px] border border-rose-200 bg-rose-50 p-10 text-center text-rose-700 shadow-sm">
              <h2 className="text-2xl font-semibold text-slate-900">Access denied</h2>
              <p className="mt-3 text-sm text-slate-700">User management is available only to admins.</p>
            </div>
          )}
          {!['dashboard', 'entries', 'products', 'shifts', 'users'].includes(page) && <NotFoundPage />}
        </main>
      </div>
    </div>
  )
}

export default App
