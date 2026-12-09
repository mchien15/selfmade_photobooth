export type TipOs = 'macos' | 'ios'

/** One instruction per line, for the user's own OS. The iPhone labels are generic: Apple names them differently across iOS versions. */
export function tipSteps(os: TipOs, virtualBackdrop: boolean): string[] {
  if (os === 'ios') {
    return [
      'Vuốt xuống từ góc trên bên phải để mở Trung tâm điều khiển, bấm Hiệu ứng, rồi tắt Phản ứng (Reactions).',
      ...(virtualBackdrop ? ['Dùng phông ảo: tắt luôn Chân dung (Portrait).'] : []),
    ]
  }
  return [
    'Mở menu Video (biểu tượng camera xanh trên thanh menu) rồi tắt Reactions.',
    ...(virtualBackdrop ? ['Dùng phông ảo: tắt luôn Portrait và Background trong menu đó.'] : []),
  ]
}

/** One-time tip: camera effects of the OS (hand-gesture balloons) end up in the photo. */
export function TipCard({ os, virtualBackdrop, onClose }: { os: TipOs; virtualBackdrop: boolean; onClose: () => void }) {
  return (
    <div role="dialog" aria-label="Mẹo trước khi chụp" className="absolute inset-0 z-10 grid place-items-center overflow-y-auto rounded-[20px] bg-text/60 p-3">
      <div className="max-w-sm rounded-[20px] bg-bg p-5 text-text">
        <p className="text-xl font-semibold tracking-tight">Tắt Reactions trước khi chụp</p>
        {tipSteps(os, virtualBackdrop).map((line) => (
          <p key={line} className="mt-2 text-sm">{line}</p>
        ))}
        <button type="button" onClick={onClose} className="mt-4 h-10 rounded-full bg-accent px-5 text-sm text-accent-text">
          Đã hiểu
        </button>
      </div>
    </div>
  )
}
