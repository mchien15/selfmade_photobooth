import { useState } from 'react'
import { CameraChecks } from './camera-checks'
import { ContentGallery } from './content-gallery'
import { ReviewChecks } from './review-checks'
import { ParticleChecks } from './particle-checks'
import { PipelineChecks } from './pipeline-checks'
import { SegmentationChecks } from './segmentation-checks'
import { ShareChecks } from './share-checks'

function collectReport(): string {
  return [...document.querySelectorAll<HTMLElement>('[data-debug-section]')]
    .map((s) => `## ${s.dataset.debugSection}\n${s.querySelector('[data-report]')?.textContent ?? ''}`)
    .join('\n\n')
}

export function DebugScreen() {
  const [copied, setCopied] = useState('')
  if (new URLSearchParams(location.search).has('review')) return <ReviewChecks />
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(collectReport())
      setCopied('Đã sao chép')
    } catch {
      setCopied('Không sao chép được, hãy chọn chữ và chép tay')
    }
  }
  return (
    <main className="mx-auto max-w-2xl p-4">
      <h1 className="mb-4 text-xl font-semibold">Debug</h1>
      <CameraChecks />
      <PipelineChecks />
      <SegmentationChecks />
      <ParticleChecks />
      <ShareChecks />
      <ContentGallery />
      <button onClick={() => void copy()} className="rounded bg-accent px-4 py-2 text-accent-text">
        Sao chép kết quả
      </button>
      <span className="ml-3 text-sm">{copied}</span>
    </main>
  )
}
