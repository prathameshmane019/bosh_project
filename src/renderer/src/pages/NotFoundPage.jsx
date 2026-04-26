export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-3xl items-center justify-center px-4 py-10">
      <div className="w-full rounded-[28px] border border-slate-200 bg-white p-10 text-center shadow-sm">
        <h1 className="text-4xl font-semibold text-slate-900">Page not found</h1>
        <p className="mt-3 max-w-xl text-slate-600">The page you are looking for does not exist.</p>
      </div>
    </div>
  )
}
