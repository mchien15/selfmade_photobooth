import type { ReactNode } from 'react'

/** Wrapper for a /debug section. The copy button collects the text of every `[data-report]` element inside. */
export function DebugSection({ title, children, report }: { title: string; children?: ReactNode; report: string }) {
  return (
    <section data-debug-section={title} className="mb-6 rounded border p-3">
      <h2 className="mb-2 font-semibold">{title}</h2>
      {children}
      <pre data-report className="mt-2 text-xs break-all whitespace-pre-wrap">{report}</pre>
    </section>
  )
}
