const TONES = {
  green: 'bg-tone-green-bg text-tone-green-fg',
  amber: 'bg-tone-amber-bg text-tone-amber-fg',
  blue: 'bg-tone-blue-bg text-tone-blue-fg',
  grey: 'bg-tone-grey-bg text-tone-grey-fg',
  red: 'bg-tone-red-bg text-tone-red-fg',
}

export default function Badge({ tone = 'grey', children }) {
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${TONES[tone]}`}>{children}</span>
}
