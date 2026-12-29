const TONES = {
  green: 'bg-[#E4F3EA] text-[#1E7345]',
  amber: 'bg-[#FCF0D6] text-[#8A5700]',
  blue: 'bg-[#E6ECF5] text-[#34507A]',
  grey: 'bg-[#EEECE8] text-[#5F5C56]',
  red: 'bg-[#FBEAE7] text-brand',
}

export default function Badge({ tone = 'grey', children }) {
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${TONES[tone]}`}>{children}</span>
}
