import { useEffect } from 'react'

// Sets the browser tab title, for example "Sunbridge Energy | Solar Match".
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | Solar Match` : 'Solar Match'
  }, [title])
}
