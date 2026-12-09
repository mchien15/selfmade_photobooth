import type { FrameField } from '../contracts'
import { OptionList } from './option-list'

/** Inputs for the frame's fields. An empty value means the frame prints `defaultValue`. */
export function FieldInputs({ fields, values, onChange }: { fields: FrameField[]; values: Record<string, string>; onChange: (id: string, value: string) => void }) {
  return (
    <>
      {fields.map((f) =>
        f.kind === 'choice' ? (
          <div key={f.id} className="flex flex-col gap-2">
            <h2 className="font-semibold">{f.label}</h2>
            <OptionList
              label={f.label}
              groups={[{ options: (f.options ?? []).map((o) => ({ id: o, label: o })) }]}
              value={values[f.id] || f.defaultValue}
              onChange={(v) => onChange(f.id, v)}
            />
          </div>
        ) : (
          <label key={f.id} className="flex flex-col gap-2">
            <span className="font-semibold">{f.label}</span>
            <input
              type="text"
              value={values[f.id] ?? ''}
              maxLength={f.maxLength}
              placeholder={f.placeholder ?? f.defaultValue}
              onChange={(e) => onChange(f.id, e.target.value)}
              className="rounded-md border border-line bg-surface px-3 py-2 placeholder:text-muted"
            />
          </label>
        ),
      )}
    </>
  )
}
