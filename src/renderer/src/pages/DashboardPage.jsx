import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'

export default function DashboardPage({ user }) {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [formData, setFormData] = useState({ productId: '', quantity: 1, operatorName: '' })
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let mounted = true
    const loadProducts = async () => {
      try {
        const data = await window.api.getProducts()
        if (mounted) {
          setProducts(data)
          if (data.length > 0) {
            setFormData((prev) => ({ ...prev, productId: data[0].id }))
          }
        }
      } catch (error) {
        console.error(error)
        if (mounted) setError(error.message || 'Unable to load products')
      } finally {
        if (mounted) setLoading(false)
      }
    }

    loadProducts()
    return () => {
      mounted = false
    }
  }, [])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError(null)

    // Find the selected product for confirmation message
    const selectedProduct = products.find((p) => p.id === formData.productId)
    const operatorLabel = formData.operatorName ? ` for operator ${formData.operatorName}` : ''
    const confirmMessage = `Are you sure you want to print ${formData.quantity} label${formData.quantity > 1 ? 's' : ''} for part ${selectedProduct?.id} - ${selectedProduct?.description}${operatorLabel}?`

    if (!window.confirm(confirmMessage)) {
      return // User cancelled
    }

    setSubmitting(true)
    try {
      await window.api.bulkCreateAndPrint(formData)
      // Reset quantity only; preserve operator name for repeated prints
      setFormData((prev) => ({ ...prev, quantity: 1 }))
    } catch (err) {
      setError(err.message || 'Failed to create entries and print')
    } finally {
      setSubmitting(false)
    }
  }

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  return (
    <div className="grid gap-6">
      <div className="p-6">
        <div className="text-xs uppercase tracking-[0.3em] text-slate-500">Label Printing</div>
        <h1 className="mt-2 text-4xl font-semibold text-slate-900">Print Labels</h1>
        <p className="mt-4 max-w-3xl text-slate-600">
          Select a part number and specify the quantity of labels to print. Labels will be
          automatically created and printed.
        </p>
      </div>

      {loading ? (
        <div className="rounded-[28px] border border-slate-200 bg-white p-8 text-slate-700 shadow-sm">
          Loading products…
        </div>
      ) : error ? (
        <div className="rounded-[28px] border border-rose-200 bg-rose-50 p-6 text-rose-700 shadow-sm">
          {error}
        </div>
      ) : (
        <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Select Part Number
              </label>
              <select
                value={formData.productId}
                onChange={(e) => handleChange('productId', e.target.value)}
                required
                className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              >
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.id} - {product.description} (Qty: {product.quantity})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Number of Labels to Print
              </label>
              <input
                type="number"
                min="1"
                max="1000"
                value={formData.quantity}
                onChange={(e) => handleChange('quantity', parseInt(e.target.value) || 1)}
                required
                className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Operator Name
              </label>
              <input
                type="text"
                value={formData.operatorName}
                onChange={(e) => handleChange('operatorName', e.target.value)}
                placeholder="Enter operator name"
                className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Creating Labels & Printing…' : 'Print Labels'}
            </button>
          </form>
        </div>
      )}

      <div className="rounded-[28px] border border-slate-200 bg-white p-6 text-slate-700 shadow-sm">
        Logged in as <span className="font-semibold text-slate-900">{user?.name || user?.id}</span>{' '}
        ({user.role}). Each label will be created with status &quot;Accepted&quot; and automatically
        assigned to the current shift.
      </div>
    </div>
  )
}

DashboardPage.propTypes = {
  user: PropTypes.shape({
    id: PropTypes.string.isRequired,
    name: PropTypes.string,
    role: PropTypes.string.isRequired
  }).isRequired
}
