import { useState } from 'react'
import { Star } from 'lucide-react'

const WORDS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent']

// Click a star to choose 1 to 5. Works with the keyboard too (Tab, then Space or Enter).
export default function StarPicker({ value, onChange }) {
  const [hover, setHover] = useState(0)
  const shown = hover || value
  return (
    <div>
      <div role="radiogroup" aria-label="Rating" className="flex gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n === 1 ? '' : 's'}`}
            onClick={() => onChange(n)} onMouseEnter={() => setHover(n)} className="rounded p-1 focus:outline-none focus:ring-2 focus:ring-brand/40">
            <Star size={32} className={n <= shown ? 'fill-amber-400 text-amber-400' : 'text-stone-300'} />
          </button>
        ))}
      </div>
      <p className="mt-1 h-5 text-sm text-stone-500">{shown ? `${shown} of 5: ${WORDS[shown - 1]}` : 'Choose a rating'}</p>
    </div>
  )
}
