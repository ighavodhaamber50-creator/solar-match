// Quotation helpers for the installer pages.
// A quotation stops being acceptable at the end of its valid_until day.
export const isExpired = (q) => q.status === 'submitted' && new Date(`${q.valid_until}T23:59:59`) < new Date()

// Words and colour for a quotation's status, as the installer sees it.
export function quotationStatus(q) {
  if (q.status === 'accepted') return { tone: 'green', label: 'Accepted' }
  if (q.status === 'rejected') return { tone: 'grey', label: 'Not chosen' }
  if (isExpired(q)) return { tone: 'grey', label: 'Expired' }
  return { tone: 'amber', label: 'Awaiting customer decision' }
}

// Today as YYYY-MM-DD in the person's own timezone, for the date picker's minimum.
export const todayString = () => new Date().toLocaleDateString('en-CA')
