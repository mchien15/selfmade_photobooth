/** One-time tip about macOS/iOS camera effects that end up in the photo. */
export function TipCard({ virtualBackdrop, onClose }: { virtualBackdrop: boolean; onClose: () => void }) {
  return (
    <div role="dialog" aria-label="Mẹo trước khi chụp" className="absolute inset-0 grid place-items-center bg-text/60 p-4">
      <div className="max-w-sm rounded-lg bg-surface p-5 text-text shadow-lg">
        <p className="font-display text-xl">Tắt Reactions trước khi chụp</p>
        <p className="mt-2 text-sm">
          Mở menu Video (biểu tượng camera xanh trên thanh menu) rồi tắt Reactions. Nếu không, giơ tay chữ V sẽ có bóng bay bay vào ảnh.
        </p>
        {virtualBackdrop && <p className="mt-2 text-sm">Khi dùng phông ảo, hãy tắt luôn Portrait và Background trong menu đó.</p>}
        <button type="button" onClick={onClose} className="mt-4 rounded-full bg-accent px-5 py-2 text-sm text-accent-text">
          Đã hiểu
        </button>
      </div>
    </div>
  )
}
