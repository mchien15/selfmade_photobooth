/**
 * Shared contracts between parallel work streams. LOCKED after Phase 00:
 * only the coordinator edits this file, and only by adding optional fields.
 * Module-internal types live in their own module.
 *
 * RENDER_ORDER (every renderer follows it, preview and export alike):
 *
 *   Inside each photo slot (color preset applies to steps 1-3; smoothing only to the person):
 *     1. backdrop            (BackdropDef.paint)
 *     2. back particles      (layer 'back': snow, bokeh, sparkle)
 *     3. person              (pipeline blends 1-2 with the person via PersonMask)
 *     4. front particles     (layer 'front', optional; not affected by the preset)
 *   On the whole sheet (preset does not apply):
 *     5. frame background    (FramePainter.paintBackground or background.png)
 *     6. photo slots         (steps 1-4, clipped by radius or oval)
 *     7. frame overlay       (FramePainter.paintOverlay)
 *     8. text and date       (FrameText)
 *     9. stickers            (PlacedSticker)
 *   When the backdrop is NO_BACKDROP (no segmentation): snow is drawn on layer 'front', sparser.
 */
export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

// ---- camera, pipeline, segmentation ----

export interface Size {
  width: number
  height: number
}

/** Pixels of the source image. */
export interface CropRect {
  x: number
  y: number
  width: number
  height: number
}

export type PresetId = 'warm-film' | 'rosy-bright' | 'clear' | 'classic-bw'

/**
 * Soft person mask for the whole source frame (same aspect as PipelineInput.sourceSize), or for PipelineInput.maskRegion when that is set. Not cropped, not mirrored.
 * 0-255, 255 = person. Row-major, length width*height.
 * Owned by the caller: a producer never reuses or mutates the buffer after returning it.
 */
export interface PersonMask {
  data: Uint8Array
  width: number
  height: number
}

export interface PipelineInput {
  source: HTMLVideoElement | ImageBitmap | HTMLCanvasElement
  sourceSize: Size
  crop: CropRect
  mirror: boolean
  presetId: PresetId
  /** 0-100 */
  smoothing: number
  personMask: PersonMask | null
  /** Part of the source (pixels) that `personMask` covers; the whole frame when absent. Set when the segmenter ran on the zoomed region. */
  maskRegion?: CropRect
  /** Canvas with backdrop and back particles already painted, or null. */
  backdrop: HTMLCanvasElement | null
  /** Phase 14 */
  glow?: boolean
}

export interface ImagePipeline {
  /** Canvas shown as the live preview. */
  canvas: HTMLCanvasElement
  mode: 'webgl2' | 'basic'
  draw(input: PipelineInput, size: Size): void
  exportImage(input: PipelineInput, size: Size): HTMLCanvasElement
  dispose(): void
}

export interface PersonSegmenter {
  /** Returns a new mask the caller may keep (CapturedShot.mask), or null. */
  /** `region` (source pixels) limits the segmenter to that part of the source; the mask then covers only it. */
  segment(source: HTMLVideoElement | ImageBitmap | HTMLCanvasElement, timestampMs: number, region?: CropRect): PersonMask | null
  /** Best-quality mask for one still (the saved shot). Absent: use segment(). `region` as in segment(). `fast`: the small preview model, for when the best one is late. */
  segmentStill?(source: ImageBitmap | HTMLCanvasElement, region?: CropRect, options?: { fast?: boolean }): Promise<PersonMask | null>
  /** Start loading what segmentStill needs, so the first shot does not wait for a download. `frame` is the camera frame size. */
  prepareStill?(frame: Size): void
  /** Stop preview inference until the returned function is called (a shot is being taken). Stacks. */
  pause?(): () => void
  close(): void
}

export type CameraErrorKind = 'no-api' | 'not-allowed' | 'not-found' | 'not-readable' | 'overconstrained' | 'unknown'

export interface BrowserEnvironment {
  os: 'ios' | 'android' | 'macos' | 'windows' | 'other'
  /** Name of the in-app browser (Zalo, Messenger, Instagram...), or null. */
  inAppName: string | null
  isTouch: boolean
  /** URL that opens the page in the system browser, or null if unknown. */
  escapeUrl: string | null
}

// ---- particles ----

export type ParticleKind = 'snow' | 'bokeh' | 'sparkle' | 'crystal'

export interface ParticleSpec {
  kind: ParticleKind
  count: number
  layer: 'back' | 'front'
  colors: string[]
  /** Ratio of image width: [min, max]. */
  sizeRange: [number, number]
  /** Image heights per second: [min, max]; [0, 0] = still. */
  speedRange: [number, number]
  /** [min, max], default [1, 1]. */
  opacityRange?: [number, number]
  seed: number
}

export interface ParticleState {
  kind: ParticleKind
  layer: 'back' | 'front'
  /** 0-1 inside the photo slot. */
  x: number
  y: number
  /** Ratio of image width. */
  size: number
  opacity: number
  color: string
  rotation: number
}

/** Positions of every particle at the moment of capture. */
export type ParticleSnapshot = ParticleState[]

