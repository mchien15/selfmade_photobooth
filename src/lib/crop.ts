import type { CropRect, Size } from '../contracts'

/** Centered crop of `source` with aspect `targetAspect` (width / height) that fills the target, like object-fit: cover. */
export function coverCrop(source: Size, targetAspect: number): CropRect {
  if (!(source.width > 0 && source.height > 0 && targetAspect > 0)) {
    throw new RangeError(`coverCrop: invalid input ${source.width}x${source.height} aspect ${targetAspect}`)
  }
  const sourceAspect = source.width / source.height
  const width = sourceAspect > targetAspect ? source.height * targetAspect : source.width
  const height = sourceAspect > targetAspect ? source.height : source.width / targetAspect
  return { x: (source.width - width) / 2, y: (source.height - height) / 2, width, height }
}
