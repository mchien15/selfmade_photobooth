import { expect, it } from 'vitest'
import { exportFileName, fitOutputSize } from './export'

it('keeps small sizes and clamps huge ones to canvas limits', () => {
  expect(fitOutputSize({ width: 2400, height: 3600 })).toEqual({ width: 2400, height: 3600 })
  expect(fitOutputSize({ width: 2400, height: 3600 }, { width: 1200, height: 1800 })).toEqual({ width: 1200, height: 1800 })
  const big = fitOutputSize({ width: 6000, height: 9000 })
  expect(Math.max(big.width, big.height)).toBeLessThanOrEqual(4096)
  expect(big.width / big.height).toBeCloseTo(2 / 3, 2)
})

it('names the file with the capture date', () => {
  expect(exportFileName(new Date(2026, 11, 9, 8, 5, 3))).toBe('photobooth-20261209-080503.jpg')
})
