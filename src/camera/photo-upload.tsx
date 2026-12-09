// Stub, owned by Phase 02: plain file input.
export function PhotoUpload({ onPhotos }: { onPhotos: (photos: ImageBitmap[]) => void }) {
  return (
    <input
      type="file"
      accept="image/*"
      multiple
      onChange={async (e) => onPhotos(await Promise.all([...(e.target.files ?? [])].map((f) => createImageBitmap(f))))}
    />
  )
}
