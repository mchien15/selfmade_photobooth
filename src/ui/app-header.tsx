import { ThemePicker } from '../season/theme-picker'
import { WaxSeal } from './wax-seal'

const STEPS = ['Chọn khung', 'Chụp ảnh', 'Chỉnh ảnh', 'Lưu ảnh']

const Check = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3.5 8.5l3 3 6-7" />
  </svg>
)

/** Wordmark and the four-step bar shown on capture, review and result. `step` is 1 to 4. */
export function AppHeader({ step }: { step: 1 | 2 | 3 | 4 }) {
  return (
    <header className="app-header flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 pb-1 pt-3 lg:h-16 lg:flex-nowrap lg:justify-start lg:px-8 lg:py-0">
      <div className="flex items-center gap-1">
        <p className="flex items-center gap-2 font-display text-lg font-semibold lg:text-xl"><WaxSeal className="size-7 drop-shadow-sm" />mai’s corner</p>
        <ThemePicker compact className="ml-1" />
      </div>
      <span aria-hidden="true" className="h-5 w-px bg-line max-lg:hidden" />
      <ol aria-label="Các bước" className="flex items-center gap-2 text-sm max-lg:hidden">
        {STEPS.map((name, i) => {
          const n = i + 1
          const state = n < step ? 'done' : n === step ? 'current' : 'next'
          return (
            <li key={name} aria-current={state === 'current' ? 'step' : undefined} className="flex items-center gap-2">
              {i > 0 && <span aria-hidden="true" className="step-line h-px w-6 bg-line" />}
              <span
                aria-hidden="true"
                data-state={state}
                className={`step-dot grid size-6 place-items-center rounded-full text-xs font-semibold tabular-nums ${
                  state === 'current' ? 'bg-accent text-accent-text' : state === 'done' ? 'bg-surface text-text' : 'border border-line text-muted'
                }`}
              >
                {state === 'done' ? <Check /> : n}
              </span>
              <span data-state={state} className={state === 'current' ? 'font-display text-base font-semibold' : 'text-muted'}>{name}</span>
              {state === 'done' && <span className="sr-only">đã xong</span>}
            </li>
          )
        })}
      </ol>
      <div className="w-full lg:hidden">
        <p aria-current="step" className="text-[13px]">Bước {step}/4 · <span className="font-display text-sm font-semibold">{STEPS[step - 1]}</span></p>
        <div aria-hidden="true" className="mt-1.5 flex gap-1">
          {STEPS.map((name, i) => <span key={name} data-on={i < step || undefined} className={`step-bar h-[3px] flex-1 rounded-full ${i < step ? 'bg-rose-ring' : 'bg-line'}`} />)}
        </div>
      </div>
    </header>
  )
}
