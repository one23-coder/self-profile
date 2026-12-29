<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useLocale } from '@/app/locale'
import { useEditionMode } from '@/app/mode'
import { usePageTitle } from '@/app/title'
import { unlockGuideAudio, useGuide } from '@/app/guide'
import { albums, playlist, favourites, selectedRecord, playRecord, covers, current, activeRecord, playing, available, stepRecord, toggleRecord, expanded } from '@/app/record-player'
import type { EditionMode } from '@/data/after-class'
import { projects, roles, school, target } from '@/data/products'
import {
  voiceGuideAvailable,
  worldStations,
  worldText,
  type WorldAppId,
  type WorldStation,
  type WorldStationId,
} from '@/data/world'
import type { LocalizedText } from '@/data/types'
import WorldStage from '@/components/world/WorldStage.vue'
import AppWindow from '@/components/world/AppWindow.vue'
import WorldApps from '@/components/world/WorldApps.vue'
import WorldIcon from '@/components/world/WorldIcon.vue'

type IconName =
  | 'work'
  | 'about'
  | 'music'
  | 'contact'
  | 'assistant'
  | 'page'
  | 'sun'
  | 'moon'
  | 'arrow'
  | 'spark'
  | 'car'
  | 'lamp'
  | 'search'
  | 'play'
  | 'pause'
  | 'prev'
  | 'next'
  | 'volume'
  | 'volumeOff'
  | 'help'

const router = useRouter()
const route = useRoute()
const { locale, setLocale } = useLocale()
const { mode } = useEditionMode()
const zh = computed(() => locale.value === 'zh-CN')
const night = computed(() => mode.value === 'night')
const copy = computed(() => worldText(zh.value))

usePageTitle(() => (zh.value ? '裴家祥的产品作品集' : 'Jiaxiang Pei | Product Portfolio'))

const pick = (text: LocalizedText | undefined) =>
  text ? (zh.value ? text['zh-CN'] ?? text.en : text.en ?? text['zh-CN']) ?? '' : ''

/** On phones the keyboard sheet and Kbd glyphs are replaced with touch copy. */
const compact = ref(typeof window !== 'undefined' && window.innerWidth <= 820)

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(`${navigator.platform} ${navigator.userAgent}`)
const modKey = isMac ? '⌘' : 'Ctrl'
const shortcutGroups = computed(() =>
  copy.value.shortcuts.groups.map((group) => ({
    title: group.title,
    items: group.items.map((item) => ({ ...item, keys: item.keys.replace(/⌘/g, modKey) })),
  })),
)
const windowHints = computed(() => {
  const hints = copy.value.shortcuts.windowHints
  const withMod = (text: string) => text.replace(/⌘/g, modKey)
  return { close: withMod(hints.close), min: withMod(hints.min), max: withMod(hints.max) }
})

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const isTypingTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

/* ---------------- Window manager ---------------- */

interface WinState {
  id: WorldAppId
  open: boolean
  min: boolean
  z: number
  x: number
  y: number
  w: number
  h: number
  projectId?: string
}

const windows = reactive<Record<WorldAppId, WinState>>({
  work: { id: 'work', open: false, min: false, z: 0, x: 0, y: 0, w: 950, h: 700 },
  about: { id: 'about', open: false, min: false, z: 0, x: 0, y: 0, w: 610, h: 620 },
  music: { id: 'music', open: false, min: false, z: 0, x: 0, y: 0, w: 640, h: 610 },
  contact: { id: 'contact', open: false, min: false, z: 0, x: 0, y: 0, w: 540, h: 470 },
  assistant: { id: 'assistant', open: false, min: false, z: 0, x: 0, y: 0, w: 600, h: 640 },
})

const staticIsland = ref(false)
const order: WorldAppId[] = ['work', 'about', 'music', 'contact', 'assistant']
const windowList = computed(() => order.map((id) => windows[id]).filter((win) => win.open))
const anyWindow = computed(() => windowList.value.some((win) => !win.min))
const focusedWindow = computed(
  () => windowList.value.filter((win) => !win.min).sort((a, b) => b.z - a.z)[0] ?? null,
)
const paused = computed(() => anyWindow.value)

const SIZES: Record<WorldAppId, [number, number]> = {
  work: [1090, 745],
  about: [670, 655],
  music: [640, 610],
  contact: [510, 340],
  assistant: [600, 640],
}
const OFFSETS: Record<WorldAppId, [number, number]> = {
  work: [0, -6],
  about: [84, -14],
  music: [56, 8],
  contact: [96, 18],
  assistant: [44, -10],
}

let zTop = 10
const focused = ref<WorldAppId | null>(null)
const launching = ref<WorldAppId | null>(null)
let launchTimer = 0

function place(id: WorldAppId) {
  const [bw, bh] = SIZES[id]
  const vw = window.innerWidth
  const vh = window.innerHeight
  const w = Math.max(320, Math.min(bw, vw - 28))
  const h = Math.max(300, Math.min(bh, vh - 138))
  const openCount = windowList.value.filter((win) => !win.min).length
  let x = (vw - w) / 2 + OFFSETS[id][0] + openCount * 26
  let y = (vh - h) / 2 - 4 + OFFSETS[id][1] + openCount * 18
  x = Math.max(12, Math.min(vw - w - 12, x))
  y = Math.max(48, Math.min(vh - h - 86, y))
  return { x, y, w, h }
}

function bounce(id: WorldAppId) {
  launching.value = id
  clearTimeout(launchTimer)
  launchTimer = window.setTimeout(() => {
    if (launching.value === id) launching.value = null
  }, 620)
}

function openApp(id: WorldAppId, opts: { projectId?: string } = {}) {
  const win = windows[id]
  if (id === 'work' && opts.projectId) projectJump.value = undefined
  if (id === 'work') win.projectId = opts.projectId ?? win.projectId ?? projects[0]!.id
  const wasClosed = !win.open
  const wasMin = win.open && win.min
  if (wasClosed) Object.assign(win, place(id))
  win.open = true
  win.min = false
  win.z = ++zTop
  focused.value = id
  hintVisible.value = false
  islandPinned.value = false
  if (wasClosed || wasMin) bounce(id)
}

function setWorkProject(projectId: string) {
  if (!projects.some((item) => item.id === projectId)) return
  windows.work.projectId = projectId
}

