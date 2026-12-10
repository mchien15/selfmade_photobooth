import { AppHeader } from '../ui/app-header'
import { useEffect, useRef, type ActionDispatch, type CSSProperties } from 'react'
import type { PresetId, SeasonPack, SessionSettings } from '../contracts'
import { shotCount } from '../frames/frames'
import { StickerLayer } from '../stickers/sticker-layer'
import { StickerTray } from '../stickers/sticker-tray'
import type { CaptureAction, CaptureSessionState } from '../session/capture-session'
import { FieldInputs } from '../ui/field-inputs'
import { OptionList } from '../ui/option-list'
import { ShotStrip } from '../ui/shot-strip'
import { frameOptions, presetOptions } from '../ui/thumbnails'
import { CornerDecor } from '../season/corner-decor'
import { currentTheme } from '../season/theme'
import { SIDE_PANEL, STAGE_GRID, STAGE_MAT, STAGE_PANEL } from '../ui/stage-layout'
import { useScrollEdges } from '../ui/scroll-edges'
import { useSheet } from '../ui/use-sheet'

export const REVIEW_PREVIEW_SIZE = 900
const REVIEW_DEBOUNCE_MS = 150

interface Props {
  packs: SeasonPack[]
  session: CaptureSessionState
  dispatch: ActionDispatch<[CaptureAction]>
  date: Date
  onDone: () => void
  onRestart: () => void
}

