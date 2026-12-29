import { computed, reactive, ref, shallowReactive } from 'vue'
import { covers as artwork } from './covers'
import { albums as collection, defaultRecord } from '@/data/after-class'
import { claimAudio, registerAudio, releaseAudio } from './audio-bus'

// This instance lives outside RouterView. Views can change without restarting the song.
const player = new Audio()
player.preload = 'none'
player.volume = 0.55

const library = import.meta.glob<string>('../assets/music/*.{mp3,m4a,aac,ogg,flac,wav}', {
  eager: true, query: '?url', import: 'default',
})
export const albums = shallowReactive([...collection])
export const covers = shallowReactive([...artwork])
const sources = reactive(new Map<number, string>())
const originalUrls = new Map<number, string>()
for (const [file, url] of Object.entries(library)) {
  const index = albums.findIndex(a => file.split('/').pop()?.split('.')[0] === a.no)
  if (index >= 0) sources.set(index, url)
}

export const selectedRecord = ref(sources.has(defaultRecord) ? defaultRecord : (Array.from(sources.keys())[0] ?? defaultRecord))
export const activeRecord = ref<number | null>(null)
export const playing = ref(false)
export const elapsed = ref(0)
export const duration = ref(0)
export const volume = ref(player.volume)
export const expanded = ref(false)
export const picker = ref<HTMLInputElement>()
export const notice = ref<'decode' | 'retry' | 'blocked' | 'unmatched' | 'partial' | ''>('')
export const playlist = computed(() => albums.map((_, i) => i).filter(i => sources.has(i)))
export const favourites = collection.map((_, i) => i)
export const available = (index: number) => sources.has(index)
export const isPlaying = (index: number) => playing.value && activeRecord.value === index
export const current = computed(() => activeRecord.value ?? selectedRecord.value)
let request = 0
let wanted = defaultRecord

async function loadLocalRecords() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return
  try {
    const response = await fetch('/__records/library.json')
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return
    const rows: { title: string; artist: string; album: string; file: string; cover: string }[] = await response.json()
    for (const row of rows) {
      const index = albums.length
      const template = collection[index % collection.length]!
      covers.push('/__records/' + encodeURIComponent(row.cover))
      albums.push({ ...template, id: 'local-' + index, no: String(index + 1).padStart(2, '0'),
        title: row.title, source: row.artist, mood: row.album })
      sources.set(index, '/__records/' + encodeURIComponent(row.file))
    }
    if (activeRecord.value === null && !available(selectedRecord.value) && playlist.value.length) {
      selectedRecord.value = playlist.value[0]!
    }
  } catch {
    // The public version has no private media directory.
  }
}
void loadLocalRecords()

export function pickFiles(index = selectedRecord.value) {
  wanted = index
  picker.value?.click()
}

export function importFiles() {
  const input = picker.value
  const files = Array.from(input?.files ?? [])
  if (!input || !files.length) return
  input.value = ''
  const added = new Set<number>()
  for (const file of files) {
    if (!file.size || !/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name)) continue
    const stem = file.name.replace(/\.[^.]+$/, '')
    let index = albums.findIndex(a => stem.includes(a.title) || stem === a.no)
    if (index < 0 || added.has(index)) {
      index = albums.length
      const [artist, ...title] = stem.split(/\s+-\s+/)
      covers.push(artwork[index % artwork.length]!)
      albums.push({ ...collection[index % collection.length]!, id: 'import-' + index,
        no: String(index + 1).padStart(2, '0'), title: title.join(' - ') || stem,
        source: title.length ? artist! : 'Local', mood: '' })
    }
    if (activeRecord.value === index) stopRecord()
    const old = sources.get(index)
    if (old?.startsWith('blob:')) URL.revokeObjectURL(old)
    else if (old) originalUrls.set(index, old)
    sources.set(index, URL.createObjectURL(file))
    added.add(index)
  }
  const first = added.has(wanted) ? wanted : Array.from(added)[0]
  if (first === undefined) {
    notice.value = 'unmatched'
    return
  }
  void playRecord(first)
  if (files.length !== added.size) notice.value = 'partial'
}

function pauseRecord() {
  request++
  player.pause()
  playing.value = false
  releaseAudio('music')
}

export function stopRecord() {
  pauseRecord()
  player.removeAttribute('src')
  player.load()
  activeRecord.value = null
  expanded.value = false
  elapsed.value = duration.value = 0
}

function discardInvalidRecord() {
  const index = activeRecord.value
  if (index === null) return
  const badUrl = sources.get(index)
  stopRecord()
  if (!badUrl?.startsWith('blob:')) {
    notice.value = 'retry'
    return
  }
  URL.revokeObjectURL(badUrl)
  const restore = originalUrls.get(index)
  if (restore) sources.set(index, restore)
  else sources.delete(index)
  originalUrls.delete(index)
  notice.value = 'decode'
}

export async function playRecord(index: number) {
  const url = sources.get(index)
  if (!url) return
  const token = ++request
  notice.value = ''
  selectedRecord.value = index
  if (activeRecord.value !== index || player.error) {
    activeRecord.value = index
    player.src = url
    elapsed.value = duration.value = 0
  }
  claimAudio('music')
  try {
    await player.play()
  } catch (err) {
    if (request !== token) return
    if (err instanceof DOMException && err.name === 'NotAllowedError') {
      pauseRecord()
      notice.value = 'blocked'
    } else discardInvalidRecord()
  }
}

export function toggleRecord(index: number) {
  if (!available(index)) return pickFiles(index)
  if (isPlaying(index)) pauseRecord()
  else void playRecord(index)
}

export function chooseRecord(index: number) {
  selectedRecord.value = index
  notice.value = ''
  if (available(index)) toggleRecord(index)
}

export function stepRecord(delta: 1 | -1) {
  const start = current.value
  for (let n = 1; n <= albums.length; n++) {
    const index = (start + n * delta + albums.length) % albums.length
    if (activeRecord.value === null) {
      if (available(index) !== available(start)) continue
      selectedRecord.value = index
      return
    }
    if (available(index)) {
      if (index === start) player.currentTime = 0
      void playRecord(index)
      return
    }
  }
}

export function seek(seconds: number) {
  if (duration.value > 0) player.currentTime = Math.min(duration.value, Math.max(0, seconds))
}
export function setVolume(value: number) {
  player.volume = volume.value = Math.min(1, Math.max(0, value))
}

player.onplaying = () => { playing.value = !player.paused }
player.onpause = () => {
  if (player.paused) {
    playing.value = false
    releaseAudio('music')
  }
}
player.ontimeupdate = () => { elapsed.value = player.currentTime }
player.ondurationchange = () => { duration.value = Number.isFinite(player.duration) ? player.duration : 0 }
player.onended = () => { if (activeRecord.value !== null && player.ended) stepRecord(1) }
player.onerror = () => {
  if (activeRecord.value === null || !player.error) return
  discardInvalidRecord()
}
registerAudio('music', { isPlaying: () => !player.paused, stop: pauseRecord })