function focusApp(id: WorldAppId) {
  if (focused.value === id) return
  windows[id].z = ++zTop
  focused.value = id
}

function topVisibleId(exclude?: WorldAppId): WorldAppId | null {
  const next = windowList.value
    .filter((win) => !win.min && win.id !== exclude)
    .sort((a, b) => b.z - a.z)[0]
  return next?.id ?? null
}

function focusDockFor(id: WorldAppId) {
  nextTick(() => {
    const dock = document.querySelector<HTMLElement>(`.dock-item[data-app="${id}"]`)
    if (dock && !dock.closest('[inert]')) dock.focus({ preventScroll: true })
  })
}

function closeApp(id: WorldAppId) {
  const focusInside = Boolean(document.querySelector(`.win[data-app="${id}"]`)?.contains(document.activeElement))
  const win = windows[id]
  win.open = false
  win.min = false
  if (focused.value === id) focused.value = topVisibleId(id)
  if (focusInside && !focused.value) focusDockFor(id)
}

function minimizeApp(id: WorldAppId) {
  const focusInside = Boolean(document.querySelector(`.win[data-app="${id}"]`)?.contains(document.activeElement))
  const win = windows[id]
  if (!win.open) return
  win.min = true
  if (focused.value === id) focused.value = topVisibleId(id)
  if (focusInside && !focused.value) focusDockFor(id)
}

function toggleDock(id: WorldAppId) {
  islandPinned.value = false
  islandPeek.value = false
  openApp(id)
}

function closeAll() {
  for (const id of order) {
    windows[id].open = false
    windows[id].min = false
  }
  focused.value = null
}

function onAssistantAction(kind: string, value: string) {
  if (kind === 'project' && projects.some(p => p.id === value)) openApp('work', {projectId:value})
  if (kind === 'app' && order.includes(value as WorldAppId)) openApp(value as WorldAppId)
}

/* ---------------- Spotlight (⌘K) ---------------- */

interface SpotlightItem {
  id: string
  group: 'apps' | 'projects' | 'actions'
  label: string
  keywords?: string
  sub?: string
  icon: IconName
  /** Opening an app or project from the intro also enters the room. */
  enters?: boolean
  run: () => void
}

const spotlightOpen = ref(false)
const spotlightQuery = ref('')
const spotlightIndex = ref(0)
const spotlightInput = ref<HTMLInputElement | null>(null)
const shortcutsOpen = ref(false)

