import { AppHeader } from '../ui/app-header'
import { useEffect, useMemo, useState } from 'react'
import { detectBrowserEnvironment } from '../camera/browser-environment'
import type { SeasonPack } from '../contracts'
import type { CaptureSessionState } from '../session/capture-session'
import { DownloadAllButton } from '../share/download-all-button'
import { SaveButtons } from '../share/save-buttons'
import { GreetingTitle } from '../season/greeting-title'
import { Scene } from '../season/scene'
import { currentTheme } from '../season/theme'
import { GiftTag } from '../ui/gift-tag'
import { Sparkle } from '../ui/sparkle'
import { StripSleeve, stampText } from '../ui/strip-sleeve'
import { SIDE_PANEL, STAGE_GRID, STAGE_MAT, STAGE_PANEL } from '../ui/stage-layout'
import { useSheet } from '../ui/use-sheet'

interface Props {
  packs: SeasonPack[]
  session: CaptureSessionState
  date: Date
  onBack: () => void
  onRestart: () => void
}

/** Composes at full size and exports the JPEG as soon as it opens, so Safari has the file ready at the tap. */
export function ResultScreen({ packs, session, date, onBack, onRestart }: Props) {
  const { settings, shots, discarded } = session
  const kept = useMemo(() => shots.filter((s) => s !== null), [shots])
  const frames = packs.flatMap((p) => p.frames)
  const frame = frames.find((f) => f.id === settings.frameId) ?? frames[0]
  const backdrop = packs.flatMap((p) => p.backdrops).find((b) => b.id === settings.backdropId) ?? null
  const env = useMemo(() => detectBrowserEnvironment(), [])
  const { sheet, retry } = useSheet({ frame, shots, settings, backdrop, date, withBlob: true })
  const [url, setUrl] = useState<string>()
  const ready = sheet.status === 'ready' && sheet.blob ? sheet : null

  useEffect(() => {
    window.scrollTo(0, 0)
  }, []) // the review page may have been scrolled; the result starts at the top
  useEffect(() => {
    if (!ready?.blob) return
    const u = URL.createObjectURL(ready.blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [ready?.blob])

  const aspect = frame.width / frame.height
  const theme = currentTheme()
  const links = (
    <>
      <button type="button" onClick={onBack} className="link-button -ml-1"><span aria-hidden="true">←</span> Chỉnh lại ảnh</button>
      <button type="button" onClick={onRestart} className="link-button">Chụp lại từ đầu <span aria-hidden="true">→</span></button>
    </>
  )
  const saveActions = (
    <>
      {ready?.blob && <SaveButtons blob={ready.blob} canvas={ready.canvas} env={env} />}
      <DownloadAllButton kept={kept} discarded={discarded} frame={frame} settings={settings} backdrop={backdrop} env={env} />
    </>
  )
  const printed = (
    <>
      {/* An <img> so long-press saves it inside in-app browsers. */}
      {ready && url && <img src={url} alt="Ảnh đã in" className="size-full" />}
      {sheet.status === 'busy' && <p role="status" className="absolute inset-0 grid place-items-center text-muted">Đang ghép ảnh...</p>}
      {sheet.status === 'error' && (
        <div role="alert" className="absolute inset-0 grid place-items-center p-4 text-center text-text">
          <div>
            <p>Chưa tạo được ảnh, bấm để thử lại</p>
            <button type="button" onClick={retry} className="mt-3 rounded-full bg-accent px-5 py-2 text-sm text-accent-text">Thử lại</button>
          </div>
        </div>
      )}
    </>
  )

  if (theme) {
    return (
      <Scene theme={theme} aspect={aspect} ready={!!(ready && url)} className="scene-result" strip={<div className="strip-art" style={{ aspectRatio: aspect }}>{printed}</div>}>
        <div aria-hidden="true" className="scene-greeting"><GreetingTitle theme={theme} /></div>
        <p className="scene-rule">{stampText(date)}</p>
        <h1 className="sr-only">Lưu ảnh</h1>
        <div className="scene-actions">{saveActions}</div>
        <div className="scene-links">{links}</div>
      </Scene>
    )
  }
  return (
    <main className="flex min-h-dvh flex-col lg:h-dvh">
      <AppHeader step={3} />
      <div className={`${STAGE_GRID} max-lg:content-start`}>
      <section className={STAGE_PANEL}>
        <div className={`${STAGE_MAT} [--preview-max:46dvh]`}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="plaid-band absolute inset-x-0 bottom-0 h-[22%]" />
            <Sparkle className="left-[12%] top-[16%] size-4 lg:size-6" />
            <Sparkle className="right-[10%] top-[30%] size-3 lg:size-5" />
          </div>
          <StripSleeve aspect={aspect} date={date} rise={!!(ready && url)}>
            {printed}
          </StripSleeve>
        </div>
      </section>
      <aside className={`${SIDE_PANEL} lg:p-1.5`}>
        <h1 className="sr-only">Lưu ảnh</h1>
        <GiftTag>
          {saveActions}
          <div className="mt-1 flex flex-wrap gap-x-4 border-t border-line pt-3">{links}</div>
        </GiftTag>
      </aside>
      </div>
    </main>
  )
}
