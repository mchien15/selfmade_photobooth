import { createContext, useContext } from 'react'

export const THEMES = ['gift', 'paper', 'pine'] as const
export type Theme = (typeof THEMES)[number]

export const THEME_NAMES: Record<Theme, string> = { gift: 'Đỏ nhung', paper: 'Kem sữa', pine: 'Xanh thông' }

const STORAGE_KEY = 'mai-theme'
const known = (v: unknown) => THEMES.find((t) => t === v)

export function savedTheme(): Theme | undefined {
  try {
    return known(localStorage.getItem(STORAGE_KEY))
  } catch {
    return undefined // storage blocked (private mode): the choice lasts until reload
  }
}

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    /* see savedTheme */
  }
}

/** `?theme=` forces one (tests, debugging); then the saved choice; until a choice is made, a random one, uniform. */
export function pickTheme(search: string, random = Math.random, saved?: Theme): Theme {
  return known(new URLSearchParams(search).get('theme')) ?? saved ?? THEMES[Math.floor(random() * THEMES.length)]
}

/** The theme this visit runs on (set on <html> at load); undefined outside the Noel season. */
export const currentTheme = (): Theme | undefined => known(document.documentElement.dataset.theme)

/** The chosen theme (null outside Noel) and the way to change it. */
export const ThemeContext = createContext<{ theme: Theme | null; setTheme: (t: Theme, from?: HTMLElement) => void }>({ theme: null, setTheme: () => {} })
export const useTheme = () => useContext(ThemeContext)
