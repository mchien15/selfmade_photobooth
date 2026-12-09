export const THEMES = ['gift', 'paper', 'pine'] as const
export type Theme = (typeof THEMES)[number]

/** `?theme=` forces one (tests, debugging); otherwise a random one, uniform. */
export function pickTheme(search: string, random = Math.random): Theme {
  const forced = new URLSearchParams(search).get('theme')
  return THEMES.find((t) => t === forced) ?? THEMES[Math.floor(random() * THEMES.length)]
}
