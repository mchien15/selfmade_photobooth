import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const html = readFileSync('index.html', 'utf8')
const meta = (key: string) => html.match(new RegExp(`<meta\\s+(?:property|name)="${key}"\\s+content="([^"]*)"`))?.[1]

test('index.html has link-preview tags and a real absolute og:image', () => {
  for (const k of ['og:title', 'og:url', 'og:type', 'og:locale', 'og:image:alt', 'twitter:card', 'theme-color']) expect(meta(k), k).toBeTruthy()
  for (const k of ['og:description', 'description', 'og:site_name']) expect(meta(k), k).toBeUndefined() // card shows image + title only
  expect(meta('og:image:width')).toBe('1200')
  expect(meta('og:image:height')).toBe('630')
  const image = new URL(meta('og:image')!)
  expect(image.protocol).toBe('https:')
  expect(existsSync(`public${image.pathname}`)).toBe(true)
})
