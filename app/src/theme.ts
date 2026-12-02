import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

/** Light by default; the reader's choice is remembered in localStorage. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('theme') === 'dark' ? 'dark' : 'light'))
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])
  return [theme, () => setTheme((t) => (t === 'light' ? 'dark' : 'light'))] as const
}
