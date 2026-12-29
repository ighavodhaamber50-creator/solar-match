export default function OrDivider({ text = 'or' }) {
  return (
    <div className="my-5 flex items-center gap-3 text-xs text-stone-500">
      <span className="h-px flex-1 bg-stone-200" />
      {text}
      <span className="h-px flex-1 bg-stone-200" />
    </div>
  )
}
