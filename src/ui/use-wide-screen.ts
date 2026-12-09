import { useSyncExternalStore } from 'react'

const query = () => matchMedia('(min-width: 1024px)')

/** True on laptop-width screens (Tailwind `lg`). */
export const useWideScreen = () =>
  useSyncExternalStore(
    (notify) => {
      const m = query()
      m.addEventListener('change', notify)
      return () => m.removeEventListener('change', notify)
    },
    () => query().matches,
  )