export function ReviewScreen({ packs, session, dispatch, date, onDone, onRestart }: Props) {
  const { settings, shots } = session
  const frames = packs.flatMap((p) => p.frames)
  const frame = frames.find((f) => f.id === settings.frameId) ?? frames[0]
  const backdrop = packs.flatMap((p) => p.backdrops).find((b) => b.id === settings.backdropId) ?? null
  // The overlay draws the stickers, so the preview is composed without them; only the final export has them.
  const previewSettings = useRef<SessionSettings>({ ...settings, stickers: [] })
  const { stickers: _, ...rest } = settings
  if (Object.entries(rest).some(([k, v]) => previewSettings.current[k as keyof SessionSettings] !== v)) previewSettings.current = { ...settings, stickers: [] }
  const { sheet, mode, retry } = useSheet({ frame, shots, settings: previewSettings.current, backdrop, date, longEdge: REVIEW_PREVIEW_SIZE, delayMs: REVIEW_DEBOUNCE_MS })
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const optionsRef = useRef<HTMLDivElement>(null)
  useScrollEdges(optionsRef)

  useEffect(() => {
    if (sheet.status !== 'ready') return
    const target = canvasRef.current!
    target.width = sheet.canvas.width
    target.height = sheet.canvas.height
    target.getContext('2d')!.drawImage(sheet.canvas, 0, 0)
  }, [sheet])

  const sameCount = frames.filter((f) => shotCount(f) === shotCount(frame))
  const theme = currentTheme()
  const isNoel = packs.find((p) => p.frames.includes(frame))?.season === 'noel'

  return (
    <main data-theme={theme} className={`dock-space flex min-h-dvh flex-col lg:h-dvh ${theme ? 'field' : ''}`}>
      <CornerDecor place="page" />
      <AppHeader step={2} />
      <div className={STAGE_GRID}>
      <section className={STAGE_PANEL}>
        <CornerDecor place="stage" />
        <div className={`${STAGE_MAT} [--preview-max:46dvh]`}>
          <div style={{ '--aspect': frame.width / frame.height } as CSSProperties} className="preview-frame relative overflow-hidden rounded-sm bg-surface shadow-md">
            <canvas ref={canvasRef} aria-label="Ảnh xem trước" className="size-full" hidden={sheet.status !== 'ready'} />
            <StickerLayer sheetSize={{ width: frame.width, height: frame.height }} stickers={settings.stickers} onChange={(stickers) => dispatch({ type: 'set-stickers', stickers })} />
            {sheet.status === 'busy' && <p role="status" className="absolute inset-0 grid place-items-center text-muted">Đang ghép ảnh...</p>}
            {sheet.status === 'error' && (
              <div role="alert" className="absolute inset-0 grid place-items-center p-4 text-center">
                <div>
                  <p>Chưa tạo được ảnh, bấm để thử lại</p>
                  <button type="button" onClick={retry} className="mt-3 rounded-full bg-accent px-5 py-2 text-sm text-accent-text">Thử lại</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <aside className={SIDE_PANEL}>
        <div ref={optionsRef} data-scroll-fade className="scroll-fade flex min-h-0 flex-col gap-5 lg:flex-1 lg:overflow-y-auto lg:p-1.5">
          <h1 className="sr-only">Chỉnh ảnh</h1>
          {sameCount.length > 1 && (
            <section aria-labelledby="frame-label" className="flex flex-col gap-2">
              <h2 id="frame-label" className="section-label">Khung</h2>
              <OptionList
                label="Khung"
                options={frameOptions(sameCount)}
                className="grid grid-cols-3"
                value={frame.id}
                onChange={(id) => {
                  const f = frames.find((x) => x.id === id)
                  if (f) dispatch({ type: 'select-frame', frame: f, season: packs.find((p) => p.frames.includes(f))?.season })
                }}
              />
            </section>
          )}
          {frame.colorways.length > 1 && (
            <section className="flex flex-col gap-2">
              <h2 className="section-label">Màu khung</h2>
              <OptionList
                label="Màu khung"
                options={frame.colorways.map((c) => ({ id: c.id, label: c.name }))}
                value={settings.colorwayId}
                onChange={(colorwayId) => dispatch({ type: 'set-colorway', colorwayId })}
              />
            </section>
          )}
          <FieldInputs fields={frame.fields ?? []} values={settings.fieldValues} onChange={(id, value) => dispatch({ type: 'set-field', id, value })} />
          <section className="flex flex-col gap-2">
            <h2 className="section-label">Màu ảnh</h2>
            <OptionList
              label="Màu ảnh"
              options={presetOptions()}
              className="grid grid-cols-3"
              value={settings.presetId}
              onChange={(id) => dispatch({ type: 'select-preset', presetId: id as PresetId })}
            />
            {mode === 'webgl2' && (
              <label className="flex items-center gap-3 text-sm">
                Mịn da
                <input type="range" min={0} max={100} value={settings.smoothing} onChange={(e) => dispatch({ type: 'set-smoothing', smoothing: +e.target.value })} className="min-w-0 flex-1 accent-accent" />
                <span className="w-7 text-right tabular-nums">{settings.smoothing}</span>
              </label>
            )}
            {isNoel && (
              <button type="button" aria-pressed={settings.glow} onClick={() => dispatch({ type: 'set-glow', glow: !settings.glow })}
                className="pill self-start bg-surface">
                Đèn lung linh
              </button>
            )}
          </section>
          <StickerTray stickers={settings.stickers} onChange={(stickers) => dispatch({ type: 'set-stickers', stickers })} />
          <section className="flex flex-col gap-1">
            <h2 className="section-label">Chụp lại một tấm</h2>
            <p className="text-sm text-muted">Bấm vào ảnh nhỏ để chụp lại tấm đó, các tấm khác giữ nguyên.</p>
            <div className="-mx-2"><ShotStrip frame={frame} shots={shots} activeIndex={-1} onSelect={(index) => dispatch({ type: 'retake', index, decide: true })} /></div>
          </section>
        </div>
        <div role="group" aria-label="Lưu ảnh" className="dock flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 max-lg:grid-cols-[auto_1fr] max-lg:gap-x-3">
          <button type="button" disabled={sheet.status === 'busy'} onClick={onDone} className="min-h-11 rounded-full bg-accent px-8 py-2.5 font-semibold text-accent-text hover:brightness-110 disabled:opacity-50">
            Xong, lưu ảnh
          </button>
          <button type="button" onClick={onRestart} className="link-button">Chụp lại từ đầu <span aria-hidden="true">→</span></button>
        </div>
      </aside>
      </div>
    </main>
  )
}
