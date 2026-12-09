// Stub, owned by Phase 06.
import { saveImage } from './save-image'

export function SaveButtons({ canvas }: { canvas: HTMLCanvasElement }) {
  return <button onClick={() => void saveImage(canvas)}>Tải ảnh</button>
}
