<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { probeGpu } from '@/app/webgl'
import { projects } from '@/data/products'
import { worldStations, worldText, type WorldStation, type WorldStationId } from '@/data/world'
import { mountWorld, type WorldControl, type WorldHandle } from './world-scene'

const props = defineProps<{
  night: boolean
  zh: boolean
  started: boolean
  inputEnabled: boolean
  paused: boolean
}>()

const emit = defineEmits<{
  enter: [station: WorldStation]
  near: [id: WorldStationId | null]
  drive: []
  ready: []
  unavailable: []
}>()

const host = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const knobEl = ref<HTMLElement | null>(null)
const near = ref<WorldStationId | null>(null)

const copy = computed(() => worldText(props.zh))

const labelItems = computed(() => {
  const c = copy.value
  return worldStations.map((station) => {
    if (station.id === 'about') return { station, kicker: c.labels.aboutKicker, name: c.labels.aboutName }
    if (station.id === 'work') {
      return {
        station,
        kicker: c.labels.workKicker.replace('{n}', String(projects.length)),
        name: c.labels.workName,
      }
    }
    if (station.id === 'music') return { station, kicker: c.labels.collectionKicker, name: c.labels.collectionName }
    if (station.id === 'contact') return { station, kicker: c.labels.contactKicker, name: c.labels.contactName }
    if (station.id === 'assistant') return { station, kicker: c.labels.assistantKicker, name: c.labels.assistantName }
    return { station, kicker: c.labels.lampKicker, name: props.night ? c.labels.lampNight : c.labels.lampDay }
  })
})

function openStation(station: WorldStation) {
  if (!props.started || !props.inputEnabled) return
  emit('enter', station)
}

/* ---------------- Floating labels ---------------- */

const labelDom: Partial<Record<WorldStationId, HTMLElement | null>> = {}
let handle: WorldHandle | null = null

function bindLabel(id: WorldStationId, el: unknown) {
  const node = (el as HTMLElement | null) ?? null
  labelDom[id] = node
  handle?.setLabel(id, node)
}

/* ---------------- Driving input ---------------- */

const keys = new Set<string>()
const stick = { x: 0, y: 0 }
const boostTouch = ref(false)
let stickId: number | null = null
let stickCx = 0
let stickCy = 0

function stickDown(e: PointerEvent) {
  if (!props.inputEnabled) return
  emit('drive')
  const pad = e.currentTarget as HTMLElement
  const box = pad.getBoundingClientRect()
  stickCx = box.left + box.width / 2
  stickCy = box.top + box.height / 2
  stickId = e.pointerId
  pad.setPointerCapture(e.pointerId)
  stickMove(e)
}

