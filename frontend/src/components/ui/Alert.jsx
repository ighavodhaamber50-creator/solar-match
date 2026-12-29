const STYLES = {
  error: 'border-red-200 bg-red-50 text-red-700',
  success: 'border-green-200 bg-green-50 text-green-800',
  info: 'border-amber-200 bg-amber-50 text-amber-800',
}

export default function Alert({ variant = 'error', children }) {
  return (
    <div role={variant === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-3 py-2 text-sm ${STYLES[variant]}`}>
      {children}
    </div>
  )
}
