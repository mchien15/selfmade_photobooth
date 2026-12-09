// Pure state of one capture session: settings, shots taken, which slot is next.
import {
  DEFAULT_COUNTDOWN,
  DEFAULT_PRESET,
  NO_BACKDROP,
  type BackdropDef,
  type CapturedShot,
  type FrameDef,
  type PlacedSticker,
  type PresetId,
  type SeasonId,
  type SessionSettings,
} from '../contracts'
import { shotCount } from '../frames/frames'
import { colorPresets } from '../pipeline/presets'

const presetSmoothing = (id: PresetId) => colorPresets.find((p) => p.id === id)!.defaultSmoothing

export function createDefaultSettings(): SessionSettings {
  return {
    frameId: '',
    colorwayId: '',
    backdropId: NO_BACKDROP,
    presetId: DEFAULT_PRESET,
    smoothing: presetSmoothing(DEFAULT_PRESET),
    mirror: true,
    countdownSeconds: DEFAULT_COUNTDOWN,
    fieldValues: {},
    snowEnabled: false,
    glow: false,
    stickers: [],
  }
}

/** A photo that was replaced. The bitmap is swapped for a JPEG blob soon after (see 'compress-discarded'), so memory stays flat. */
export type DiscardedShot = Omit<CapturedShot, 'image'> & { image: ImageBitmap | Blob }

export interface CaptureSessionState {
  settings: SessionSettings
  /** One entry per shot the frame needs; null = not taken yet. */
  shots: (CapturedShot | null)[]
  activeShotIndex: number
  step: 'capture' | 'review'
  /** Slot of the shot just taken, waiting for "Chụp tiếp" (keep) or "Chụp lại" (retake). */
  pending: number | null
  /** Every photo that was replaced or dropped, in the order it happened. */
  discarded: DiscardedShot[]
}

export type CaptureAction =
  | { type: 'select-frame'; frame: FrameDef; season?: SeasonId }
  | { type: 'select-backdrop'; backdrop: BackdropDef | null; season?: SeasonId }
  | { type: 'select-preset'; presetId: PresetId }
  | { type: 'set-smoothing'; smoothing: number }
  | { type: 'set-countdown'; seconds: SessionSettings['countdownSeconds'] }
  | { type: 'set-mirror'; mirror: boolean }
  | { type: 'set-snow'; enabled: boolean }
  | { type: 'capture'; shot: CapturedShot }
  | { type: 'add-photos'; shots: CapturedShot[] }
  /** `decide`: from review, show the old photo and ask keep or retake before any countdown. */
  | { type: 'retake'; index: number; decide?: boolean }
  /** Keep the pending shot and move on to the next empty slot, or to review. */
  | { type: 'keep' }
  /** A countdown was cancelled: if the selected slot still holds its photo, ask keep or retake again. */
  | { type: 'cancel-retake' }
  | { type: 'compress-discarded'; bitmap: ImageBitmap; blob: Blob }
  | { type: 'set-colorway'; colorwayId: string }
  | { type: 'set-field'; id: string; value: string }
  | { type: 'set-glow'; glow: boolean }
  | { type: 'set-stickers'; stickers: PlacedSticker[] }
  /** New set of shots with the same settings, except stickers (they were placed for the old photos). */
  | { type: 'restart' }

export function createInitialState(frame?: FrameDef): CaptureSessionState {
  const empty: CaptureSessionState = { settings: createDefaultSettings(), shots: [], activeShotIndex: 0, step: 'capture', pending: null, discarded: [] }
  return frame ? captureSessionReducer(empty, { type: 'select-frame', frame }) : empty
}

/** Slot to retake on R: the selected slot if it holds a shot, else the latest one taken. Null when nothing was taken. */
export function retakeTarget({ shots, activeShotIndex }: CaptureSessionState): number | null {
  if (shots[activeShotIndex]) return activeShotIndex
  const latest = shots.findLastIndex(Boolean)
  return latest >= 0 ? latest : null
}

/** Slots a batch of uploaded photos will fill, in order: the empty ones, or the selected one when all are filled. */
export const freeSlots = ({ shots, activeShotIndex }: CaptureSessionState): number[] =>
  shots.includes(null) ? shots.flatMap((s, i) => (s ? [] : [i])) : [activeShotIndex]

/** Step pill shown while capturing: 1 (Khung) until the first shot starts, then 2 (Chụp). */
export const captureStepNumber = (shots: (CapturedShot | null)[], counting: boolean): 1 | 2 => (counting || shots.some(Boolean) ? 2 : 1)

