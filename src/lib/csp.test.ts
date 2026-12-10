import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('CSP script hashes', () => {
  it('every inline script in index.html is allowed by hash in _headers', () => {
    const html = readFileSync('index.html', 'utf8')
    const headers = readFileSync('public/_headers', 'utf8')
    const bodies = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1])
    expect(bodies.length).toBeGreaterThan(0)
    for (const body of bodies) {
      expect(headers).toContain(`'sha256-${createHash('sha256').update(body).digest('base64')}'`)
    }
  })
})
