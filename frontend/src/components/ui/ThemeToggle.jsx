import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../../context/theme-context'

// The light and dark mode switch. `className` sets the colours for where it is placed.
export default function ThemeToggle({ className = 'text-stone-600 hover:bg-stone-100' }) {
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${className}`}
    >
      {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  )
}