const taken = (shots: (CapturedShot | null)[]) => shots.filter((s) => s !== null)

function withShots(state: CaptureSessionState, shots: (CapturedShot | null)[]): CaptureSessionState {
  const next = shots.indexOf(null)
  return next < 0 ? { ...state, shots, step: 'review' } : { ...state, shots, activeShotIndex: next, step: 'capture' }
}

function withPreset(settings: SessionSettings, presetId: PresetId | undefined): SessionSettings {
  return presetId ? { ...settings, presetId, smoothing: presetSmoothing(presetId) } : settings
}

export function captureSessionReducer(state: CaptureSessionState, action: CaptureAction): CaptureSessionState {
  const { settings } = state
  switch (action.type) {
    case 'select-frame': {
      const { frame, season } = action
      const count = shotCount(frame)
      const next = {
        ...withPreset(settings, frame.suggestedPresetId),
        frameId: frame.id,
        colorwayId: frame.colorways[0]?.id ?? '',
        fieldValues: {},
        snowEnabled: settings.snowEnabled || season === 'noel',
      }
      return count === state.shots.length
        ? { ...state, settings: next }
        : { ...state, settings: next, shots: Array(count).fill(null), activeShotIndex: 0, step: 'capture', pending: null, discarded: [...state.discarded, ...taken(state.shots)] }
    }
    case 'select-backdrop': {
      const { backdrop, season } = action
      return {
        ...state,
        settings: {
          ...withPreset(settings, backdrop?.suggestedPresetId),
          backdropId: backdrop?.id ?? NO_BACKDROP,
          snowEnabled: settings.snowEnabled || season === 'noel',
        },
      }
    }
    case 'select-preset':
      return { ...state, settings: withPreset(settings, action.presetId) }
    case 'set-smoothing':
      return { ...state, settings: { ...settings, smoothing: action.smoothing } }
    case 'set-countdown':
      return { ...state, settings: { ...settings, countdownSeconds: action.seconds } }
    case 'set-mirror':
      return { ...state, settings: { ...settings, mirror: action.mirror } }
    case 'set-snow':
      return { ...state, settings: { ...settings, snowEnabled: action.enabled } }
    case 'capture': {
      const i = state.activeShotIndex
      if (i >= state.shots.length) return state
      return { ...state, shots: state.shots.map((s, k) => (k === i ? { ...action.shot, shotIndex: i } : s)), discarded: [...state.discarded, ...taken([state.shots[i]])], pending: i }
    }
    case 'add-photos': {
      const queue = [...action.shots]
      state = { ...state, pending: null }
      // Retaking with every slot filled: the photo replaces the selected slot.
      if (!state.shots.includes(null)) {
        const first = queue[0]
        const at = state.activeShotIndex
        return first ? withShots({ ...state, discarded: [...state.discarded, ...taken([state.shots[at]])] }, state.shots.map((s, k) => (k === at ? { ...first, shotIndex: k } : s))) : state
      }
      return withShots(
        state,
        state.shots.map((s, k) => s ?? (queue.length ? { ...queue.shift()!, shotIndex: k } : null)),
      )
    }
    case 'retake':
      return { ...state, activeShotIndex: action.index, step: 'capture', pending: action.decide && state.shots[action.index] ? action.index : null }
    case 'keep':
      return state.pending === null ? state : withShots({ ...state, pending: null }, state.shots)
    case 'cancel-retake':
      return state.shots[state.activeShotIndex] ? { ...state, pending: state.activeShotIndex } : state
    case 'compress-discarded':
      return { ...state, discarded: state.discarded.map((d) => (d.image === action.bitmap ? { ...d, image: action.blob } : d)) }
    case 'set-colorway':
      return { ...state, settings: { ...settings, colorwayId: action.colorwayId } }
    case 'set-field':
      return { ...state, settings: { ...settings, fieldValues: { ...settings.fieldValues, [action.id]: action.value } } }
    case 'set-glow':
      return { ...state, settings: { ...settings, glow: action.glow } }
    case 'set-stickers':
      return { ...state, settings: { ...settings, stickers: action.stickers } }
    case 'restart':
      return { ...state, settings: { ...settings, stickers: [] }, shots: state.shots.map(() => null), activeShotIndex: 0, step: 'capture', pending: null, discarded: [] }
  }
}
