import { createContext, useContext } from 'react'

export const ThemeContext = createContext(null)

// const { theme, toggle } = useTheme()   theme is "light" or "dark"
export function useTheme() {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>')
  return value
}