export interface ParticleField {
  /** Speed follows real time, not frame count. */
  step(nowMs: number): void
  draw(ctx: Ctx2D, size: Size, layer: 'back' | 'front'): void
  /** A copy: later step() calls do not change it. */
  snapshot(): ParticleSnapshot
}

// ---- backdrops, frames, packs ----

export interface BackdropDef {
  id: string
  /** Vietnamese display name. */
  name: string
  /** Async because AI-image backdrops must load an image. Must be deterministic (seeded). */
  paint(ctx: Ctx2D, size: Size): void | Promise<void>
  particles?: ParticleSpec[]
  suggestedPresetId?: PresetId
}

/** All FrameDef numbers are frame pixels (frame.json units). */
export interface FrameSlot {
  x: number
  y: number
  width: number
  height: number
  radius?: number
  shape?: 'rect' | 'oval'
  /** Which shot this slot shows. Default: the slot's own index. Slots sharing a shot must share an aspect. */
  shotIndex?: number
}

export interface FrameField {
  id: string
  /** Vietnamese label shown on the review screen. */
  label: string
  kind: 'text' | 'choice'
  options?: string[]
  /** Printed when the user leaves the field empty. */
  defaultValue: string
  /** Faint hint in the empty input; never printed. */
  placeholder?: string
  maxLength?: number
}

export interface FrameText {
  /** Fixed text; may contain `{date}` or `{field:<id>}`. */
  content: string
  /** Frame pixels. `y` is the vertical middle of the line (textBaseline 'middle'). */
  x: number
  y: number
  /** One of APP_FONT_FAMILIES. */
  font: string
  /** Frame pixels. */
  size: number
  /** CSS font-weight; default 400. */
  weight?: number
  /** Key into FrameColorway.colors. */
  colorKey: string
  align: 'left' | 'center' | 'right'
  maxWidth?: number
  /** Degrees, clockwise. */
  rotation?: number
  /** Secondary text allowed below the minimum size. */
  small?: boolean
}

export interface FrameColorway {
  id: string
  name: string
  colors: Record<string, string>
}

export interface FrameDef {
  id: string
  name: string
  width: number
  height: number
  /** File name of a `.png` when the frame is an image. */
  background?: string
  slots: FrameSlot[]
  texts: FrameText[]
  fields?: FrameField[]
  colorways: FrameColorway[]
  suggestedPresetId?: PresetId
  credits?: string
}

export interface FramePaintInfo {
  /** Always the frame.json size. Compose scales ctx, so painters draw in frame pixels at any output size. */
  size: Size
  /** The frame's slots, so overlays can follow slot edges. */
  slots: FrameSlot[]
  /** Colors of the chosen colorway. */
  colors: Record<string, string>
  /** Values of FrameField, by field id. */
  values: Record<string, string>
  /** Real capture date. */
  date: Date
  /** Decoded images the painter module exports as `images` (name -> URL). A name is missing when it failed to load. */
  images?: Record<string, CanvasImageSource>
}

export interface FramePainter {
  paintBackground?(ctx: Ctx2D, info: FramePaintInfo): void
  paintOverlay?(ctx: Ctx2D, info: FramePaintInfo): void
}

export interface LoadedFrame extends FrameDef {
  painter: FramePainter
  /** URL of `background` when the frame is a PNG. */
  backgroundUrl?: string
  /** URLs from the painter module's `images` export; compose decodes them into FramePaintInfo.images. */
  imageUrls?: Record<string, string>
}

export type SeasonId = 'noel'

export interface SeasonPack {
  id: string
  name: string
  season?: SeasonId
  backdrops: BackdropDef[]
  frames: LoadedFrame[]
}

// ---- capture session ----

export interface CapturedShot {
  shotIndex: number
  /** Original image: not mirrored, no color applied. */
  image: ImageBitmap
  /** Flip when rendering: SessionSettings.mirror at capture time for camera shots, false for uploaded photos. */
  mirror: boolean
  mask: PersonMask | null
  particles: ParticleSnapshot | null
  /** Aspect (width / height) of the slot it was taken for: the single-photo export keeps it when the frame changes. */
  slotAspect?: number
}

export interface PlacedSticker {
  /** One id per placement. */
  id: string
  stickerId: string
  /** Center, 0-1 of the sheet. */
  x: number
  y: number
  /** Sticker width as a ratio of sheet width. */
  scale: number
  /** Radians. */
  rotation: number
}

export interface SessionSettings {
  frameId: string
  colorwayId: string
  backdropId: string
  presetId: PresetId
  smoothing: number
  mirror: boolean
  countdownSeconds: 3 | 5 | 10
  fieldValues: Record<string, string>
  snowEnabled: boolean
  glow: boolean
  stickers: PlacedSticker[]
}

/** Backdrop id meaning "real room" (no segmentation). Display name "Nền thật". */
export const NO_BACKDROP = 'none'
export const DEFAULT_COUNTDOWN = 5
export const DEFAULT_PRESET: PresetId = 'warm-film'