const projectJump = ref<{index:number}>()
const normalizeSearch = (value:string) => value.toLowerCase().replace(/[\s·\-_/&—’']+/g, '')
const spotlightItems = computed<SpotlightItem[]>(() => {
  const c = copy.value
  const s = c.spotlight
  const query = normalizeSearch(spotlightQuery.value)
  const records = query ? [...playlist.value,...favourites.filter(i=>!available(i))] : []
  const items: SpotlightItem[] = [
    { id: 'app-work', group: 'apps', label: s.work, icon: 'work', enters: true, run: () => openApp('work') },
    { id: 'app-about', group: 'apps', label: s.about, keywords: ['简历 实习 经历 求职 教育 resume internship',...roles.flatMap(r=>[r.company.en,r.company['zh-CN'],r.title['zh-CN'],r.title.en]),...Object.values(school),...Object.values(target)].join(' '), icon: 'about', enters: true, run: () => openApp('about') },
    { id: 'app-music', group: 'apps', label: s.music, icon: 'music', enters: true, run: () => openApp('music') },
    { id: 'app-contact', group: 'apps', label: s.contact, icon: 'contact', enters: true, run: () => openApp('contact') },
    {
      id: 'app-assistant',
      group: 'apps',
      label: zh.value ? '问问小助手' : 'Ask the assistant',
      sub: zh.value ? '作品、简历和联系方式' : 'Products, background and contact',
      icon: 'assistant',
      enters: true,
      run: () => openApp('assistant'),
    },
    ...records.map((index): SpotlightItem => ({
      id: 'song-' + index, group: 'apps', icon: 'music', label: albums[index]!.title,
      sub: albums[index]!.source + (available(index) ? (zh.value?'　播放':' · Play') : (zh.value?'　收藏':' · Favourite')), enters: true,
      run: () => {
        selectedRecord.value=index
        openApp('music')
        if(available(index)) void playRecord(index)
      },
    })),
    ...projects.map(
      (project): SpotlightItem => ({
        id: `project-${project.id}`,
        group: 'projects',
        label: pick(project.shortTitle),
        keywords: [...Object.values(project.shortTitle),...Object.values(project.category),
          ...project.steps.flatMap(step=>[...Object.values(step.tab),...Object.values(step.title)])].join(' '),
        sub: `${pick(project.category)}`,
        icon: 'spark',
        enters: true,
        run: () => {
          openApp('work', { projectId: project.id })
          const index = query ? project.steps.findIndex(step =>
            [...Object.values(step.tab),...Object.values(step.title)].some(text=>normalizeSearch(text).includes(query))) : -1
          if (index>=0) projectJump.value={index}
        },
      }),
    ),
    {
      id: 'act-light',
      group: 'actions',
      label: night.value ? s.toggleDay : s.toggleNight,
      icon: night.value ? 'sun' : 'moon',
      run: () => toggleMode(),
    },
    ...(voiceGuideAvailable ? [{
      id: 'act-voice',
      group: 'actions',
      label: voiceEnabled.value
        ? zh.value
          ? '关闭语音导览'
          : 'Turn the voice guide off'
        : zh.value
          ? '打开语音导览'
          : 'Turn the voice guide on',
      icon: voiceEnabled.value ? 'volume' : 'volumeOff',
      run: () => toggleVoice(),
    } satisfies SpotlightItem] : []),
    {
      id: 'act-shortcuts',
      group: 'actions',
      label: c.shortcuts.title,
      icon: 'help',
      run: () => openShortcuts(),
    },
    { id: 'act-close', group: 'actions', label: s.closeAll, icon: 'arrow', run: () => closeAll() },
    { id: 'act-lang', group: 'actions', label: s.toggleLang, icon: 'spark', run: () => toggleLocale() },
  ]
  if (!query) return items
  return items.filter((item) =>
    normalizeSearch(`${item.label} ${item.sub ?? ''} ${item.id} ${item.keywords ?? ''}`).includes(query),
  )
})

const spotlightGroups = computed(() => {
  const c = copy.value
  const groups: [SpotlightItem['group'], string][] = [
    ['apps', c.spotlight.apps],
    ['projects', c.spotlight.projects],
    ['actions', c.spotlight.actions],
  ]
  let index = 0
  return groups
    .map(([id, label]) => ({
      id,
      label,
      items: spotlightItems.value
        .filter((item) => item.group === id)
        .map((item) => ({ ...item, index: index++ })),
    }))
    .filter((group) => group.items.length > 0)
})

watch(spotlightQuery, () => {
  spotlightIndex.value = 0
  nextTick(() => document.querySelector('.spot__results')?.scrollTo({ top: 0 }))
})

const overlayOpen = computed(() => spotlightOpen.value || shortcutsOpen.value)
let overlayTrigger: HTMLElement | null = null

function isUsableFocus(target: HTMLElement | null): target is HTMLElement {
  if (!target || !target.isConnected || target.closest('[inert]')) return false
  const rect = target.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0 && getComputedStyle(target).visibility !== 'hidden'
}

function captureOverlayTrigger() {
  const active = document.activeElement
  overlayTrigger =
    active instanceof HTMLElement && active !== document.body && active !== document.documentElement
      ? active
      : null
}

function focusFallback() {
  const candidates = ['.boot__work', '.dock-item[data-app="work"]', '.win[data-app="work"]', '.os-brand']
  for (const selector of candidates) {
    const target = document.querySelector<HTMLElement>(selector)
    if (isUsableFocus(target)) {
      target.focus({ preventScroll: true })
      return
    }
  }
}

function restoreOverlayFocus() {
  const target = overlayTrigger
  overlayTrigger = null
  nextTick(() => {
    if (isUsableFocus(target)) target.focus({ preventScroll: true })
    else focusFallback()
  })
}

function focusablesIn(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => isUsableFocus(el))
}

/** Keep Tab inside the modal layer; background windows and the island are inert. */
function trapOverlayFocus(e: KeyboardEvent, selector: string): boolean {
  if (e.key !== 'Tab') return false
  const root = document.querySelector<HTMLElement>(selector)
  if (!root) return false
  const focusables = focusablesIn(root)
  if (!focusables.length) {
    e.preventDefault()
    root.focus({ preventScroll: true })
    return true
  }
  const first = focusables[0]!
  const last = focusables[focusables.length - 1]!
  const active = document.activeElement
  if (e.shiftKey) {
    if (!(active instanceof Node) || !root.contains(active) || active === first) {
      e.preventDefault()
      last.focus({ preventScroll: true })
    }
  } else if (!(active instanceof Node) || !root.contains(active) || active === last) {
    e.preventDefault()
    first.focus({ preventScroll: true })
  }
  return true
}

function openShortcuts() {
  if (shortcutsOpen.value) return
  if (!overlayOpen.value) captureOverlayTrigger()
  spotlightOpen.value = false
  spotlightQuery.value = ''
  shortcutsOpen.value = true
  nextTick(() => document.querySelector<HTMLElement>('.shortcuts__close')?.focus())
}

function closeShortcuts() {
  if (!shortcutsOpen.value) return
  shortcutsOpen.value = false
  restoreOverlayFocus()
}

function toggleSpotlight(force?: boolean) {
  const open = force ?? !spotlightOpen.value
  if (!open) {
    closeSpotlight()
    return
  }
  if (!overlayOpen.value) captureOverlayTrigger()
  shortcutsOpen.value = false
  islandPinned.value = false
  clearTimeout(peekOpenTimer)
  islandPeek.value = false
  spotlightOpen.value = true
  spotlightQuery.value = ''
  spotlightIndex.value = 0
  nextTick(() => spotlightInput.value?.focus())
}

function closeSpotlight() {
  if (!spotlightOpen.value) return
  spotlightOpen.value = false
  spotlightQuery.value = ''
  restoreOverlayFocus()
}

function moveSpotlight(delta: number) {
  const total = spotlightItems.value.length
  if (!total) return
  spotlightIndex.value = (spotlightIndex.value + delta + total) % total
  nextTick(() => {
    document
      .querySelector<HTMLElement>(`.spot__item[data-index="${spotlightIndex.value}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  })
}

function enterQuietly() {
  if (entered.value) return
  unlockGuideAudio()
  clearTimeout(welcomeTimer)
  entered.value = true
  hintVisible.value = false
}

function runSpotlight(item?: SpotlightItem) {
  const list = spotlightItems.value
  const chosen = item ?? list[Math.min(spotlightIndex.value, Math.max(0, list.length - 1))]
  if (!chosen) return
  closeSpotlight()
  if (chosen.enters) enterQuietly()
  chosen.run()
}

/* ---------------- Music (shared with the island and the app) ---------------- */

const islandRecord = computed(() => albums[current.value]!)

/* ---------------- Voice guide ---------------- */

const {
  enabled: voiceEnabled,
  speaking: voiceSpeaking,
  speakingId: voiceSpeakingId,
  arrive: voiceArrive,
  replay: voiceReplay,
  toggle: voiceToggleRaw,
  stop: voiceStop,
} = useGuide()

function toggleVoice() {
  const on = voiceToggleRaw()
  pulse(
    on ? copy.value.island.voiceOn : copy.value.island.voiceOff,
    on ? 'volume' : 'volumeOff',
  )
}

function replayVoice() {
  const station = nearStation.value
  if (!station) return
  if (!voiceEnabled.value) {
    voiceToggleRaw()
    pulse(copy.value.island.voiceOn, 'volume')
  }
  // Replay is an explicit request: the guide takes over from music or Sono.
  voiceReplay(station.id, locale.value)
}

/* ---------------- Room state, pulse, Dynamic Island ---------------- */

const entered = ref(false)
const hintVisible = ref(false)
let hintTimer = 0
let welcomeTimer = 0

const inputEnabled = computed(
  () => entered.value && !anyWindow.value && !spotlightOpen.value && !shortcutsOpen.value,
)

const nearStationId = ref<WorldStationId | null>(null)
const nearStation = computed(
  () => (nearStationId.value ? worldStations.find((item) => item.id === nearStationId.value) ?? null : null),
)
const nearText = computed(() => {
  const station = nearStation.value
  if (!station) return ''
  const c = copy.value
  if (station.id === 'about') return `${c.island.open} ${c.labels.aboutName}`
  if (station.id === 'work') return `${c.island.open} ${c.labels.workName}`
  if (station.id === 'music') return `${c.island.open} ${c.labels.collectionName}`
  if (station.id === 'contact') return `${c.island.open} ${c.labels.contactName}`
  if (station.id === 'assistant') return `${c.island.open} ${c.labels.assistantName}`
  return night.value ? c.labels.lampNight : c.labels.lampDay
})
const nearIcon = computed<IconName>(() => {
  const station = nearStation.value
  if (!station) return 'car'
  return station.app === 'lamp' ? 'lamp' : station.app
})

const pulseState = ref<{ text: string; icon: IconName } | null>(null)
let pulseTimer = 0

function pulse(text: string, icon: IconName) {
  pulseState.value = { text, icon }
  clearTimeout(pulseTimer)
  pulseTimer = window.setTimeout(() => (pulseState.value = null), 2600)
}

const islandPeek = ref(false)
const islandPinned = ref(false)

type IslandMode = 'panel' | 'pulse' | 'music' | 'near' | 'app' | 'idle'
type IslandBase = Exclude<IslandMode, 'panel'>

const islandBase = computed<IslandBase>(() => {
  if (pulseState.value) return 'pulse'
  if (activeRecord.value !== null || (windows.music.open && !windows.music.min && focused.value === 'music')) return 'music'
  if (entered.value && !anyWindow.value && nearStation.value) return 'near'
  if (focusedWindow.value) return 'app'
  return 'idle'
})

// Hovering expands the island only when it has nothing interactive to protect:
// the now-playing controls and the near prompt stay put until you click through.
const islandPanel = computed(
  () => islandPinned.value || (islandPeek.value && (islandBase.value === 'idle' || islandBase.value === 'app')),
)
const islandMode = computed<IslandMode>(() => (islandPanel.value ? 'panel' : islandBase.value))
const focusedIcon = computed<IconName>(() => focusedWindow.value?.id ?? 'work')
const focusedLabel = computed(() => {
  const win = focusedWindow.value
  if (!win) return ''
  if (win.id === 'work') {
    const project = projects.find((item) => item.id === (win.projectId ?? projects[0]!.id))
    if (project) return `${copy.value.windows.work}  ${pick(project.shortTitle)}`
  }
  return copy.value.windows[win.id]
})

/* ---------------- Dynamic Island: spring sizing + hover intent ---------------- */

const islandEl = ref<HTMLElement | null>(null)
let islandSize = { w: 152, h: 28 }
let islandVel = { w: 0, h: 0 }
let islandTarget: [number, number] = [152, 28]
let islandRaf = 0
let islandLast = 0
let peekOpenTimer = 0
let peekCloseTimer = 0

function islandTargetFor(mode: IslandMode): [number, number] {
  const vw = window.innerWidth
  const narrow = vw <= 820
  switch (mode) {
    case 'idle':
      return narrow ? [118, 28] : [152, 28]
    case 'app':
      return narrow ? [172, 28] : [224, 28]
    case 'near':
      return narrow ? [208, 32] : [244, 32]
    case 'pulse':
      return narrow ? [Math.min(292, vw - 28), 34] : [320, 34]
    case 'music':
      return narrow ? [Math.min(352, vw - 24), 46] : [372, 48]
    case 'panel':
      return narrow ? [vw - 20, 232] : [424, 200]
  }
}

function applyIslandVars(target: [number, number]) {
  const el = islandEl.value
  if (!el) return
  el.style.setProperty('--iw', `${target[0]}px`)
  el.style.setProperty('--ih', `${target[1]}px`)
}

function snapIsland(target: [number, number]) {
  islandSize = { w: target[0], h: target[1] }
  islandVel = { w: 0, h: 0 }
  const el = islandEl.value
  if (!el) return
  el.style.width = `${target[0]}px`
  el.style.height = `${target[1]}px`
}

function updateIslandTarget() {
  const target = islandTargetFor(islandMode.value)
  islandTarget = target
  if (reducedMotion()) {
    applyIslandVars(target)
    snapIsland(target)
  }
}

function islandTick(now: number) {
  const dt = Math.min(0.032, Math.max(0.001, (now - islandLast) / 1000))
  islandLast = now
  const el = islandEl.value
  if (el) {
    const k = 170
    const c = 21
    islandVel.w += (k * (islandTarget[0] - islandSize.w) - c * islandVel.w) * dt
    islandVel.h += (k * (islandTarget[1] - islandSize.h) - c * islandVel.h) * dt
    islandSize.w += islandVel.w * dt
    islandSize.h += islandVel.h * dt
    if (Math.abs(islandTarget[0] - islandSize.w) < 0.12 && Math.abs(islandVel.w) < 0.3) {
      islandSize.w = islandTarget[0]
      islandVel.w = 0
    }
    if (Math.abs(islandTarget[1] - islandSize.h) < 0.12 && Math.abs(islandVel.h) < 0.3) {
      islandSize.h = islandTarget[1]
      islandVel.h = 0
    }
    el.style.width = `${islandSize.w.toFixed(2)}px`
    el.style.height = `${islandSize.h.toFixed(2)}px`
  }
  islandRaf = requestAnimationFrame(islandTick)
}

function onIslandBeforeEnter() {
  // New content is laid out at the destination size while the outer spring morphs.
  applyIslandVars(islandTarget)
}

watch(islandMode, () => {
  updateIslandTarget()
})

function islandEnter() {
  clearTimeout(peekCloseTimer)
  clearTimeout(peekOpenTimer)
  peekOpenTimer = window.setTimeout(() => {
    islandPeek.value = true
  }, 70)
}

function islandLeave() {
  clearTimeout(peekOpenTimer)
  clearTimeout(peekCloseTimer)
  peekCloseTimer = window.setTimeout(() => {
    islandPeek.value = false
  }, 160)
}

function onIslandClick(e: MouseEvent) {
  if ((e.target as HTMLElement).closest('button, a, input')) return
  if (islandPanel.value) {
    islandPinned.value = !islandPinned.value
    return
  }
  if (islandMode.value === 'near' && nearStation.value) {
    onStation(nearStation.value)
    return
  }
  islandPinned.value = true
}

function onWindowResize() {
  compact.value = window.innerWidth <= 820
  updateIslandTarget()
  if (reducedMotion()) return
  if (!islandPanel.value) applyIslandVars(islandTarget)
}

const dockApps = computed<{ id: WorldAppId; icon: 'work' | 'about' | 'music' | 'contact' | 'assistant'; label: string }[]>(() => {
  const c = copy.value
  return [
    { id: 'work', icon: 'work', label: c.dock.work },
    { id: 'about', icon: 'about', label: c.dock.about },
    { id: 'music', icon: 'music', label: c.dock.music },
    { id: 'contact', icon: 'contact', label: c.dock.contact },
    { id: 'assistant', icon: 'assistant', label: c.dock.assistant },
  ]
})

const projectChips = computed(() =>
  projects.map((project) => ({
    id: project.id,
    index: project.index,
    title: pick(project.shortTitle),
  })),
)

function enterRoom() {
  unlockGuideAudio()
  entered.value = true
  hintVisible.value = true
  // The prompt stays until the first real action: a drive key, a station, a
  // dock item, or the prompt itself. It must not disappear while someone reads.
  clearTimeout(hintTimer)
  hintTimer = 0
  clearTimeout(welcomeTimer)
  if (voiceEnabled.value) {
    welcomeTimer = window.setTimeout(() => {
      if (entered.value && !anyWindow.value && voiceEnabled.value && !nearStationId.value) {
        voiceArrive('welcome', locale.value)
      }
    }, 650)
  }
}

/** The first drive input, click on a station or dock item dismisses the one prompt. */
function onFirstDrive() {
  hintVisible.value = false
}

/** "See the work" skips the drive and the welcome broadcast: it opens the first featured project. */
function seeWork() {
  unlockGuideAudio()
  clearTimeout(welcomeTimer)
  entered.value = true
  hintVisible.value = false
  openApp('work', { projectId: projects[0]!.id })
}

/** Direct entry from the first screen. */
function openFromBoot(id: 'about' | 'contact') {
  enterQuietly()
  openApp(id)
}

// Mirror the foreground window without remounting the island or resetting other windows.
function address() {
  const id = focusedWindow.value?.id
  return id === 'work' ? {open:id, project:windows.work.projectId} : id ? {open:id} : {}
}
function restoreEntrance() {
  const id = route.query.open
  if (!id) {
    if (focusedWindow.value) closeAll()
    return
  }
  if (!order.includes(id as WorldAppId)) { void router.replace('/home'); return }
  const projectId = projects.find(p => p.id === route.query.project)?.id ?? projects[0]!.id
  if (focusedWindow.value?.id === id && (id !== 'work' || windows.work.projectId === projectId)) return
  entered.value = true
  openApp(id as WorldAppId, { projectId })
}
watch(address, query => {
  if (route.query.open !== query.open || route.query.project !== query.project) {
    void router.replace({name:'home', query})
  }
})
watch(() => route.fullPath, () => {
  const desired = address()
  if (route.query.open !== desired.open || route.query.project !== desired.project) restoreEntrance()
})

function onStation(station: WorldStation) {
  if (station.app === 'lamp') {
    toggleMode()
    return
  }
  openApp(station.app)
}

function onNearStation(id: WorldStationId | null) {
  nearStationId.value = id
}

function onUnavailable() {
  staticIsland.value = true
}

function toggleLocale() {
  setLocale(zh.value ? 'en' : 'zh-CN')
}

function toggleMode() {
  const next: EditionMode = mode.value === 'day' ? 'night' : 'day'
  hintVisible.value = false
  mode.value = next
  pulse(next === 'night' ? copy.value.island.nightMode : copy.value.island.dayMode, next === 'night' ? 'moon' : 'sun')
}

/* ---------------- Voice guide triggers ---------------- */

watch(nearStationId, (id, previous) => {
  if (id && id !== previous && entered.value && !anyWindow.value) {
    // `arrive` yields when Sono, the soundtrack or a manual narration is playing.
    if (voiceEnabled.value) voiceArrive(id, locale.value)
  } else if (!id) {
    voiceStop()
  }
})

watch(anyWindow, (open) => {
  if (open) {
    hintVisible.value = false
    voiceStop()
  }
})

/* ---------------- Dock magnification ---------------- */

const dockEl = ref<HTMLElement | null>(null)
const dockMagnifying = ref(false)

function dockMove(e: PointerEvent) {
  if (e.pointerType !== 'mouse' || !dockEl.value) return
  if (reducedMotion()) return
  const dock = dockEl.value
  const box = dock.getBoundingClientRect()
  dockMagnifying.value = true
  const items = Array.from(dock.querySelectorAll<HTMLElement>('.dock-item'))
  for (const item of items) {
    const cx = box.left + item.offsetLeft + item.offsetWidth / 2
    const d = e.clientX - cx
    const scale = 1 + 0.42 * Math.exp(-(d * d) / (2 * 58 * 58))
    item.style.transform = `translateY(${(-(scale - 1) * 20).toFixed(2)}px) scale(${scale.toFixed(3)})`
  }
}

function dockLeave() {
  dockMagnifying.value = false
  const dock = dockEl.value
  if (!dock) return
  for (const item of Array.from(dock.querySelectorAll<HTMLElement>('.dock-item'))) {
    item.style.removeProperty('transform')
  }
}

/* ---------------- Global keys, clock, page chrome ---------------- */

function onGlobalKey(e: KeyboardEvent) {
  if (document.querySelector('dialog[open]')) return
  if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    toggleSpotlight()
    return
  }
  const helpKey = e.key === '?' || (e.key === '/' && e.shiftKey) || (e.code === 'Slash' && e.shiftKey)
  if (shortcutsOpen.value) {
    if (trapOverlayFocus(e, '.shortcuts')) return
    if (e.key === 'Escape' || helpKey) {
      e.preventDefault()
      closeShortcuts()
    }
    return
  }
  if (spotlightOpen.value) {
    if (e.isComposing || e.keyCode === 229 || trapOverlayFocus(e, '.spot')) return
    if (e.key === 'Enter' && e.target instanceof HTMLButtonElement) return
    if (e.key === 'Escape') {
      e.preventDefault()
      closeSpotlight()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      moveSpotlight(1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      moveSpotlight(-1)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      runSpotlight()
    }
    return
  }
  if (isTypingTarget(e.target)) return
  if (!e.metaKey && !e.ctrlKey && !e.altKey && helpKey) {
    e.preventDefault()
    openShortcuts()
    return
  }
  if (voiceGuideAvailable && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'v') {
    e.preventDefault()
    toggleVoice()
    return
  }
  if (e.key === 'Escape' && focusedWindow.value) {
    e.preventDefault()
    closeApp(focusedWindow.value.id)
  }
}

const clock = ref('')
let clockTimer = 0
let previousOverflow = ''

function tick() {
  const now = new Date()
  clock.value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

restoreEntrance()

onMounted(() => {
  previousOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onGlobalKey)
  window.addEventListener('resize', onWindowResize)
  tick()
  clockTimer = window.setInterval(tick, 15000)

  const initial = islandTargetFor(islandMode.value)
  islandTarget = initial
  applyIslandVars(initial)
  snapIsland(initial)
  islandLast = performance.now()
  islandRaf = requestAnimationFrame(islandTick)
})

onBeforeUnmount(() => {
  document.documentElement.style.overflow = previousOverflow
  window.removeEventListener('keydown', onGlobalKey)
  window.removeEventListener('resize', onWindowResize)
  cancelAnimationFrame(islandRaf)
  clearInterval(clockTimer)
  clearTimeout(hintTimer)
  clearTimeout(pulseTimer)
  clearTimeout(launchTimer)
  clearTimeout(peekOpenTimer)
  clearTimeout(peekCloseTimer)
  clearTimeout(welcomeTimer)
  voiceStop()
})
</script>

<template>
  <div class="world-page" :class="{ 'is-night': night, 'is-entered': entered, 'has-win': anyWindow }">
    <div v-if="staticIsland" class="static-island" aria-hidden="true"></div>
    <WorldStage v-else
      :night="night"
      :zh="zh"
      :started="entered"
      :input-enabled="inputEnabled"
      :paused="paused"
      :inert="!entered || overlayOpen"
      @enter="onStation"
      @near="onNearStation"
      @drive="onFirstDrive"
      @unavailable="onUnavailable"
    />

    <header class="os-menubar" :inert="!entered || overlayOpen">
      <button type="button" class="os-brand" :aria-label="copy.island.closeAll" @click="closeAll">
        <span class="os-brand__dot" aria-hidden="true"></span>
        <span class="os-brand__name">{{ copy.boot.name }}</span>
      </button>
      <nav class="os-menus" :aria-label="zh ? '应用' : 'Applications'">
        <button type="button" :class="{ 'is-on': windows.work.open && !windows.work.min }" @click="openApp('work')">{{ copy.menu.work }}</button>
        <button type="button" :class="{ 'is-on': windows.about.open && !windows.about.min }" @click="openApp('about')">{{ copy.menu.about }}</button>
        <button type="button" :class="{ 'is-on': windows.music.open && !windows.music.min }" @click="openApp('music')">{{ copy.menu.music }}</button>
        <button type="button" :class="{ 'is-on': windows.contact.open && !windows.contact.min }" @click="openApp('contact')">{{ copy.menu.contact }}</button>
      </nav>
      <div class="os-right">
        <button type="button" class="os-chip os-chip--help" :aria-label="copy.menu.help" @click="openShortcuts">
          <WorldIcon name="help" />
          <span class="os-chip__text">{{ copy.menu.help }}</span>
        </button>
        <button type="button" class="os-chip os-chip--search" :aria-label="copy.menu.search" @click.stop="toggleSpotlight(true)">
          <WorldIcon name="search" />
          <span class="os-chip__text">{{ copy.menu.search }} <kbd>{{ modKey }}+K</kbd></span>
        </button>
        <button type="button" class="os-chip os-chip--lang" :aria-label="copy.menu.language" @click="toggleLocale">{{ zh ? 'EN' : '中文' }}</button>
        <button type="button" class="os-chip" :aria-label="night ? copy.menu.day : copy.menu.night" @click="toggleMode">
          <WorldIcon :name="night ? 'sun' : 'moon'" />
          <span class="os-chip__text">{{ night ? copy.menu.day : copy.menu.night }}</span>
        </button>
        <span class="os-clock" aria-hidden="true">{{ clock }}</span>
      </div>
    </header>

    <!-- Dynamic Island -->
    <div
      ref="islandEl"
      class="island"
      :class="[`island--${islandMode}`, { 'is-pinned': islandPinned }]"
      role="region"
      :aria-label="zh ? '顶部状态栏' : 'Dynamic Island'"
      :inert="!entered || overlayOpen"
      @pointerenter="islandEnter"
      @pointerleave="islandLeave"
      @click="onIslandClick"
    >
      <Transition name="island-fade" mode="out-in" @before-enter="onIslandBeforeEnter">
        <div v-if="islandMode === 'panel'" key="panel" class="island__view island__panel">
          <div class="island__panel-head">
            <span class="island__panel-title"><i class="island__dot"></i>{{ copy.island.menu }}</span>
            <div class="island__panel-tools">
              <button
                v-if="voiceGuideAvailable"
                type="button"
                class="island__icon-btn"
                :class="{ 'is-off': !voiceEnabled }"
                :title="voiceEnabled ? copy.island.voiceOn : copy.island.voiceOff"
                :aria-label="voiceEnabled ? copy.island.voiceOn : copy.island.voiceOff"
                @click.stop="toggleVoice"
              >
                <WorldIcon :name="voiceEnabled ? 'volume' : 'volumeOff'" />
              </button>
              <button
                type="button"
                class="island__icon-btn"
                :title="copy.shortcuts.title"
                :aria-label="copy.shortcuts.title"
                @click.stop="openShortcuts"
              >
                <WorldIcon name="help" />
              </button>
              <button type="button" class="island__search-btn" @click.stop="toggleSpotlight(true)">
                <WorldIcon name="search" /><span>{{ copy.island.search }}</span><kbd>{{ modKey }}+K</kbd>
              </button>
            </div>
          </div>
          <div class="island__apps">
            <button
              v-for="app in dockApps"
              :key="app.id"
              type="button"
              class="island__app"
              :class="{ 'is-on': windows[app.id].open }"
              @click.stop="toggleDock(app.id)"
            >
              <span class="island__app-icon"><WorldIcon :name="app.icon" /></span>
              <span>{{ app.label }}</span>
            </button>
          </div>
          <div class="island__projects">
            <span class="island__projects-label">{{ copy.island.projects }}</span>
            <button
              v-for="p in projectChips"
              :key="p.id"
              type="button"
              :title="p.title"
              @click.stop="openApp('work', { projectId: p.id })"
            >
              {{ p.title }}
            </button>
          </div>
          <div class="island__panel-row">
            <button type="button" @click.stop="toggleMode">
              <WorldIcon :name="night ? 'sun' : 'moon'" />{{ night ? copy.menu.day : copy.menu.night }}
            </button>
            <button type="button" @click.stop="toggleLocale">{{ zh ? 'EN' : '中文' }}</button>
            <button type="button" @click.stop="closeAll">{{ copy.island.closeAll }}</button>
          </div>
        </div>

        <div v-else-if="islandMode === 'pulse'" key="pulse" class="island__view island__pulse">
          <WorldIcon :name="pulseState?.icon ?? 'spark'" />
          <span>{{ pulseState?.text }}</span>
        </div>

        <div v-else-if="islandMode === 'music'" key="music" class="island__view island__music">
          <img class="island__cover" :src="covers[current]" alt="" draggable="false">
          <button class="island__track" :aria-label="zh ? '播放器详情' : 'Player controls'"
            @click.stop="activeRecord !== null ? expanded = !expanded : openApp('music')">
            <strong>{{ islandRecord.title }}</strong>
            <span>{{ islandRecord.source }}</span>
          </button>
          <div class="island__controls">
            <button type="button" :aria-label="copy.island.prev" @click.stop="stepRecord(-1)"><WorldIcon name="prev" /></button>
            <button type="button" class="island__play"
              :aria-label="available(current) ? (playing ? copy.island.pause : copy.island.play) : (zh ? '选择本地音频' : 'Choose audio')"
              @click.stop="toggleRecord(current)">
              <WorldIcon v-if="available(current)" :name="playing ? 'pause' : 'play'" />
              <span v-else>＋</span>
            </button>
            <button type="button" :aria-label="copy.island.next" @click.stop="stepRecord(1)"><WorldIcon name="next" /></button>
          </div>
        </div>

        <div v-else-if="islandMode === 'near'" key="near" class="island__view island__near">
          <span class="island__near-icon"><WorldIcon :name="nearIcon" /></span>
          <kbd>E</kbd>
          <span>{{ nearText }}</span>
          <button
            v-if="voiceGuideAvailable"
            type="button"
            class="island__replay"
            :class="{ 'is-speaking': voiceSpeaking && voiceSpeakingId === nearStation?.id }"
            :title="zh ? '重播语音介绍' : 'Replay voice intro'"
            :aria-label="zh ? '重播语音介绍' : 'Replay voice intro'"
            @click.stop="replayVoice"
          >
            <WorldIcon name="volume" />
          </button>
        </div>

        <div v-else-if="islandMode === 'app'" key="app" class="island__view island__app-chip">
          <WorldIcon :name="focusedIcon" />
          <span :title="focusedLabel">{{ focusedLabel }}</span>
          <i class="island__live" aria-hidden="true"></i>
        </div>

        <div v-else key="idle" class="island__view island__idle">
          <i class="island__dot"></i>
          <span>{{ copy.island.idle }}</span>
        </div>
      </Transition>
    </div>

    <Transition name="toast">
      <button
        v-if="entered && hintVisible && !anyWindow && !staticIsland"
        type="button"
        class="world-hint"
        :aria-label="zh ? '前面是作品馆，点这里看作品' : 'The Work building is straight ahead. Open the work.'"
        :inert="overlayOpen"
        @click="seeWork"
      >
        <span class="world-hint__icon"><WorldIcon name="work" /></span>
        <span class="world-hint__text">
          <span class="hint-desktop">{{ copy.boot.hint }}</span>
          <span class="hint-touch">{{ copy.boot.touchHint }}</span>
        </span>
        <span class="world-hint__go">
          {{ copy.boot.hintGo }}
          <WorldIcon name="arrow" />
        </span>
      </button>
    </Transition>

    <TransitionGroup tag="div" name="deskwin" class="os-windows" :inert="overlayOpen || !entered">
      <AppWindow
        v-for="win in windowList"
        :key="win.id"
        :title="copy.windows[win.id]"
        :icon="win.id"
        :app-id="win.id"
        :start-x="win.x"
        :start-y="win.y"
        :start-w="win.w"
        :start-h="win.h"
        :z-index="win.z"
        :focused="focused === win.id"
        :minimized="win.min"
        :hints="windowHints"
        @focus="focusApp(win.id)"
        @close="closeApp(win.id)"
        @minimize="minimizeApp(win.id)"
      >
        <WorldApps
          :app="win.id"
          :jump="win.id==='work' ? projectJump : undefined"
          :project-id="win.id === 'work' ? win.projectId : undefined"
          :zh="zh"
          @update:project-id="setWorkProject"
          @assistant-action="onAssistantAction"
        />
      </AppWindow>
    </TransitionGroup>

    <nav
      v-if="entered"
      ref="dockEl"
      class="os-dock"
      :class="{ 'is-magnifying': dockMagnifying }"
      :aria-label="zh ? '应用栏' : 'App bar'"
      :inert="overlayOpen"
      @pointermove="dockMove"
      @pointerleave="dockLeave"
    >
      <button
        v-for="app in dockApps"
        :key="app.id"
        type="button"
        class="dock-item"
        :data-app="app.id"
        :class="{
          'is-running': windows[app.id].open,
          'is-min': windows[app.id].open && windows[app.id].min,
          'is-bounce': launching === app.id,
        }"
        :aria-label="app.label"
        @click="toggleDock(app.id)"
      >
        <span class="dock-icon">
          <WorldIcon :name="app.icon"/>
        </span>
        <span class="dock-name">{{ app.label }}</span>
        <i class="dock-dot" aria-hidden="true"></i>
      </button>
      <span class="dock-sep" aria-hidden="true"></span>
      <button
        type="button"
        class="dock-item dock-item--help"
        data-app="help"
        :aria-label="copy.dock.help"
        @click="openShortcuts"
      >
        <span class="dock-icon"><WorldIcon name="help" /></span>
        <span class="dock-name">{{ copy.dock.help }}</span>
      </button>
    </nav>

    <!-- Spotlight -->
    <Transition name="spot">
      <div v-if="spotlightOpen" class="spot" role="dialog" aria-modal="true" :aria-label="zh ? '搜索' : 'Search'" @click.self="closeSpotlight">
        <div class="spot__panel">
          <div class="spot__search" @click.self="spotlightInput?.focus()">
            <WorldIcon name="search" />
            <input
              ref="spotlightInput"
              v-model="spotlightQuery"
              type="text"
              :placeholder="copy.spotlight.placeholder"
              autocomplete="off"
              spellcheck="false"
              @input="spotlightIndex = 0"
            >
            <button class="spot-close" type="button" :aria-label="zh?'关闭搜索':'Close search'" @click="closeSpotlight">×</button>
          </div>
          <div class="spot__results">
            <template v-if="spotlightItems.length">
              <section v-for="group in spotlightGroups" :key="group.id" class="spot__group">
                <h3>{{ group.label }}</h3>
                <button
                  v-for="item in group.items"
                  :key="item.id"
                  type="button"
                  class="spot__item"
                  :class="{ 'is-on': spotlightIndex === item.index }"
                  :data-index="item.index"
                  @mousemove="spotlightIndex = item.index"
                  @click="runSpotlight(item)"
                >
                  <span class="spot__icon"><WorldIcon :name="item.icon" /></span>
                  <span class="spot__text">
                    <strong>{{ item.label }}</strong>
                    <small v-if="item.sub">{{ item.sub }}</small>
                  </span>
                  <span class="spot__hint">{{ item.group === 'projects' ? copy.spotlight.projectHint : '' }}</span>
                </button>
              </section>
            </template>
            <p v-else class="spot__empty">{{ copy.spotlight.empty }}</p>
          </div>
          <footer class="spot__foot">{{ copy.spotlight.hint }}</footer>
        </div>
      </div>
    </Transition>

    <!-- Shortcut sheet -->
    <Transition name="spot">
      <div
        v-if="shortcutsOpen"
        class="shortcuts"
        role="dialog"
        aria-modal="true"
        :aria-label="copy.shortcuts.title"
        @click.self="closeShortcuts"
      >
        <div class="shortcuts__panel">
          <header class="shortcuts__head">
            <h2>{{ copy.shortcuts.title }}</h2>
            <button type="button" class="shortcuts__close" @click="closeShortcuts">esc</button>
          </header>
          <div class="guide-actions">
            <button v-for="(p,i) in projects" :key="p.id" @click="closeShortcuts(); enterQuietly(); openApp('work',{projectId:p.id})">
              <b>{{pick(p.shortTitle)}}</b>
              <span>{{(zh?['点照片改选山门，再选照片制作四格漫画','切换转岗档案，找出缺失的上岗材料','移动鼠标看保镖跟随，输入密码让它们闭眼']:['Select a landmark and make a comic','Compare workers and check their records','Move the cursor and try the password field'])[i]}}</span>
            </button>
            <button @click="toggleSpotlight(true)"><b>{{zh?'搜索':'Search'}}</b><span>{{zh?'搜公司、项目或歌名，回车直接打开':'Find a company, product or song'}}</span></button>
            <button @click="closeShortcuts(); enterQuietly(); openApp('music')"><b>{{zh?'边听边逛':'Records'}}</b><span>{{zh?'选一首本地音乐，关掉唱片店也能听':'Pick a track and close the shop to keep listening'}}</span></button>
            <button @click="closeShortcuts(); toggleMode()"><b>{{night?copy.spotlight.toggleDay:copy.spotlight.toggleNight}}</b><span>{{zh?'切换岛上的光线，夜晚亮起车灯和萤火':'Switch the light to see headlamps and fireflies'}}</span></button>
          </div>
          <p class="guide-windows">{{zh?'窗口左上角依次为关闭、收起和放大　点底栏图标可重新打开':'Close, minimise or expand with the window controls. Reopen from the Dock.'}}</p>
          <p v-if="compact" class="shortcuts__touch">{{ copy.shortcuts.touch }}</p>
          <div v-else class="shortcuts__groups">
            <section v-for="group in shortcutGroups" :key="group.title" class="shortcuts__group">
              <h3>{{ group.title }}</h3>
              <ul>
                <li v-for="item in group.items" :key="item.label">
                  <span class="shortcuts__keys">
                    <kbd v-for="k in item.keys.split(' ')" :key="k">{{ k }}</kbd>
                  </span>
                  <span class="shortcuts__label">{{ item.label }}</span>
                </li>
              </ul>
            </section>
          </div>
          <p class="shortcuts__hint">{{ copy.shortcuts.hint }}</p>
        </div>
      </div>
    </Transition>

    <Transition name="boot">
      <section v-if="!entered" class="boot" :class="{ 'boot--zh': zh }" :inert="overlayOpen">
        <div class="boot__panel">
          <div class="boot__top">
            <p class="boot__kicker"><span class="boot__dot" aria-hidden="true"></span>{{ copy.boot.kicker }}</p>
            <button type="button" class="boot__lang" :aria-label="copy.menu.language" @click="toggleLocale">
              {{ zh ? 'EN' : '中文' }}
            </button>
          </div>
          <h1 class="boot__name">{{ copy.boot.name }}</h1>
          <p class="boot__role">{{ target[locale] }}</p>
          <p class="boot__body">{{ school[locale] }}</p>
          <div class="boot__actions">
            <div class="boot__primary">
              <button type="button" class="boot__work" @click="seeWork">
                {{ copy.boot.primary }} <WorldIcon name="arrow" />
              </button>
            </div>
            <button type="button" class="boot__enter" @click="enterRoom">
              {{ staticIsland ? (zh ? '进入作品集' : 'Enter') : copy.boot.secondary }}
            </button>
          </div>
          <div class="boot__links">
            <button type="button" class="boot__link" data-boot-experience @click="openFromBoot('about')">
              {{ copy.boot.experience }}
            </button>
            <button type="button" class="boot__link" data-boot-contact @click="openFromBoot('contact')">
              {{ copy.boot.contact }}
            </button>
          </div>
        </div>
      </section>
    </Transition>
  </div>
</template>
