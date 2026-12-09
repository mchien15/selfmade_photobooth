import { useEffect, useRef } from 'react'

export interface ShortcutHandlers {
  onShoot(): void
  onCancel(): void
  onRetake(): void
  /** Enter, when no control has focus. */
  onKeep(): void
}

const TEXT_INPUT_TYPES = new Set(['radio', 'checkbox', 'range', 'button', 'submit', 'file'])

/** True when the key press belongs to a field the user is typing into. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return true
  return target instanceof HTMLInputElement && !TEXT_INPUT_TYPES.has(target.type)
}

/** Space shoots, Enter keeps the shot just taken (both only when no control has focus), Esc cancels, R retakes. Ignored while typing or with a modifier key held. */
export function useShortcuts(handlers: ShortcutHandlers, enabled = true): void {
  const ref = useRef(handlers)
  ref.current = handlers
  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      const action = { ' ': 'onShoot', Enter: 'onKeep', Escape: 'onCancel', r: 'onRetake', R: 'onRetake' }[e.key] as keyof ShortcutHandlers | undefined
      // A focused button or link takes Space and Enter itself; inputs (cards, pills, toggles) do not.
      const onControl = e.target instanceof HTMLElement && !!e.target.closest('button, a, summary')
      if (!action || (onControl && (e.key === ' ' || e.key === 'Enter'))) return
      // Space on a focused button would also click it on keyup: cancel both.
      if (e.key === ' ') e.preventDefault()
      if (e.type === 'keydown' && !e.repeat) ref.current[action]()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
    }
  }, [enabled])
}
