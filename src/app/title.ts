import { watchEffect } from 'vue'

/** Keeps the document title in sync with the current view. */
export function usePageTitle(get: () => string) {
  watchEffect(() => {
    const value = get()
    if (value) document.title = value
  })
}
