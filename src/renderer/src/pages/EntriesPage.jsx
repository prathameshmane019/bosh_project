import { useEffect, useState, useCallback } from 'react'
import { Printer, X, Check, Settings, ChevronDown, Download, FileText } from 'lucide-react'
import QRCode from 'qrcode'

// ─────────────────────────────────────────────────────────────────────────────
// Default print settings
// ─────────────────────────────────────────────────────────────────────────────
const DEFAULT_PRINT_SETTINGS = {
  cols: 2,
  pageSize: 'A4',          // 'A4' | 'Letter'
  orientation: 'portrait', // 'portrait' | 'landscape'
  marginMm: 8,
  gapMm: 3,
  showDate: true,
  showQty: true,
  showPartNo: true,
  showPartDesc: true,
  showOperator: true,
  showStatus: true,
  qrSizeMm: 28,
  fontSize: 2.6,           // mm
}

const SETTINGS_KEY = 'printSettings'

function loadPrintSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    return raw ? { ...DEFAULT_PRINT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_PRINT_SETTINGS
  } catch { return DEFAULT_PRINT_SETTINGS }
}

function savePrintSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch { /* ignore */ }
}

// ─────────────────────────────────────────────────────────────────────────────
// Status styles
// ─────────────────────────────────────────────────────────────────────────────
const statusStyles = {
  IN_PROGRESS: 'bg-sky-100 text-sky-800',
  ACCEPTED:    'bg-emerald-100 text-emerald-800',
  REJECTED:    'bg-rose-100 text-rose-800',
}

function normalizeStatus(value) {
  return String(value || '').toUpperCase().replace(/\s+/g, '_')
}

// ─────────────────────────────────────────────────────────────────────────────
// QR helpers
// ─────────────────────────────────────────────────────────────────────────────
async function generateQRDataURL(text, size = 200) {
  try {
    return await QRCode.toDataURL(text, {
      errorCorrectionLevel: 'L',
      type: 'image/png',
      width: size,
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    })
  } catch (err) {
    console.error('QR generation error:', err)
    return null
  }
}

async function buildQRCache(entries) {
  const cache = {}
  await Promise.all(
    entries.map(async (entry) => {
      const id = entry.entryId || ''
      if (id && !cache[id]) {
        cache[id] = await generateQRDataURL(id, 200)
      }
    })
  )
  return cache
}

