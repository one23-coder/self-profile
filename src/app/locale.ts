import { computed, ref } from 'vue'

export type Locale = 'zh-CN' | 'en'

const STORAGE_KEY = 'pei:locale'

function readStoredLocale(): Locale | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'zh-CN' || value === 'en' ? value : null
  } catch {
    return null
  }
}

/**
 * Chinese is the default surface, including the opening. English is a full
 * translation one click away at the intro (and everywhere else); a saved
 * choice always wins over this default.
 */
const locale = ref<Locale>(readStoredLocale() ?? 'zh-CN')

/** True once the visitor has made an explicit language choice (not the default). */
const explicit = ref<boolean>(Boolean(readStoredLocale()))

export function hasExplicitLocale(): boolean {
  return explicit.value
}

export function useLocale() {
  const isZh = computed(() => locale.value === 'zh-CN')

  function setLocale(next: Locale) {
    locale.value = next
    explicit.value = true
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* storage unavailable: applies to this session only */
    }
  }

  return { locale, isZh, setLocale, hasExplicitLocale }
}
