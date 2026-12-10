import { ThemeSwatch } from './picker-swatches'
import { THEME_NAMES, THEMES, useTheme } from './theme'

/** Radiogroup "Màu giao diện". Full: swatches with the chosen name below. Compact: tiny swatches for the header. Renders nothing outside Noel. */
export function ThemePicker({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  const { theme, setTheme } = useTheme()
  if (!theme) return null
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div role="radiogroup" aria-label="Màu giao diện" className="flex items-center">
        {THEMES.map((t) => (
          <label
            key={t}
            title={THEME_NAMES[t]}
            className={`group relative grid cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-[-4px] has-[:focus-visible]:outline-current ${compact ? '-my-2.5 size-11' : 'h-14 w-[3.75rem]'}`}
          >
            <input type="radio" name="theme" value={t} checked={t === theme} onChange={() => setTheme(t)} className="peer sr-only" aria-label={THEME_NAMES[t]} />
            <span className={`grid place-items-center transition duration-200 ease-out motion-reduce:transition-none peer-checked:scale-110 ${t === theme ? '' : 'opacity-70 group-hover:opacity-100'}`}>
              <ThemeSwatch theme={t} selected={t === theme} size={compact ? 22 : 44} />
            </span>
          </label>
        ))}
      </div>
      {!compact && <p className="-mt-0.5 font-display text-[13px] leading-none opacity-90">{THEME_NAMES[theme]}</p>}
    </div>
  )
}
