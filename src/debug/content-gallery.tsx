// Stub, owned by Phase 05: lists packs only.
import { contentPacks } from '../content'
import { DebugSection } from './debug-section'

export function ContentGallery() {
  const report = contentPacks()
    .map((p) => `${p.id}: ${p.backdrops.length} backdrops, ${p.frames.length} frames`)
    .join('\n')
  return <DebugSection title="Content" report={report} />
}
