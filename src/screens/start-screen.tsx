import { SeasonDecor } from '../season/season-decor'

function Star({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`absolute fill-gold ${className}`}>
      <path d="M12 1.5c.9 5.6 4.9 9.6 10.5 10.5-5.6.9-9.6 4.9-10.5 10.5C11.1 16.9 7.1 12.9 1.5 12 7.1 11.1 11.1 7.1 12 1.5Z" />
    </svg>
  )
}

export function StartScreen({ onStart }: { onStart: () => void }) {
  return (
    <main className="relative mx-auto grid min-h-dvh max-w-5xl items-center gap-10 overflow-hidden px-6 py-10 lg:grid-cols-[1fr_auto] lg:gap-20">
      <SeasonDecor place="start" />
      <div>
        <h1 className="font-display text-5xl leading-tight text-text lg:text-7xl">Photobooth</h1>
        <p className="mt-4 max-w-md text-lg text-muted">
          Chụp một dải ảnh nhỏ xinh ngay trên trình duyệt: chọn khung, chọn phông, đếm ngược rồi lưu về máy. Ảnh chỉ nằm trên máy của bạn.
        </p>
        <button
          type="button"
          onClick={onStart}
          className="mt-8 rounded-full bg-accent px-8 py-3.5 text-lg font-semibold text-accent-text hover:brightness-110"
        >
          Bắt đầu chụp
        </button>
        <p className="mt-3 text-sm text-muted">Trình duyệt sẽ xin quyền dùng camera sau khi bạn bấm nút.</p>
      </div>
      <div aria-hidden="true" className="relative mx-auto w-44 rotate-3 rounded-sm bg-accent p-3 pb-12 shadow-md lg:w-52">
        {[0, 1, 2].map((i) => (
          <div key={i} className="mb-3 aspect-[5/4] bg-bg last:mb-0" />
        ))}
        <Star className="-left-5 top-8 size-8" />
        <Star className="-right-3 top-1/2 size-5" />
        <Star className="bottom-3 right-5 size-6" />
      </div>
    </main>
  )
}