// ─────────────────────────────────────────────────────────────────────────────
// Build print HTML
// FIX 1: Cards are now height:auto (fit-content) — no more fixed cardH.
// FIX 2: QR column uses align-items:flex-start so it pins to the top,
//         matching the text block on the left.
// ─────────────────────────────────────────────────────────────────────────────
function buildPrintHTML(entries, settings, qrCache) {
  const {
    cols, pageSize, orientation, marginMm, gapMm,
    showDate, showQty, showPartNo, showPartDesc, showOperator, showStatus,
    qrSizeMm, fontSize,
  } = settings

  const rawDims = {
    A4:     { w: 210, h: 297 },
    Letter: { w: 215.9, h: 279.4 },
  }
  const raw = rawDims[pageSize] || rawDims.A4
  const pw = (orientation === 'landscape' ? raw.h : raw.w) - marginMm * 2
  // ph is still used for the grid row sizing hint (max-height per row), optional
  const ph = (orientation === 'landscape' ? raw.w : raw.h) - marginMm * 2

  const cardW = Math.floor((pw - (cols - 1) * gapMm) / cols)
  const qrColW = qrSizeMm + 4

  // FIX 1: No height on the card — it sizes to its content
  const buildCard = (entry) => {
    const id = entry.entryId || ''
    const qrSrc = qrCache[id] || ''
    const fields = []
    if (showDate)     fields.push(`<div><b>Date:</b> ${entry.dateStr}</div>`)
    if (showQty)      fields.push(`<div><b>Qty:</b> ${entry.quantity}</div>`)
    if (showPartNo)   fields.push(`<div><b>Part No:</b> ${entry.product?.code || entry.productId}</div>`)
    if (showPartDesc) fields.push(`<div><b>Part Desc:</b> ${entry.product?.name || ''}</div>`)
    if (showOperator) fields.push(`<div><b>Operator:</b> ${entry.operator?.name || ''}</div>`)
    if (showStatus)   fields.push(`<div class="status">${normalizeStatus(entry.status).replace(/_/g, ' ')}</div>`)

    return `
      <div class="card" style="width:${cardW}mm;">
        <div class="left" style="font-size:${fontSize}mm;">
          ${fields.join('')}
        </div>
        <div class="right" style="width:${qrColW}mm;">
          ${qrSrc
            ? `<img src="${qrSrc}" style="width:${qrSizeMm}mm;height:${qrSizeMm}mm;" />`
            : `<div class="qr-empty">—</div>`}
        </div>
      </div>`
  }

  const gridStyle = `
    display:grid;
    grid-template-columns:repeat(${cols},${cardW}mm);
    gap:${gapMm}mm;
  `

  const pages = `<div class="grid" style="${gridStyle}">${entries.map(buildCard).join('')}</div>`

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<title>Production Entries</title>
<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
@page{
  size:${pageSize} ${orientation};
  margin:${marginMm}mm;
}
body{margin:0;padding:0;font-family:monospace;}
.grid{width:fit-content;}
.card{
  border:1px solid #000;
  display:flex;
  flex-direction:row;
  padding:2mm;
  gap:2mm;
  overflow:hidden;
  page-break-inside: avoid;
  break-inside: avoid;
}
.left{flex:1;line-height:1.6;overflow:hidden;}
/* FIX 2: align-items:flex-start pins QR to the top, matching the text */
.right{
  display:flex;
  align-items:flex-start;
  justify-content:center;
  flex-shrink:0;
}
.status{font-weight:bold;margin-top:1.5mm;}
.qr-empty{font-size:3mm;color:#999;}
@media print{body{margin:0;padding:0;}}
</style>
</head>
<body>${pages}</body>
</html>`
}

// ─────────────────────────────────────────────────────────────────────────────
// Print trigger
// ─────────────────────────────────────────────────────────────────────────────
function triggerPrint(html) {
  if (window.api?.printHTML) { window.api.printHTML(html); return }
  if (window.electronAPI?.print) { window.electronAPI.print(html); return }

  const win = window.open('', '_blank', 'width=950,height=720,scrollbars=yes')
  if (!win) { alert('Pop-up was blocked. Please allow pop-ups for this app.'); return }
  win.document.open()
  win.document.write(html)
  win.document.close()

  const waitAndPrint = () => {
    const imgs = Array.from(win.document.images)
    if (!imgs.length) { setTimeout(() => win.print(), 150); return }
    let pending = imgs.length
    const done = () => { if (--pending <= 0) setTimeout(() => win.print(), 80) }
    imgs.forEach(img => {
      if (img.complete) done()
      else { img.onload = done; img.onerror = done }
    })
  }
  if (win.document.readyState === 'complete') waitAndPrint()
  else win.onload = waitAndPrint
}

// ─────────────────────────────────────────────────────────────────────────────
// Export utilities
// ─────────────────────────────────────────────────────────────────────────────
function downloadFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime })
  const url  = URL.createObjectURL(blob)
  const a    = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function exportCSV(entries) {
  const headers = ['Entry ID', 'Date', 'Product Code', 'Product Name', 'Operator', 'Shift', 'Quantity', 'Status']
  const escapeText = v => `"${String(v ?? '').replace(/"/g, '""')}"`
  // Prefix large numeric IDs with = to force Excel to treat as text, e.g. ="123456789012345678"
  const escapeId = v => `="${String(v ?? '').replace(/"/g, '""')}"`
  const rows = entries.map(e => [
    escapeId(e.entryId),
    escapeText(e.dateStr),
    escapeText(e.product?.code  || e.productId),
    escapeText(e.product?.name  || ''),
    escapeText(e.operator?.name || e.operatorId),
    escapeText(e.shift?.label   || e.shiftNo),
    escapeText(e.quantity),
    escapeText(normalizeStatus(e.status).replace(/_/g, ' ')),
  ].join(','))
  const csv = [headers.map(escapeText).join(','), ...rows].join('\r\n')
  const ts  = new Date().toISOString().slice(0, 10)
  downloadFile(csv, `entries-${ts}.csv`, 'text/csv;charset=utf-8;')
}

