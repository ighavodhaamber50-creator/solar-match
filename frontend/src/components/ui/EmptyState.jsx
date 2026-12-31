export default function EmptyState({ title, text, children }) {
  return (
    <div className="rounded-xl border border-dashed border-stone-300 bg-surface p-10 text-center">
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {text && <p className="mt-1 text-sm text-stone-500">{text}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}
