import { useEffect, useRef, useState } from 'react'
import type { BackdropDef, CapturedShot, ImagePipeline, LoadedFrame, SessionSettings } from '../contracts'
import { composeFrame, type ComposeInput } from '../frames/compose'
import { exportJpeg } from '../frames/export'
import { createPipeline } from '../pipeline/create-pipeline'

export type Sheet = { status: 'busy' } | { status: 'error' } | { status: 'ready'; canvas: HTMLCanvasElement; blob?: Blob }

interface Options {
  frame: LoadedFrame
  shots: (CapturedShot | null)[]
  settings: SessionSettings
  backdrop: BackdropDef | null
  date: Date
  /** Long edge in px; omit for the frame's full size. */
  longEdge?: number
  /** Wait this long after the last change before composing. */
  delayMs?: number
  /** Also export a JPEG after composing. */
  withBlob?: boolean
  /** Draws slots that have no shot yet (the capture screen's strip). */
  emptySlot?: ComposeInput['emptySlot']
}

/** Composes the sheet whenever the inputs change; only the latest run is kept. A replaced canvas is freed (iOS canvas memory is small). */
export function useSheet({ frame, shots, settings, backdrop, date, longEdge, delayMs = 0, withBlob, emptySlot }: Options) {
  const [sheet, setSheet] = useState<Sheet>({ status: 'busy' })
  const [attempt, setAttempt] = useState(0)
  const [mode, setMode] = useState<ImagePipeline['mode']>()
  const pipelineRef = useRef<ImagePipeline | null>(null)

  useEffect(() => {
    const pipeline = createPipeline()
    pipelineRef.current = pipeline
    setMode(pipeline.mode)
    return () => {
      pipeline.dispose()
      pipelineRef.current = null
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      let canvas: HTMLCanvasElement | undefined
      try {
        const size = longEdge ? { width: Math.round((frame.width * longEdge) / Math.max(frame.width, frame.height)), height: 0 } : undefined
        canvas = await composeFrame({ frame, shots: shots.filter((s) => s !== null), settings, pipeline: pipelineRef.current!, date, backdrop, size, emptySlot })
        const blob = withBlob && !cancelled ? await exportJpeg(canvas) : undefined
        if (cancelled) canvas.width = 0
        else setSheet({ status: 'ready', canvas, blob })
      } catch (e) {
        if (canvas) canvas.width = 0
        console.error('compose failed', e)
        if (!cancelled) setSheet({ status: 'error' })
      }
    }, delayMs)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [frame, shots, settings, backdrop, date, longEdge, delayMs, withBlob, emptySlot, attempt])

  useEffect(() => () => {
    if (sheet.status === 'ready') sheet.canvas.width = 0
  }, [sheet])

  return {
    sheet,
    mode,
    retry: () => {
      setSheet({ status: 'busy' })
      setAttempt((a) => a + 1)
    },
  }
}
