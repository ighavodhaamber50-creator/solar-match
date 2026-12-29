// Stand-in for pages we have not built yet.
export default function Placeholder({ title, note = 'This page is built in a later step.' }) {
  return (
    <div className="mx-auto max-w-3xl p-6 md:p-10">
      <h1 className="text-2xl font-semibold text-ink">{title}</h1>
      <p className="mt-2 text-sm text-gray-500">{note}</p>
    </div>
  )
}
