export interface Option {
  id: string
  label: string
  hint?: string
}
export interface OptionGroup {
  label?: string
  options: Option[]
}

/** Single-choice list, optionally in labelled groups. */
export function OptionList({ groups, value, onChange, label }: { groups: OptionGroup[]; value: string; onChange: (id: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-2">
      {groups.map((group, g) => (
        <div key={group.label ?? g} className="flex flex-col gap-1.5">
          {group.label && <p className="mt-1 text-sm text-muted">{group.label}</p>}
          <div className="flex flex-wrap gap-1.5">
            {group.options.map((o) => {
              const selected = o.id === value
              return (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChange(o.id)}
                  className={`rounded-md border px-3 py-1.5 text-left text-sm leading-tight ${selected ? 'border-accent bg-accent text-accent-text' : 'border-line bg-surface text-text hover:border-accent'}`}
                >
                  {o.label}
                  {o.hint && <span className={`block text-xs ${selected ? '' : 'text-muted'}`}>{o.hint}</span>}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