// ─────────────────────────────────────────────────────────────────────────────
// FIX 3: Inline Print Settings Modal
// Self-contained — reads/writes localStorage directly, no onNavigate needed.
// ─────────────────────────────────────────────────────────────────────────────
function PrintSettingsModal({ onClose, onSave }) {
  const [s, setS] = useState(loadPrintSettings)

  const field = (key, label, type = 'number', extra = {}) => (
    <label className="space-y-1.5 text-sm text-slate-700">
      <span>{label}</span>
      <input
        type={type}
        value={s[key]}
        onChange={e => setS(prev => ({
          ...prev,
          [key]: type === 'number' ? Number(e.target.value) : e.target.value,
        }))}
        className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-slate-900 outline-none"
        {...extra}
      />
    </label>
  )

  const handleSave = () => {
    savePrintSettings(s)
    onSave(s)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-[32px] bg-white shadow-2xl flex flex-col max-h-[90vh]">

        {/* ── Header ── */}
        <div className="flex items-start justify-between px-8 pt-7 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Print settings</h2>
            <p className="mt-0.5 text-sm text-slate-500">Configure layout and card content.</p>
          </div>
          <button onClick={onClose}
            className="ml-4 mt-0.5 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* ── Scrollable body ── */}
        <div className="overflow-y-auto px-8 py-6 space-y-7">

          {/* Page */}
          <section>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">Page</p>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 text-sm text-slate-700">
                <span>Size</span>
                <select value={s.pageSize}
                  onChange={e => setS(prev => ({ ...prev, pageSize: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-400">
                  <option value="A4">A4</option>
                  <option value="Letter">Letter</option>
                </select>
              </label>
              <label className="space-y-1.5 text-sm text-slate-700">
                <span>Orientation</span>
                <select value={s.orientation}
                  onChange={e => setS(prev => ({ ...prev, orientation: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-400">
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </label>
            </div>
          </section>

          {/* Layout */}
          <section>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">Layout</p>
            <div className="grid grid-cols-3 gap-3">
              {field('cols',     'Columns',     'number', { min: 1, max: 6 })}
              {field('marginMm', 'Margin (mm)', 'number', { min: 0, max: 30 })}
              {field('gapMm',    'Gap (mm)',    'number', { min: 0, max: 20 })}
            </div>
          </section>

          {/* Card content */}
          <section>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">Card content</p>
            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
              {[
                ['showDate',     'Date'],
                ['showQty',      'Quantity'],
                ['showPartNo',   'Part No'],
                ['showPartDesc', 'Part Description'],
                ['showOperator', 'Operator'],
                ['showStatus',   'Status'],
              ].map(([key, label]) => (
                <div key={key} className="flex items-center justify-between px-4 py-3 bg-white hover:bg-slate-50 transition-colors">
                  <span className="text-sm text-slate-700">{label}</span>
                  <div
                    onClick={() => setS(prev => ({ ...prev, [key]: !prev[key] }))}
                    className={`relative w-9 h-5 rounded-full cursor-pointer transition-colors flex-shrink-0 ${s[key] ? 'bg-slate-900' : 'bg-slate-200'}`}
                  >
                    <div className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${s[key] ? 'translate-x-4' : ''}`} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Typography & QR */}
          <section>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">Typography & QR</p>
            <div className="grid grid-cols-2 gap-3">
              {field('fontSize', 'Font size (mm)', 'number', { min: 1.5, max: 6, step: 0.1 })}
              {field('qrSizeMm', 'QR size (mm)',   'number', { min: 10,  max: 60 })}
            </div>
          </section>

        </div>

        {/* ── Footer ── */}
        <div className="flex items-center justify-end gap-3 px-8 py-5 border-t border-slate-100">
          <button onClick={onClose}
            className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button onClick={handleSave}
            className="flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors">
            <Check size={13} />
            Save settings
          </button>
        </div>

      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────
export default function EntriesPage({ user, onNavigate }) {
  const [entries, setEntries]           = useState([])
  const [products, setProducts]         = useState([])
  const [shifts, setShifts]             = useState([])
  const [users, setUsers]               = useState([])
  const [loading, setLoading]           = useState(true)
  const [error, setError]               = useState(null)
  const [formOpen, setFormOpen]         = useState(false)
  const [formMode, setFormMode]         = useState('create')
  const [saving, setSaving]             = useState(false)
  const [printOpen, setPrintOpen]       = useState(false)
  const [selectedForPrint, setSelected] = useState([])
  const [printing, setPrinting]         = useState(false)
  const [printSettings, setPrintSettings] = useState(loadPrintSettings)
  // FIX 3: local settings modal state — no onNavigate needed
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [exportOpen, setExportOpen]     = useState(false)

  const [filters, setFilters] = useState({
    productId: '',
    dateStr: new Date().toISOString().slice(0, 10),
    shiftNo: '',
  })
  const [formData, setFormData] = useState({
    entryId: '', productId: '', shiftNo: '', quantity: 1,
    dateStr: new Date().toISOString().slice(0, 10),
    status: 'ACCEPTED', operatorId: '',
  })

  const canEditProducts = user?.role === 'ADMIN'
  const canViewUsers    = user?.role === 'ADMIN'
  const statusOptions   = ['IN_PROGRESS', 'ACCEPTED', 'REJECTED']

  // Reload settings when print modal opens
  useEffect(() => {
    if (printOpen) setPrintSettings(loadPrintSettings())
  }, [printOpen])

  // ── Load ────────────────────────────────────────────────────────────────────
  const loadPage = async () => {
    setLoading(true); setError(null)
    try {
      const [entryData, productsData, shiftsData] = await Promise.all([
        window.api.getEntries(), window.api.getProducts(), window.api.getShiftDefs(),
      ])
      setEntries(entryData); setProducts(productsData); setShifts(shiftsData)
      if (canViewUsers) setUsers(await window.api.getUsers())
    } catch (err) {
      setError(err.message || 'Failed to load entries data')
    } finally { setLoading(false) }
  }
  useEffect(() => { loadPage() }, [])

  const getCurrentShift = () => {
    const h = new Date().getHours()
    return shifts.find(s => s.startHour < s.endHour
      ? h >= s.startHour && h < s.endHour
      : h >= s.startHour || h < s.endHour)?.shiftNo || 1
  }

  const isPageReady = !loading && products.length > 0 && shifts.length > 0

  // ── Form ────────────────────────────────────────────────────────────────────
  const startCreate = () => {
    if (!isPageReady) return
    setFormMode('create')
    setFormData({
      entryId: '', productId: products[0]?.id || '',
      shiftNo: String(getCurrentShift()), quantity: 1,
      dateStr: new Date().toISOString().slice(0, 10),
      status: 'ACCEPTED',
      operatorId: canViewUsers ? users[0]?.id || user?.id || '' : user?.id || '',
    })
    setFormOpen(true)
  }

  const startEdit = (entry) => {
    setFormMode('edit')
    setFormData({
      entryId: entry.entryId, productId: entry.productId,
      shiftNo: String(entry.shiftNo), quantity: entry.quantity,
      dateStr: entry.dateStr, status: normalizeStatus(entry.status),
      operatorId: entry.operator?.id || user?.id,
    })
    setFormOpen(true)
  }

  const handleDelete = async (entryId) => {
    if (!window.confirm('Delete this entry?')) return
    try {
      await window.api.deleteEntry(entryId)
      setEntries(entries.filter(e => e.entryId !== entryId))
    } catch (err) { setError(err.message || 'Unable to delete entry') }
  }

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true); setError(null)
    try {
      if (formMode === 'create') {
        const created = await window.api.createEntry({
          productId: formData.productId, shiftNo: Number(formData.shiftNo),
          quantity: Number(formData.quantity), dateStr: formData.dateStr,
          status: normalizeStatus(formData.status),
          operatorId: canViewUsers ? formData.operatorId : user.id,
        })
        setEntries([created, ...entries])
      } else {
        const updated = await window.api.updateEntry(formData.entryId, {
          shiftNo: Number(formData.shiftNo), quantity: Number(formData.quantity),
          status: normalizeStatus(formData.status), dateStr: formData.dateStr,
          ...(canEditProducts ? { productId: formData.productId, operatorId: formData.operatorId } : {}),
        })
        setEntries(entries.map(e => e.entryId === updated.entryId ? updated : e))
      }
      setFormOpen(false)
    } catch (err) { setError(err.message || 'Failed to save entry') }
    finally { setSaving(false) }
  }

  const editableEntry = (entry) => user?.role === 'ADMIN' || entry.operator?.id === user?.id

  // ── Filter ──────────────────────────────────────────────────────────────────
  const filteredEntries = entries.filter(e => {
    if (filters.productId && e.productId !== filters.productId) return false
    if (filters.dateStr && e.dateStr !== filters.dateStr) return false
    if (filters.shiftNo && e.shiftNo !== Number(filters.shiftNo)) return false
    return true
  })

  // ── Print ───────────────────────────────────────────────────────────────────
  const toggleSelect = (id) =>
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  const allSelected =
    filteredEntries.length > 0 &&
    filteredEntries.every(e => selectedForPrint.includes(e.entryId))

  const entriesToPrint = entries.filter(e => selectedForPrint.includes(e.entryId))

  const handlePrint = useCallback(async () => {
    const settings = loadPrintSettings()
    if (!entriesToPrint.length) return
    setPrinting(true)
    try {
      const qrCache = await buildQRCache(entriesToPrint)
      const html = buildPrintHTML(entriesToPrint, settings, qrCache)
      triggerPrint(html)
    } catch (err) {
      console.error('Print failed:', err)
      setError('Failed to generate print preview.')
    } finally {
      setPrinting(false)
      setPrintOpen(false)
    }
  }, [entriesToPrint])

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="grid gap-6">
      {/* Page header */}
      <div className="p-6">
        <p className="text-xs uppercase tracking-[0.3em] text-slate-500">Entries</p>
        <h1 className="text-4xl font-semibold text-slate-900">Production entries</h1>
        <p className="mt-2 max-w-3xl text-slate-600">
          Create, update, and delete entries with filtering and printing.
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-sm font-semibold text-slate-900">Filters</h3>
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500">Product</label>
            <select value={filters.productId}
              onChange={e => setFilters({...filters, productId: e.target.value})}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none">
              <option value="">All Products</option>
              {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500">Date</label>
            <input type="date" value={filters.dateStr}
              onChange={e => setFilters({...filters, dateStr: e.target.value})}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500">Shift</label>
            <select value={filters.shiftNo}
              onChange={e => setFilters({...filters, shiftNo: e.target.value})}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none">
              <option value="">All Shifts</option>
              {shifts.map(s => <option key={s.shiftNo} value={s.shiftNo}>{s.label}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500">&nbsp;</label>
            <button onClick={() => setFilters({ productId:'', dateStr:new Date().toISOString().slice(0,10), shiftNo:'' })}
              className="w-full rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200">
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Actions bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          {user?.role === 'ADMIN'
            ? 'Admin can manage all entries.'
            : 'Operators can create and manage only their own entries.'}
        </div>
        {/* FIX 3: opens inline modal instead of navigating away */}
        <button type="button"
          onClick={() => setSettingsOpen(true)}
          className="flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition">
          <Settings size={14} />
          Print settings
        </button>

        {/* Export — admin only */}
        {canEditProducts && (
        <div className="relative">
          <button type="button"
            onClick={() => setExportOpen(o => !o)}
            disabled={entries.length === 0}
            className={`flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium transition ${
              entries.length > 0
                ? 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                : 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed'}`}>
            <Download size={14} />
            Export
            <ChevronDown size={12} className={`transition-transform ${exportOpen ? 'rotate-180' : ''}`} />
          </button>
          {exportOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setExportOpen(false)} />
              <div className="absolute right-0 z-40 mt-2 w-52 rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-100">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {filteredEntries.length} of {entries.length} entries
                  </p>
                </div>
                <button
                  onClick={() => { exportCSV(filteredEntries); setExportOpen(false) }}
                  className="flex w-full items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-slate-50 transition-colors">
                  <FileText size={15} className="text-slate-400 flex-shrink-0" />
                  <div className="text-left">
                    <p className="font-medium">Export filtered</p>
                    <p className="text-xs text-slate-400">{filteredEntries.length} rows · CSV</p>
                  </div>
                </button>
                <button
                  onClick={() => { exportCSV(entries); setExportOpen(false) }}
                  className="flex w-full items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-slate-50 transition-colors border-t border-slate-100">
                  <FileText size={15} className="text-slate-400 flex-shrink-0" />
                  <div className="text-left">
                    <p className="font-medium">Export all</p>
                    <p className="text-xs text-slate-400">{entries.length} rows · CSV</p>
                  </div>
                </button>
              </div>
            </>
          )}
        </div>
        )}

        <button type="button" onClick={startCreate} disabled={!isPageReady}
          className={`rounded-full px-5 py-2.5 text-sm font-semibold text-white transition ${
            isPageReady ? 'bg-slate-900 hover:bg-slate-800' : 'bg-slate-300 cursor-not-allowed'}`}>
          New entry
        </button>
        <button type="button" onClick={() => setPrintOpen(true)}
          disabled={selectedForPrint.length === 0}
          className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition ${
            selectedForPrint.length > 0
              ? 'bg-blue-600 text-white hover:bg-blue-700'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}>
          <Printer size={14} />
          Print
          {selectedForPrint.length > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white/25 px-1.5 text-xs font-bold">
              {selectedForPrint.length}
            </span>
          )}
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <div className="rounded-[28px] border border-slate-200 bg-white p-8 text-center text-slate-500 shadow-sm">
          Loading entries…
        </div>
      ) : error ? (
        <div className="rounded-[28px] border border-rose-200 bg-rose-50 p-6 text-rose-700 shadow-sm">{error}</div>
      ) : (
        <div className="overflow-x-auto rounded-[28px] border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-sm text-slate-700">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
              <tr>
                <th className="px-4 py-4 text-left">
                  <input type="checkbox" checked={allSelected}
                    onChange={e => setSelected(e.target.checked ? filteredEntries.map(e => e.entryId) : [])}
                    className="rounded" />
                </th>
                <th className="px-4 py-4 text-left">Entry ID</th>
                <th className="px-4 py-4 text-left">Product</th>
                <th className="px-4 py-4 text-left">Operator</th>
                <th className="px-4 py-4 text-left">Shift</th>
                <th className="px-4 py-4 text-right">Qty</th>
                <th className="px-4 py-4 text-left">Status</th>
                <th className="px-4 py-4 text-left">Date</th>
                <th className="px-4 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredEntries.map(entry => {
                const status = normalizeStatus(entry.status)
                const sel = selectedForPrint.includes(entry.entryId)
                return (
                  <tr key={entry.entryId}
                    className={`transition-colors hover:bg-slate-50 ${sel ? 'bg-blue-50/40' : ''}`}>
                    <td className="px-4 py-4">
                      <input type="checkbox" checked={sel}
                        onChange={() => toggleSelect(entry.entryId)} className="rounded" />
                    </td>
                    <td className="px-4 py-4 font-mono font-semibold tracking-wide text-slate-900">
                      {entry.entryId}
                    </td>
                    <td className="px-4 py-4">{entry.product?.name || entry.productId}</td>
                    <td className="px-4 py-4">{entry.operator?.name || entry.operatorId}</td>
                    <td className="px-4 py-4">{entry.shift?.label || entry.shiftNo}</td>
                    <td className="px-4 py-4 text-right tabular-nums">{entry.quantity}</td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[status] || 'bg-slate-100 text-slate-700'}`}>
                        {status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-4 tabular-nums">{entry.dateStr}</td>
                    <td className="px-4 py-4 text-right">
                      {editableEntry(entry) ? (
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => startEdit(entry)}
                            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100">
                            Edit
                          </button>
                          <button type="button" onClick={() => handleDelete(entry.entryId)}
                            className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100">
                            Delete
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {filteredEntries.length === 0 && (
            <div className="px-4 py-10 text-center text-slate-400 text-sm">
              No entries match the current filters
            </div>
          )}
        </div>
      )}

      {/* ── Create/Edit Modal ───────────────────────────────────────────────── */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-[32px] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-2xl font-semibold text-slate-900">
                  {formMode === 'create' ? 'New entry' : 'Edit entry'}
                </h2>
                <p className="text-sm text-slate-500">Fill the entry details and save.</p>
              </div>
              <button onClick={() => setFormOpen(false)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 grid gap-4 md:grid-cols-2">
              {formMode === 'edit' && (
                <label className="space-y-2 text-sm text-slate-700 md:col-span-2">
                  <span>Entry ID</span>
                  <input type="text" value={formData.entryId} disabled
                    className="w-full rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3 font-mono text-slate-500 outline-none" />
                </label>
              )}
              <label className="space-y-2 text-sm text-slate-700">
                <span>Product *</span>
                <select value={formData.productId}
                  onChange={e => setFormData({...formData, productId: e.target.value})}
                  required disabled={!products.length || (formMode === 'edit' && !canEditProducts)}
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none disabled:bg-slate-100">
                  {products.length === 0
                    ? <option value="">No products</option>
                    : products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <label className="space-y-2 text-sm text-slate-700">
                <span>Shift *</span>
                <select value={formData.shiftNo}
                  onChange={e => setFormData({...formData, shiftNo: e.target.value})}
                  required disabled={!shifts.length}
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none disabled:bg-slate-100">
                  {shifts.length === 0
                    ? <option value="">No shifts</option>
                    : shifts.map(s => <option key={s.shiftNo} value={s.shiftNo}>{s.label}</option>)}
                </select>
              </label>
              <label className="space-y-2 text-sm text-slate-700">
                <span>Date *</span>
                <input type="date" value={formData.dateStr}
                  onChange={e => setFormData({...formData, dateStr: e.target.value})}
                  required className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none" />
              </label>
              <label className="space-y-2 text-sm text-slate-700">
                <span>Quantity *</span>
                <input type="number" min="1" value={formData.quantity}
                  onChange={e => setFormData({...formData, quantity: e.target.value})}
                  required className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none" />
              </label>
              {canViewUsers && (
                <label className="space-y-2 text-sm text-slate-700 md:col-span-2">
                  <span>Operator</span>
                  <select value={formData.operatorId}
                    onChange={e => setFormData({...formData, operatorId: e.target.value})}
                    className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none">
                    {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
                  </select>
                </label>
              )}
              <label className="space-y-2 text-sm text-slate-700 md:col-span-2">
                <span>Status</span>
                <select value={formData.status}
                  onChange={e => setFormData({...formData, status: e.target.value})}
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-slate-900 outline-none">
                  {statusOptions.map(s => <option key={s} value={s}>{s.replace(/_/g,' ')}</option>)}
                </select>
              </label>
              {error && (
                <div className="md:col-span-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                  {error}
                </div>
              )}
              <div className="md:col-span-2 flex justify-end gap-3">
                <button type="button" onClick={() => setFormOpen(false)}
                  className="rounded-full border border-slate-300 bg-slate-100 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-200">
                  Cancel
                </button>
                <button type="submit" disabled={saving}
                  className="rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">
                  {saving ? 'Saving…' : 'Save entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Print Confirm Modal ─────────────────────────────────────────────── */}
      {printOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-[32px] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-2xl font-semibold text-slate-900">Confirm print</h2>
                <p className="text-sm text-slate-500">
                  {entriesToPrint.length} {entriesToPrint.length === 1 ? 'entry' : 'entries'} selected
                </p>
              </div>
              <button onClick={() => setPrintOpen(false)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 transition-colors">
                <X size={18} />
              </button>
            </div>

            {/* Settings summary */}
            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Current print settings</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-slate-700">
                <span className="text-slate-500">Layout</span>
                <span className="font-medium">{printSettings.cols} cols</span>
                <span className="text-slate-500">Page</span>
                <span className="font-medium">{printSettings.pageSize}</span>
                <span className="text-slate-500">Orientation</span>
                <span className="font-medium capitalize">{printSettings.orientation}</span>
                <span className="text-slate-500">QR size</span>
                <span className="font-medium">{printSettings.qrSizeMm} mm</span>
              </div>
              {/* FIX 3: opens inline settings modal */}
              <button
                onClick={() => { setPrintOpen(false); setSettingsOpen(true) }}
                className="mt-2 flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-800 transition-colors">
                <Settings size={12} />
                Change settings
              </button>
            </div>

            <div className="mt-5 flex justify-end gap-3">
              <button onClick={() => setPrintOpen(false)}
                className="rounded-full border border-slate-300 bg-slate-100 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-200">
                Cancel
              </button>
              <button onClick={handlePrint} disabled={printing}
                className="flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors">
                <Printer size={14} />
                {printing ? 'Preparing…' : 'Print'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── FIX 3: Inline Print Settings Modal ─────────────────────────────── */}
      {settingsOpen && (
        <PrintSettingsModal
          onClose={() => setSettingsOpen(false)}
          onSave={(newSettings) => setPrintSettings(newSettings)}
        />
      )}
    </div>
  )
}