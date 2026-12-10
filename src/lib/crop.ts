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

/** Short side of the saved photo, in pixels. */
const OUTPUT_SHORT_SIDE = 1200
/** A zoom level is offered only while the zoomed region keeps this share of the output short side: below it the photo looks soft. */
const MIN_SHARPNESS = 0.6
const ZOOM_LEVELS = [1, 1.5, 2]

/** Zoom levels the camera frame can serve sharply; always starts with 1. */
export function zoomLevels(source: Size): number[] {
  const short = Math.min(source.width, source.height)
  return ZOOM_LEVELS.filter((level) => level === 1 || short / level >= MIN_SHARPNESS * OUTPUT_SHORT_SIDE)
}

/** The centred 1/level part of the frame. Preview, segmenter input and saved shot all start from this one rect. */
export function zoomRegion(source: Size, level: number): CropRect {
  const width = source.width / level
  const height = source.height / level
  return { x: (source.width - width) / 2, y: (source.height - height) / 2, width, height }
}

/** Cover crop of the zoomed region, in source pixels. */
export function zoomCoverCrop(source: Size, targetAspect: number, level: number): CropRect {
  const region = zoomRegion(source, level)
  const c = coverCrop(region, targetAspect)
  return { ...c, x: region.x + c.x, y: region.y + c.y }
}
