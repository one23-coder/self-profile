<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import WorldIcon from './WorldIcon.vue'

const props = defineProps<{
  title: string
  icon: 'work' | 'about' | 'music' | 'contact' | 'assistant' | 'page'
  appId: string
  startX: number
  startY: number
  startW: number
  startH: number
  zIndex: number
  focused: boolean
  minimized: boolean
  hints?: { close: string; min: string; max: string }
}>()

const emit = defineEmits<{
  focus: []
  close: []
  minimize: []
}>()

const el = ref<HTMLElement | null>(null)
const x = ref(props.startX)
const y = ref(props.startY)
const w = ref(props.startW)
const h = ref(props.startH)
const maximized = ref(false)
const dragging = ref(false)
const hidden = ref(props.minimized)
const compact = () => innerWidth <= 820 || innerHeight <= 520
let motion: Animation | undefined
let revision = 0

const style = computed(() => {
  if (maximized.value) {
    return { left: '12px', top: '46px', width: 'calc(100vw - 24px)', height: 'calc(100dvh - 136px)', zIndex: props.zIndex }
  }
  return { left: `${x.value}px`, top: `${y.value}px`, width: `${w.value}px`, height: `${h.value}px`, zIndex: props.zIndex }
})

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
// Only one transform owns the window at a time. Keep the last visible
// rectangle so a restore can reverse an in-progress minimize without jumping.
function cancelMotion() {
  revision++
  motion?.cancel()
  motion = undefined
}
function moveTo(node: HTMLElement, from: DOMRect, to: DOMRect, start: number, end: number, duration: number, finish?: () => void) {
  const bounds = node.getBoundingClientRect()
  if (reduced() || !node.animate || !bounds.width || !bounds.height) { finish?.(); return }
  const transform = (box: DOMRect) => {
    const dx = box.x + box.width / 2 - bounds.x - bounds.width / 2
    const dy = box.y + box.height / 2 - bounds.y - bounds.height / 2
    return 'translate3d('+dx+'px,'+dy+'px,0) scale('+box.width/bounds.width+','+box.height/bounds.height+')'
  }
  const anim = node.animate(
    [{transform:transform(from),opacity:start},{transform:transform(to),opacity:end}],
    {duration,easing:finish?'cubic-bezier(.42,0,.65,.32)':'cubic-bezier(.18,.82,.22,1)',fill:'both'},
  )
  motion = anim
  anim.onfinish = () => {
    if (motion !== anim) return
    finish?.()
    motion = undefined
    anim.cancel()
  }
}
function dockBox(rect:DOMRect) {
  const dock = document.querySelector('.dock-item[data-app="'+props.appId+'"] .dock-icon')?.getBoundingClientRect()
  const cx = dock ? dock.left + dock.width/2 : innerWidth/2
  const cy = dock ? dock.top + dock.height/2 : innerHeight - 36
  const k = 36 / Math.max(rect.width,rect.height,1)
  return new DOMRect(cx - rect.width*k/2,cy - rect.height*k/2,rect.width*k,rect.height*k)
}
async function setMinimized(min: boolean, first = false) {
  const node = el.value
  if (!node) return
  const current = !first && !hidden.value ? node.getBoundingClientRect() : null
  const alpha = current ? Number(getComputedStyle(node).opacity) : 0.15
  cancelMotion()
  if (min) {
    if (!current) { hidden.value = true; return }
    moveTo(node,current,dockBox(current),alpha,0.12,215,()=>{ hidden.value=true })
  } else {
    hidden.value = false
    const token = revision
    await nextTick()
    if (token !== revision || props.minimized) return
    const target = node.getBoundingClientRect()
    moveTo(node,current ?? dockBox(target),target,alpha,1,270)
    focusWindow()
  }
}

function clampToViewport() {
  cancelMotion()
  if (props.minimized) hidden.value = true
  if (compact()) { maximized.value = false; return }
  if (maximized.value) return
  const vw = window.innerWidth
  const vh = window.innerHeight
  w.value = Math.max(360, Math.min(w.value, vw - 24))
  h.value = Math.max(280, Math.min(h.value, vh - 46 - 90))
  x.value = Math.max(12, Math.min(x.value, vw - w.value - 12))
  y.value = Math.max(46, Math.min(y.value, vh - h.value - 90))
}

function focusWindow() {
  if (!props.focused || props.minimized) return
  const node = el.value
  if (!node || node.contains(document.activeElement)) return
  node.focus({ preventScroll: true })
}

function onWindowKey(e: KeyboardEvent) {
  if (!props.focused || props.minimized || e.repeat || e.defaultPrevented || document.querySelector('dialog[open]')) return
  if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return
  // Overlays own the keyboard while they are open.
  if (document.querySelector('.spot, .shortcuts')) return
  const key = e.key.toLowerCase()
  if (key === 'w') {
    e.preventDefault()
    onClose()
  } else if (key === 'm') {
    e.preventDefault()
    onMinimize()
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    toggleMax()
  }
}

onMounted(() => {
  clampToViewport()
  if (!props.minimized) void setMinimized(false,true)
  window.addEventListener('keydown', onWindowKey)
  window.addEventListener('resize', clampToViewport)
})

