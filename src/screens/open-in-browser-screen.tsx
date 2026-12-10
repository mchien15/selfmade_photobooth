import { useCallback, useMemo, useState } from 'react'
import type { BrowserEnvironment, SeasonPack } from '../contracts'
import { PhotoUpload } from '../camera/photo-upload'
import { GreetingTitle } from '../season/greeting-title'
import { Scene } from '../season/scene'
import type { Theme } from '../season/theme'
import { pickSample } from './sample-strip'
import { SampleStrip } from './start-screen'

export function OpenInBrowserScreen({
  environment,
  onPhotos,
  packs,
  theme,
}: {
  environment: BrowserEnvironment
  onPhotos?: (photos: ImageBitmap[]) => void
  /** Noel season: the theme and packs the start screen uses; the screen then shows the start scene. */
  packs?: SeasonPack[]
  theme?: Theme | null
}) {
  const sample = useMemo(() => (packs ? pickSample(packs) : null), [packs])
  const [copied, setCopied] = useState(false)
  const [drawn, setDrawn] = useState(false)
  const markDrawn = useCallback(() => setDrawn(true), [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  const app = environment.inAppName ? ` (đang trong ${environment.inAppName})` : ''
  const escape = (className: string) =>
    environment.escapeUrl ? (
      <a
        href={environment.escapeUrl}
        onClick={(e) => {
          // Facebook and Threads on iOS only follow x-safari-https through window.open.
          if (environment.escapeUrl?.startsWith('x-safari-')) {
            e.preventDefault()
            window.open(environment.escapeUrl, '_blank')
          }
        }}
        className={className}>
        Mở bằng {environment.os === 'ios' ? 'Safari' : 'Chrome'}
      </a>
    ) : null
  const message = `Camera không chạy được trong ứng dụng này${app}. Hãy mở trang bằng Safari hoặc Chrome.`
  const hint = 'Bấm nút "•••" ở góc màn hình, chọn "Mở bằng trình duyệt", hoặc sao chép link rồi dán vào Safari hoặc Chrome.'
  const copyLabel = copied ? 'Đã copy link' : 'Copy link'
  if (theme && sample) {
    return (
      <Scene theme={theme} aspect={sample.frame.width / sample.frame.height} tail ready={drawn} className="scene-inapp" strip={<SampleStrip pack={sample.pack} frame={sample.frame} noel onDrawn={markDrawn} />}>
        <div aria-hidden="true" className="scene-greeting"><GreetingTitle theme={theme} /></div>
        <h1 className="scene-rule">Mở bằng trình duyệt</h1>
        <p className="inapp-msg">{message}</p>
        {escape('scene-cta') ?? <p className="inapp-msg">{hint}</p>}
        <button type="button" onClick={() => void copy()} className="inapp-copy">{copyLabel}</button>
        {onPhotos && <PhotoUpload onPhotos={onPhotos} className="inapp-upload" />}
      </Scene>
    )
  }
  return (
    <main className="mx-auto max-w-md p-4 text-center">
      <h1 className="mb-2 text-xl font-semibold">Mở bằng trình duyệt</h1>
      <p className="mb-4">{message}</p>
      {escape('mb-3 block rounded bg-accent px-4 py-2 text-accent-text') ?? <p className="mb-3">{hint}</p>}
      <button onClick={() => void copy()} className="mb-4 rounded border px-4 py-2">
        {copyLabel}
      </button>
      {onPhotos && <PhotoUpload onPhotos={onPhotos} />}
    </main>
  )
}
