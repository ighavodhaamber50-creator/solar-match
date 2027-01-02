// Works with the API's { next, previous } fields, so it does not need to know the page size.
export default function Pagination({ data, page, onPageChange }) {
  if (!data || (!data.next && !data.previous)) return null
  const button = 'rounded-lg border border-stone-300 bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40'
  return (
    <nav aria-label="Pagination" className="mt-8 flex items-center justify-between">
      <button className={button} disabled={!data.previous} onClick={() => onPageChange(page - 1)}>Previous</button>
      <span className="text-sm text-stone-500">Page {page}</span>
      <button className={button} disabled={!data.next} onClick={() => onPageChange(page + 1)}>Next</button>
    </nav>
  )
}