function stickMove(e: PointerEvent) {
  if (stickId !== e.pointerId) return
  const max = 42
  let dx = e.clientX - stickCx
  let dy = e.clientY - stickCy
  const dist = Math.hypot(dx, dy)
  if (dist > max) {
    dx = (dx / dist) * max
    dy = (dy / dist) * max
  }
  stick.x = dx / max
  stick.y = dy / max
  if (knobEl.value) knobEl.value.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`
  e.preventDefault()
}

function stickUp(e: PointerEvent) {
  if (stickId !== e.pointerId) return
  stickId = null
  stick.x = 0
  stick.y = 0
  if (knobEl.value) knobEl.value.style.transform = 'translate(0px, 0px)'
}

function boostDown(e: PointerEvent) {
  if (!props.inputEnabled) return
  emit('drive')
  boostTouch.value = true
  try {
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  } catch {
    /* Synthetic pointer events have no capture target. */
  }
}

function boostUp() {
  boostTouch.value = false
}

function clearInput() {
  keys.clear()
  stick.x = 0
  stick.y = 0
  stickId = null
  boostTouch.value = false
  if (knobEl.value) knobEl.value.style.transform = 'translate(0px, 0px)'
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

function onKeyDown(e: KeyboardEvent) {
  if (!props.started || !props.inputEnabled) return
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (isTyping(e.target)) return
  const target = e.target instanceof HTMLElement ? e.target : null
  if ((e.key === 'Enter' || e.key === ' ') && target?.closest('button, a')) return
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    emit('drive')
    keys.add(e.code)
    return
  }
  const move = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']
  if (move.includes(e.code)) {
    emit('drive')
    keys.add(e.code)
    e.preventDefault()
    return
  }
  if ((e.code === 'KeyE' || e.code === 'Enter') && near.value) {
    const station = worldStations.find((item) => item.id === near.value)
    if (station) {
      e.preventDefault()
      emit('enter', station)
    }
  }
}

function onKeyUp(e: KeyboardEvent) {
  keys.delete(e.code)
}

watch(
  () => props.inputEnabled,
  (on) => {
    if (!on) clearInput()
  },
)

watch(
  () => props.paused,
  (on) => {
    if (on) clearInput()
  },
)

watch(near, (id) => {
  emit('near', id)
})

const speed = ref(0)
const control: WorldControl = {
  onReady: () => emit('ready'),
  onSpeed: value => { speed.value = value },
  night: () => props.night,
  started: () => props.started,
  inputEnabled: () => props.inputEnabled,
  paused: () => props.paused,
  keys,
  stick,
  boostTouch: () => boostTouch.value,
  onNear: (id) => {
    near.value = id
  },
}

let unmounted = false
onMounted(async () => {
  const el = host.value
  const target = canvas.value
  if (!el || !target) return
  const gpu = probeGpu()
  if (!gpu.ok) {
    emit('unavailable')
    return
  }
  try {
    // Canvas-painted lettering (signs, badge, postcard) should use the real faces.
    const [THREE, { RoundedBoxGeometry }, { RoomEnvironment }] = await Promise.all([
      import('three'),
      import('three/examples/jsm/geometries/RoundedBoxGeometry.js'),
      import('three/examples/jsm/environments/RoomEnvironment.js'),
      Promise.race([document.fonts?.ready, new Promise(resolve => setTimeout(resolve, 500))]),
    ])
    if (unmounted) return
    handle = mountWorld({
      THREE,
      RoundedBox: RoundedBoxGeometry,
      RoomEnvironment,
      software: gpu.software,
      host: el,
      canvas: target,
      control,
    })
    for (const station of worldStations) {
      handle.setLabel(station.id, labelDom[station.id] ?? null)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', clearInput)
  } catch (err) {
    console.warn('Using the static island background.', err)
    emit('unavailable')
  }
})

onBeforeUnmount(() => {
  unmounted = true
  handle?.dispose()
  handle = null
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  window.removeEventListener('blur', clearInput)
})
</script>

<template>
  <div
    ref="host"
    class="world-stage"
    :class="{ 'is-night': night }"
    :data-input-enabled="String(inputEnabled)"
  >
    <canvas
      ref="canvas"
      @webglcontextlost.prevent="emit('unavailable')"
      class="world-stage__canvas"
      role="img"
      :aria-label="
        zh
          ? '一座小岛，上面有工作室、作品馆、唱片店、邮局和灯塔。可以开着橙色小车逛。'
          : 'A small island with a studio, a work hall, a record shop, a post office and a lighthouse. Drive the orange car around it.'
      "
    ></canvas>

    <div v-if="started && inputEnabled && speed" class="speed-meter" aria-hidden="true">
      <strong>{{speed}}</strong> km/h
      <i :style="{width:Math.min(100,speed/78*100)+'%'}"></i>
    </div>
    <div class="world-labels">
      <button
        v-for="item in labelItems"
        :key="item.station.id"
        :ref="(el) => bindLabel(item.station.id, el)"
        tabindex="-1"
        type="button"
        class="station-label"
        :class="{ 'is-near': near === item.station.id, 'is-lamp': item.station.app === 'lamp', 'is-work':item.station.app === 'work' }"
        @click="openStation(item.station)"
      >
        <span class="station-label__kicker">{{ item.kicker }}</span>
        <span class="station-label__row">
          <strong class="station-label__name">{{ item.name }}</strong>
          <kbd v-if="near === item.station.id" class="station-label__key">E</kbd>
        </span>
      </button>
    </div>

    <div
      v-if="started"
      class="world-stick"
      :class="{ 'is-off': !inputEnabled }"
      aria-hidden="true"
      @pointerdown="stickDown"
      @pointermove="stickMove"
      @pointerup="stickUp"
      @pointercancel="stickUp"
    >
      <div ref="knobEl" class="world-stick__knob"></div>
    </div>

    <button
      v-if="started"
      type="button"
      class="world-boost"
      :class="{ 'is-off': !inputEnabled }"
      :aria-label="zh ? '加速' : 'Boost'"
      @pointerdown="boostDown"
      @pointerup="boostUp"
      @pointercancel="boostUp"
    >
      {{ zh ? '加速' : 'Boost' }}
    </button>
  </div>
</template>
