import { computed, nextTick, reactive, ref } from 'vue'
import type { WorldAppId } from '@/data/world'

export const sizes: Record<WorldAppId, [number, number]> = {
  work: [1090, 745], about: [670, 655], music: [640, 610],
  contact: [510, 340], assistant: [600, 640],
}
export const order = Object.keys(sizes) as WorldAppId[]

interface Panel {
  id: WorldAppId
  open: boolean
  min: boolean
  projectId?: string
}

export function usePanels() {
  // Only the foreground panel is interactive. Minimized panels retain their Vue instances.
  const focused = ref<WorldAppId | null>(null)
  const windows = reactive(Object.fromEntries(order.map(id => [
    id, { id, open:false, get min() { return this.open && focused.value !== id } },
  ])) as Record<WorldAppId, Panel>)
  const windowList = computed(() => order.map(id => windows[id]).filter(win => win.open))
  const focusedWindow = computed(() => focused.value ? windows[focused.value] : null)
  const anyWindow = computed(() => focused.value !== null)

  function activate(id:WorldAppId) {
    windows[id].open = true
    focused.value = id
  }

  function dismiss(id:WorldAppId, close:boolean) {
    const panel = document.querySelector(`.win[data-app="${id}"]`)
    const restore = panel?.contains(document.activeElement)
    if (close) windows[id].open = false
    if (focused.value === id) focused.value = null
    if (restore) nextTick(() => {
      const dock = document.querySelector<HTMLElement>(`.dock-item[data-app="${id}"]`)
      if (!focused.value && dock && !dock.closest('[inert]')) dock.focus({ preventScroll:true })
    })
  }

  function closeAll() {
    for (const id of order) windows[id].open = false
    focused.value = null
  }

  return { windows, windowList, focused, focusedWindow, anyWindow, activate, closeAll,
    minimizeApp:(id:WorldAppId) => dismiss(id,false),
    closeApp:(id:WorldAppId) => dismiss(id,true) }
}
