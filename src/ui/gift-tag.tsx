import type { ReactNode } from 'react'

/** Twine from a nail down to a bow tied through the tag's hole; `len` is the string length in px. */
const Twine = ({ len, className = '' }: { len: number; className?: string }) => (
  <svg
    viewBox={`0 0 64 ${len + 20}`}
    aria-hidden="true"
    className={`pointer-events-none absolute left-1/2 w-16 -translate-x-1/2 overflow-visible ${className}`}
    style={{ height: len + 20, top: 14 - len }}
    fill="none"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={`M32 4C24 ${4 + len * 0.3} 26 ${4 + len * 0.77} 32 ${len + 2}M32 4C40 ${4 + len * 0.3} 38 ${4 + len * 0.77} 32 ${len + 2}`} stroke="#7a5a45" strokeWidth="1.4" />
    <circle cx="32" cy="3" r="2.2" fill="#3b2a26" />
    <g transform={`translate(0 ${len - 60})`}>
      <path d="M32 63C21 53 11 57 14 63c3 6 14 4 18 0Zm0 0c11-10 21-6 18 0-3 6-14 4-18 0Z" fill="#6b1a1e" stroke="#6b1a1e" strokeWidth="1.6" />
      <path d="M31 65c-2 7-6 10-10 12m12-12c2 7 6 10 10 12" stroke="#6b1a1e" strokeWidth="2.2" />
      <circle cx="32" cy="63" r="3" fill="#8a2a30" stroke="#6b1a1e" strokeWidth="1" />
    </g>
  </svg>
)

/** Kraft gift tag hung by twine: the action column sits on it. Text on it uses the on-kraft tones so contrast holds. */
export function GiftTag({ children }: { children: ReactNode }) {
  return (
    <div className="relative mx-auto mt-14 w-full max-w-[420px] lg:my-auto origin-top rotate-[1deg] [--line:#b58f66] [--muted:var(--on-kraft)] [filter:drop-shadow(0_8px_10px_rgb(59_42_38/0.22))] max-lg:mt-5">
      <div className="tag-clip kraft-dark rounded-b-2xl p-[3px]">
        <div className="tag-clip-inner kraft flex flex-col gap-2.5 rounded-b-[13px] px-5 pb-5 pt-9 lg:gap-3 lg:pt-14">
          <span aria-hidden="true" className="absolute left-1/2 top-[15px] size-3.5 -translate-x-1/2 rounded-full bg-bg ring-[3px] ring-[#fffaf5]/55 shadow-[inset_0_1px_2px_rgb(59_42_38/0.45)]" />
          {children}
        </div>
      </div>
      <Twine len={60} className="max-lg:hidden" />
      <Twine len={28} className="lg:hidden" />
    </div>
  )
}
