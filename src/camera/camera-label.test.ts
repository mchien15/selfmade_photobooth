import { describe, expect, it } from 'vitest'
import { shortCameraLabel } from './camera-label'

describe('shortCameraLabel', () => {
  it.each([
    ['MacBook Pro Camera', 'MacBook Pro'],
    ['iPhone của X camera', 'iPhone của X'],
    ['FaceTime HD Camera (05ac:8514)', 'FaceTime HD'],
    ['Built-in Camera', 'Camera'],
    ['MacBook Pro Camera (Built-in)', 'MacBook Pro'],
    ['Logitech C920', 'Logitech C920'],
    ['', ''],
  ])('%s -> %s', (label, short) => {
    expect(shortCameraLabel(label)).toBe(short)
  })
})