watch(() => props.minimized, min => { void setMinimized(min) })

watch(
  () => props.focused,
  (focused) => {
    if (focused) nextTick(focusWindow)
  },
)

onBeforeUnmount(() => {
  cancelMotion()
  window.removeEventListener('keydown', onWindowKey)
  window.removeEventListener('resize', clampToViewport)
})

/* ---------------- Drag ---------------- */

let drag: { id: number; ox: number; oy: number } | null = null

function onBarDown(e: PointerEvent) {
  emit('focus')
  if (e.button !== 0 || maximized.value || compact() || props.minimized) return
  const target = e.target as HTMLElement
  if (target.closest('button, a, input, textarea, select')) return
  cancelMotion()
  drag = { id: e.pointerId, ox: e.clientX - x.value, oy: e.clientY - y.value }
  dragging.value = true
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}

function onBarMove(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  x.value = Math.max(12, Math.min(innerWidth - w.value - 12, e.clientX - drag.ox))
  y.value = Math.max(46, Math.min(innerHeight - h.value - 90, e.clientY - drag.oy))
}

function onBarUp(e: PointerEvent) {
  if (drag?.id === e.pointerId) {
    drag = null
    dragging.value = false
  }
}

/* ---------------- Resize ---------------- */

let sizing: { id: number; sx: number; sy: number; sw: number; sh: number } | null = null

function onResizeDown(e: PointerEvent) {
  if (e.button !== 0 || maximized.value || compact() || props.minimized) return
  cancelMotion()
  sizing = { id: e.pointerId, sx: e.clientX, sy: e.clientY, sw: w.value, sh: h.value }
  emit('focus')
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  e.preventDefault()
}

function onResizeMove(e: PointerEvent) {
  if (!sizing || sizing.id !== e.pointerId) return
  const maxW = Math.max(360, window.innerWidth - Math.max(12, x.value) - 12)
  const maxH = Math.max(280, window.innerHeight - Math.max(46, y.value) - 90)
  w.value = Math.max(360, Math.min(maxW, sizing.sw + (e.clientX - sizing.sx)))
  h.value = Math.max(280, Math.min(maxH, sizing.sh + (e.clientY - sizing.sy)))
}

function onResizeUp(e: PointerEvent) {
  if (sizing?.id === e.pointerId) sizing = null
}

/* ---------------- Window buttons ---------------- */

async function toggleMax() {
  const node = el.value
  if (!node || compact() || props.minimized) return
  const before = node.getBoundingClientRect()
  const opacity = Number(getComputedStyle(node).opacity)
  cancelMotion()
  maximized.value = !maximized.value
  if (!maximized.value) clampToViewport()
  emit('focus')
  const token = revision
  await nextTick()
  if (token !== revision || props.minimized) return
  moveTo(node,before,node.getBoundingClientRect(),opacity,1,245)
}

function onDblClick(e: MouseEvent) {
  if ((e.target as HTMLElement).closest('button')) return
  toggleMax()
}

function onMinimize() {
  if (!props.minimized) emit('minimize')
}

function onClose() {
  emit('close')
}
</script>

<template>
  <article
    ref="el"
    v-show="!hidden"
    :inert="minimized"
    class="win"
    role="region"
    :aria-label="title"
    tabindex="-1"
    :class="{
      'is-max': maximized,
      'is-inactive': !focused,
      'is-dragging': dragging,
    }"
    :style="style"
    :data-app="appId"
    @pointerdown="emit('focus')"
  >
    <header
      class="win__bar"
      @pointerdown="onBarDown"
      @pointermove="onBarMove"
      @pointerup="onBarUp"
      @pointercancel="onBarUp"
      @lostpointercapture="onBarUp"
      @dblclick="onDblClick"
    >
      <div class="win__dots">
        <button type="button" class="win-dot win-dot--close" :aria-label="hints?.close ?? 'Close window'" :data-tip="hints?.close ?? 'Close window'" @click.stop="onClose"><span>×</span></button>
        <button type="button" class="win-dot win-dot--min" :aria-label="hints?.min ?? 'Minimize window'" :data-tip="hints?.min ?? 'Minimize window'" @click.stop="onMinimize"><span>−</span></button>
        <button type="button" class="win-dot win-dot--max" :aria-pressed="maximized" :aria-label="hints?.max ?? 'Maximize window'" :data-tip="hints?.max ?? 'Maximize window'" @click.stop="toggleMax"><span>{{ maximized ? '−' : '+' }}</span></button>
      </div>
      <div class="win__title">
        <span class="win__icon" aria-hidden="true"><WorldIcon :name="icon" /></span>
        {{ title }}
      </div>
      <div class="win__bar-end"><slot name="barEnd" /></div>
    </header>
    <div class="win__body">
      <slot />
    </div>
    <div
      v-if="!maximized"
      class="win__resize"
      aria-hidden="true"
      @pointerdown="onResizeDown"
      @pointermove="onResizeMove"
      @pointerup="onResizeUp"
      @pointercancel="onResizeUp"
      @lostpointercapture="onResizeUp"
    ></div>
  </article>
</template>
