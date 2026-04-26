import { useEffect, useState } from 'react'

// ── IPC error parser ──────────────────────────────────────────────────────────
// Electron wraps IPC errors as:
//   "Error invoking remote method 'create-product': Error: <actual message>"
// We strip that wrapper to surface only the human-readable message from main.
function parseIpcError(err) {
  const raw = err?.message ?? 'An unexpected error occurred.'
  // Strip Electron's prefix: "Error invoking remote method 'x': Error: ..."
  const match = raw.match(/^Error invoking remote method '[^']+': Error: (.+)$/s)
  const inner = match ? match[1].trim() : raw.trim()
  // If it still looks like a raw Prisma stack or JSON blob, show a safe generic
  if (inner.startsWith('{') || inner.includes('\n') || inner.length > 300) {
    return 'An unexpected error occurred. Please try again.'
  }
  return inner || 'An unexpected error occurred.'
}

// ── Excel export (uses SheetJS bundled with Electron renderer) ────────────────
async function exportToExcel(products) {
  // Dynamically import xlsx (must be installed: npm i xlsx)
  const XLSX = await import('xlsx')

  const rows = products.map((p) => ({
    ID: p.id,
    Name: p.name,
    Description: p.description,
    'Created At': p.createdAt ? new Date(p.createdAt).toLocaleString() : '',
  }))

  const ws = XLSX.utils.json_to_sheet(rows)

  // Column widths
  ws['!cols'] = [
    { wch: 20 },  // ID
    { wch: 30 },  // Name
    { wch: 50 },  // Description
    { wch: 22 },  // Created At
  ]

  // Bold header row
  const headerStyle = { font: { bold: true }, fill: { fgColor: { rgb: 'E2E8F0' } } }
  ;['A1', 'B1', 'C1', 'D1'].forEach((cell) => {
    if (ws[cell]) ws[cell].s = headerStyle
  })

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Products')

  const timestamp = new Date().toISOString().slice(0, 10)
  XLSX.writeFile(wb, `products_${timestamp}.xlsx`)
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function ProductsPage({ user }) {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [formOpen, setFormOpen] = useState(false)
  const [formMode, setFormMode] = useState('create')
  const [formData, setFormData] = useState({ id: '', name: '', description: '' })
  const [formError, setFormError] = useState(null)
  const [saving, setSaving] = useState(false)

  const [exporting, setExporting] = useState(false)
  const [deleteId, setDeleteId] = useState(null) // pending confirm
  const [deleting, setDeleting] = useState(false)

  const [search, setSearch] = useState('')

  const isAdmin = user?.role === 'ADMIN'

  // ── Load ──
  const loadProducts = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await window.api.getProducts()
      setProducts(data)
    } catch (err) {
      setError(parseIpcError(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadProducts() }, [])

  // ── Filtered list ──
  const filtered = search.trim()
    ? products.filter(
        (p) =>
          p.id.toLowerCase().includes(search.toLowerCase()) ||
          p.name.toLowerCase().includes(search.toLowerCase()) ||
          (p.description ?? '').toLowerCase().includes(search.toLowerCase())
      )
    : products

  // ── Form helpers ──
  const startCreate = () => {
    setFormMode('create')
    setFormData({ id: '', name: '', description: '' })
    setFormError(null)
    setFormOpen(true)
  }

  const startEdit = (product) => {
    setFormMode('edit')
    setFormData({ id: product.id, name: product.name, description: product.description })
    setFormError(null)
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setFormError(null)
  }

  // ── Submit ──
  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError(null)
    try {
      if (formMode === 'create') {
       
        const created = await window.api.createProduct(formData)
        setProducts((prev) => [created, ...prev])
      } else {
        const updated = await window.api.updateProduct(formData.id, {
          name: formData.name,
          description: formData.description,
        })
        setProducts((prev) =>
          prev.map((p) => (p.id === updated.id ? updated : p))
        )
      }
      closeForm()
    } catch (err) {
      setFormError(parseIpcError(err))
    } finally {
      setSaving(false)
    }
  }

  // ── Delete (with confirmation modal) ──
  const confirmDelete = (id) => setDeleteId(id)
  const cancelDelete = () => setDeleteId(null)

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    try {
      await window.api.deleteProduct(deleteId)
      setProducts((prev) => prev.filter((p) => p.id !== deleteId))
      setDeleteId(null)
    } catch (err) {
      setError(parseIpcError(err))
      setDeleteId(null)
    } finally {
      setDeleting(false)
    }
  }

  // ── Export ──
  const handleExport = async () => {
    setExporting(true)
    try {
      await exportToExcel(products)
    } catch (err) {
      setError('Failed to export: ' + (err.message ?? 'Unknown error'))
    } finally {
      setExporting(false)
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="grid gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="p-6">
          <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Products</p>
          <h1 className="text-4xl font-semibold text-slate-900">Product catalog</h1>
          <p className="mt-2 max-w-3xl text-slate-600 leading-7">
            Browse and manage products used by production entries.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 px-6 md:px-0">
          {/* Export button */}
          {products.length > 0 && (
            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {exporting ? (
                <>
                  <Spinner className="h-4 w-4" />
                  Exporting…
                </>
              ) : (
                <>
                  <DownloadIcon />
                  Export Excel
                </>
              )}
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={startCreate}
              className="rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              + New product
            </button>
          )}
        </div>
      </div>

      {/* Global error banner */}
      {error && (
        <div className="mx-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700 shadow-sm">
          <ErrorIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="ml-auto rounded-full p-1 hover:bg-rose-100"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      )}

      {/* Search bar */}
      {!loading && products.length > 0 && (
        <div className="px-6 md:px-0">
          <input
            type="search"
            placeholder="Search by ID, name or description…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full max-w-sm rounded-2xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
          />
        </div>
      )}

      {/* Table / States */}
      {loading ? (
        <div className="flex items-center gap-3 rounded-[28px] border border-slate-200 bg-white p-8 text-slate-500 shadow-sm">
          <Spinner className="h-5 w-5" />
          Loading products…
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[28px] border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm text-slate-700">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-[0.18em] text-slate-500">
              <tr>
                <th className="px-5 py-4">ID</th>
                <th className="px-5 py-4">Name</th>
                <th className="px-5 py-4">Description</th>
                {isAdmin && <th className="px-5 py-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdmin ? 4 : 3}
                    className="px-5 py-8 text-center text-slate-400"
                  >
                    {search ? 'No products match your search.' : 'No products found.'}
                  </td>
                </tr>
              ) : (
                filtered.map((product) => (
                  <tr key={product.id} className="group transition-colors hover:bg-slate-50">
                    <td className="px-5 py-4 font-mono text-xs font-semibold text-slate-900">
                      {product.id}
                    </td>
                    <td className="px-5 py-4 font-medium">{product.name}</td>
                    <td className="max-w-xs truncate px-5 py-4 text-slate-500" title={product.description}>
                      {product.description || <span className="italic text-slate-300">—</span>}
                    </td>
                    {isAdmin && (
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => startEdit(product)}
                            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => confirmDelete(product.id)}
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

          {/* Footer count */}
          {products.length > 0 && (
            <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
              {search
                ? `Showing ${filtered.length} of ${products.length} products`
                : `${products.length} product${products.length !== 1 ? 's' : ''}`}
            </div>
          )}
        </div>
      )}

      {/* ── Create / Edit modal ── */}
      {formOpen && (
        <Modal onClose={closeForm}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-semibold text-slate-900">
                {formMode === 'create' ? 'New product' : 'Edit product'}
              </h2>
              <p className="text-sm text-slate-500">
                {formMode === 'create'
                  ? 'Fill in the details to add a new product.'
                  : 'Update the product details below.'}
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-full bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200"
            >
              Close
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 grid gap-4">
            <Field label="ID" hint={formMode === 'edit' ? 'Cannot be changed after creation.' : undefined}>
              <input
                type="text"
                value={formData.id}
                onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                required
                maxLength={10}
                minLength={10}  
                
                disabled={formMode === 'edit'}
                placeholder="e.g. 0000000001"
                className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200 disabled:opacity-50"
              />
            </Field>

            <Field label="Name">
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                placeholder="Product name"
                className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
              />
            </Field>

            <Field label="Description" optional>
              <textarea
                rows={3}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Optional description…"
                className="w-full resize-none rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
              />
            </Field>

            {formError && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                <ErrorIcon className="mt-0.5 h-4 w-4 shrink-0" />
                {formError}
              </div>
            )}

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeForm}
                className="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving && <Spinner className="h-4 w-4" />}
                {saving ? 'Saving…' : formMode === 'create' ? 'Create product' : 'Save changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Delete confirmation modal ── */}
      {deleteId && (
        <Modal onClose={cancelDelete} size="sm">
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100">
              <TrashIcon className="h-6 w-6 text-rose-600" />
            </div>
            <h2 className="text-xl font-semibold text-slate-900">Delete product?</h2>
            <p className="mt-2 text-sm text-slate-500">
              Product <span className="font-mono font-semibold text-slate-700">{deleteId}</span> will
              be permanently deleted. This cannot be undone.
            </p>
          </div>
          <div className="mt-6 flex gap-3 sm:justify-center">
            <button
              type="button"
              onClick={cancelDelete}
              className="flex-1 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:flex-none sm:px-6"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60 sm:flex-none sm:px-6"
            >
              {deleting && <Spinner className="h-4 w-4" />}
              {deleting ? 'Deleting…' : 'Yes, delete'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ── Small reusable primitives ─────────────────────────────────────────────────

function Modal({ children, onClose, size = 'md' }) {
  const maxW = size === 'sm' ? 'max-w-sm' : 'max-w-xl'
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className={`w-full ${maxW} rounded-[32px] bg-white p-6 shadow-xl`}>
        {children}
      </div>
    </div>
  )
}

function Field({ label, hint, optional, children }) {
  return (
    <label className="grid gap-1.5 text-sm text-slate-700">
      <span className="font-medium">
        {label}
        {optional && <span className="ml-1 font-normal text-slate-400">(optional)</span>}
      </span>
      {children}
      {hint && <span className="text-xs text-slate-400">{hint}</span>}
    </label>
  )
}

function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  )
}

function DownloadIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"
        clipRule="evenodd"
      />
    </svg>
  )
}

function ErrorIcon({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
        clipRule="evenodd"
      />
    </svg>
  )
}

function TrashIcon({ className = 'h-6 w-6' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4h6v2" />
    </svg>
  )
}