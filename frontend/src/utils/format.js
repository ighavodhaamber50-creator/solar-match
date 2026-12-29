// Money is whole naira as integers (2400000 means 2,400,000 naira).
const naira = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
})
const plain = new Intl.NumberFormat('en-NG')

export const formatNaira = (amount) => (amount == null ? '-' : naira.format(amount))

// For other whole numbers, such as 3500 VA or 7200 Wh.
export const formatNumber = (value) => (value == null ? '-' : plain.format(value))

export const formatDate = (isoString) =>
  isoString
    ? new Date(isoString).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
    : '-'
