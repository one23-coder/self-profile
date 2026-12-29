import { ref, watch } from 'vue'
import type { EditionMode } from '@/data/after-class'

const KEY = 'pei:mode'

function read(): EditionMode {
  try {
    return localStorage.getItem(KEY) === 'night' ? 'night' : 'day'
  } catch {
    return 'day'
  }
}

/**
 * One room, two lights. The home page, the header switch and every inner page
 * read the same ref, so the mode survives navigation and reloads.
 */
const mode = ref<EditionMode>(read())

watch(mode, (value) => {
  try {
    localStorage.setItem(KEY, value)
  } catch {
    /* Private browsing may disable storage; the mode still works in memory. */
  }
})

export function useEditionMode() {
  return {
    mode,
    toggle() {
      mode.value = mode.value === 'day' ? 'night' : 'day'
    },
  }
}
