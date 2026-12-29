export default function Spinner({ label = 'Loading...' }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-8" role="status">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-brand" />
      <p className="text-sm text-gray-600">{label}</p>
      <p className="text-xs text-gray-400">The server can take up to a minute to wake up.</p>
    </div>
  )
}
