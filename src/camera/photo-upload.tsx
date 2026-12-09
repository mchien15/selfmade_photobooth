import { useState } from 'react'

async function toBitmaps(files: File[]): Promise<ImageBitmap[]> {
  const bitmaps = await Promise.all(
    files.filter((f) => f.type.startsWith('image/')).map((f) => createImageBitmap(f).catch(() => null)),
  )
  return bitmaps.filter((b): b is ImageBitmap => b !== null)
}

/** Pick or drop existing photos; non-images and unreadable files are skipped. */
export function PhotoUpload({ onPhotos, className = 'pill' }: { onPhotos: (photos: ImageBitmap[]) => void; className?: string }) {
  const [over, setOver] = useState(false)
  const handle = async (files: FileList | null) => {
    const photos = await toBitmaps([...(files ?? [])])
    if (photos.length) onPhotos(photos)
  }
  return (
    <label
      data-photo-upload
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        void handle(e.dataTransfer.files)
      }}
      className={`${className} ${over ? 'bg-line' : ''}`}
    >
      Chọn ảnh từ máy
      <input
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={(e) => {
          void handle(e.target.files)
          e.target.value = ''
        }}
      />
    </label>
  )
}
