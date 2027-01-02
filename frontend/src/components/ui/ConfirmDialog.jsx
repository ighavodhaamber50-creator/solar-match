import { useEffect } from 'react'
import Alert from './Alert'
import Button from './Button'

// A pop-up that asks "are you sure?". Escape or clicking outside cancels.
export default function ConfirmDialog({ title, children, confirmLabel, busy, error, onConfirm, onCancel }) {
  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && !busy && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !busy && onCancel()}>
      <div role="dialog" aria-modal="true" aria-labelledby="dialog-title" className="w-full max-w-md rounded-xl bg-surface p-6" onClick={(e) => e.stopPropagation()}>
        <h2 id="dialog-title" className="text-lg font-semibold text-ink">{title}</h2>
        <div className="mt-2 space-y-2 text-sm text-stone-600">{children}</div>
        {error && <div className="mt-4"><Alert>{error}</Alert></div>}
        <div className="mt-6 flex gap-3">
          <Button variant="outline" onClick={onCancel} disabled={busy} autoFocus>Cancel</Button>
          <Button onClick={onConfirm} loading={busy}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  )
}
