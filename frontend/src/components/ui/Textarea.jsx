import { useId } from 'react'

export default function Textarea({ label, error, hint, className = '', ...props }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-stone-700">{label}</label>
      <textarea
        id={id}
        rows={4}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-lg border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 ${error ? 'border-red-500' : 'border-stone-300'}`}
        {...props}
      />
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </div>
  )
}
