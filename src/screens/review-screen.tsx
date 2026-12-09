import { useEffect, useRef, type ActionDispatch, type CSSProperties } from 'react'
import type { SeasonPack, SessionSettings } from '../contracts'
import { shotCount } from '../frames/frames'
import { colorPresets } from '../pipeline/presets'
import { StickerLayer } from '../stickers/sticker-layer'
import { StickerTray } from '../stickers/sticker-tray'
import type { CaptureAction, CaptureSessionState } from '../session/capture-session'
import { FieldInputs } from '../ui/field-inputs'
import { OptionList } from '../ui/option-list'
import { ShotStrip } from '../ui/shot-strip'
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

  useEffect(() => {
    if (sheet.status !== 'ready') return
    const target = canvasRef.current!
    target.width = sheet.canvas.width
    target.height = sheet.canvas.height
    target.getContext('2d')!.drawImage(sheet.canvas, 0, 0)
  }, [sheet])

  const sameCount = frames.filter((f) => shotCount(f) === shotCount(frame))
  const frameGroups = packs
    .map((p) => ({ label: packs.length > 1 ? p.name : undefined, options: p.frames.filter((f) => sameCount.includes(f)).map((f) => ({ id: f.id, label: f.name })) }))
    .filter((g) => g.options.length)
  const isNoel = packs.find((p) => p.frames.includes(frame))?.season === 'noel'

  return (
    <main className="flex min-h-dvh flex-col lg:grid lg:h-dvh lg:grid-cols-[1fr_22rem]">
      <section className="flex min-h-0 min-w-0 flex-col gap-3 p-3 lg:p-4">
        <div className="preview-box grid min-h-0 flex-1 place-items-center">
          <div style={{ '--aspect': frame.width / frame.height } as CSSProperties} className="preview-frame relative overflow-hidden rounded-sm bg-surface shadow-md">
            <canvas ref={canvasRef} aria-label="Ảnh xem trước" className="size-full" hidden={sheet.status !== 'ready'} />
            <StickerLayer sheetSize={{ width: frame.width, height: frame.height }} stickers={settings.stickers} onChange={(stickers) => dispatch({ type: 'set-stickers', stickers })} />
            {sheet.status === 'busy' && <p role="status" className="absolute inset-0 grid place-items-center text-muted">Đang in ảnh...</p>}
            {sheet.status === 'error' && (
              <div role="alert" className="absolute inset-0 grid place-items-center p-4 text-center">
                <div>
                  <p>Không in được ảnh, thử lại</p>
                  <button type="button" onClick={retry} className="mt-3 rounded-full bg-accent px-5 py-2 text-sm text-accent-text">Thử lại</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <aside className="flex min-h-0 flex-col border-line lg:border-l">
        <div className="flex min-h-0 flex-1 flex-col gap-5 p-4 lg:overflow-y-auto">
          <h1 className="font-display text-2xl">Chỉnh ảnh</h1>
          {sameCount.length > 1 && (
            <section aria-labelledby="frame-label" className="flex flex-col gap-2">
              <h2 id="frame-label" className="font-semibold">Khung</h2>
              <OptionList
                label="Khung"
                groups={frameGroups}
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
              <h2 className="font-semibold">Bộ màu</h2>
              <OptionList
                label="Bộ màu"
                groups={[{ options: frame.colorways.map((c) => ({ id: c.id, label: c.name })) }]}
                value={settings.colorwayId}
                onChange={(colorwayId) => dispatch({ type: 'set-colorway', colorwayId })}
              />
            </section>
          )}
          <FieldInputs fields={frame.fields ?? []} values={settings.fieldValues} onChange={(id, value) => dispatch({ type: 'set-field', id, value })} />
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold">Màu ảnh</h2>
            <OptionList
              label="Màu ảnh"
              groups={[{ options: colorPresets.map((p) => ({ id: p.id, label: p.name })) }]}
              value={settings.presetId}
              onChange={(id) => dispatch({ type: 'select-preset', presetId: colorPresets.find((p) => p.id === id)!.id })}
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
                className={`self-start rounded-full border px-4 py-1.5 text-sm ${settings.glow ? 'border-accent bg-accent text-accent-text' : 'border-line bg-surface'}`}>
                Đèn lung linh
              </button>
            )}
          </section>
          <StickerTray stickers={settings.stickers} onChange={(stickers) => dispatch({ type: 'set-stickers', stickers })} />
          <section className="flex flex-col gap-1">
            <h2 className="font-semibold">Chụp lại một ô</h2>
            <p className="text-sm text-muted">Bấm vào ảnh nhỏ để chụp lại ô đó, các ô khác giữ nguyên.</p>
            <div className="-mx-2"><ShotStrip row frame={frame} shots={shots} activeIndex={-1} onSelect={(index) => dispatch({ type: 'retake', index })} /></div>
          </section>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3 border-t border-line bg-bg p-4 max-lg:sticky max-lg:bottom-0">
          <button type="button" disabled={sheet.status === 'busy'} onClick={onDone} className="rounded-full bg-accent px-6 py-2.5 font-semibold text-accent-text hover:brightness-110 disabled:opacity-50">
            Xong, in ảnh
          </button>
          <button type="button" onClick={onRestart} className="rounded-full border border-line bg-surface px-5 py-2.5">Chụp bộ mới</button>
        </div>
      </aside>
    </main>
  )
}
