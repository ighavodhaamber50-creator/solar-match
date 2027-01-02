import { Sun } from 'lucide-react'

// onDark: use white text, for navy backgrounds.
export default function Logo({ onDark = false }) {
  return (
    <span className="flex items-center gap-2">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-on-brand">
        <Sun size={20} strokeWidth={2.5} aria-hidden="true" />
      </span>
      <span className={`text-lg font-extrabold ${onDark ? 'text-white' : 'text-ink'}`}>Solar Match</span>
    </span>
  )
}
