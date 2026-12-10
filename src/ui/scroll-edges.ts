import { useEffect, type RefObject } from 'react'

/** Marks a scroller: `data-start` at its start, `data-end` at its end (also when nothing overflows). CSS fades the edge that still has more to scroll. */
export const markScrollEdges = (el: HTMLElement) => {
  el.toggleAttribute('data-start', el.scrollLeft < 1 && el.scrollTop < 1)
  el.toggleAttribute('data-end', el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 && el.scrollTop + el.clientHeight >= el.scrollHeight - 1)
}

/** Keeps the marks right on scroll, resize and content changes (chips, tabs and cards come and go). */
export function useScrollEdges(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current!
    const update = () => markScrollEdges(el)
    update()
    el.addEventListener('scroll', update, { passive: true })
    const resize = new ResizeObserver(update)
    resize.observe(el)
    const mutation = new MutationObserver(update)
    mutation.observe(el, { childList: true, subtree: true })
    return () => {
      el.removeEventListener('scroll', update)
      resize.disconnect()
      mutation.disconnect()
    }
  }, [ref])
}
