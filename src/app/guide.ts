import { ref } from 'vue'
import { voiceGuideAvailable, worldCopy } from '@/data/world'
import { anyAudioPlaying, claimAudio, registerAudio, releaseAudio } from './audio-bus'

/**
 * The voice guide: a soft arrival chime (synthesised with Web Audio) plus one
 * spoken intro per landmark. When enabled, it uses the offline clip table
 * when available and falls back to the browser's speech synthesis.
 *
 * Explicit playback (project narration, replay button) claims the audio bus and
 * takes over from Sono or the soundtrack. Automatic arrival lines check the bus
 * first and never interrupt something the visitor chose to play.
 */

export type StationVoiceId = keyof (typeof worldCopy)['en']['voice']

declare global {
  interface Window {
    /** Optional lookup table injected by the offline exporter for inlined guide clips. */
    __GUIDE_AUDIO__?: Record<string, string>
  }
}

const STORAGE_KEY = 'pei:voice'

function readEnabled(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

const enabled = ref(voiceGuideAvailable && readEnabled())
const speaking = ref(false)
const speakingId = ref<StationVoiceId | null>(null)

let audioEl: HTMLAudioElement | null = null
let ctx: AudioContext | null = null
let utter: SpeechSynthesisUtterance | null = null
let playbackMode: 'manual' | 'auto' | null = null

const CHIMES: Partial<Record<StationVoiceId, number[]>> = {
  welcome: [523.25, 659.25, 783.99],
  about: [523.25, 659.25],
  work: [587.33, 783.99],
  music: [493.88, 587.33, 739.99],
  contact: [659.25, 880],
  lamp: [392.0, 523.25],
  assistant: [659.25, 987.77],
}

function ensureContext(): AudioContext | null {
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      ctx = new Ctor()
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

/** Call from a click / key gesture so later chimes and clips are allowed to play. */
export function unlockGuideAudio() {
  if (voiceGuideAvailable && enabled.value) ensureContext()
}

function chime(notes: number[], volume = 0.075) {
  if (!voiceGuideAvailable || !enabled.value) return
  const audio = ensureContext()
  if (!audio) return
  const now = audio.currentTime
  notes.forEach((freq, i) => {
    const start = now + 0.02 + i * 0.11
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, start)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.035)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.85)
    osc.connect(gain)
    gain.connect(audio.destination)
    osc.start(start)
    osc.stop(start + 0.9)
  })
}

function finishSpeaking() {
  utter = null
  speaking.value = false
  speakingId.value = null
  playbackMode = null
  releaseAudio('guide')
}

function stop() {
  if (!voiceGuideAvailable) return
  if (audioEl) {
    try {
      audioEl.onended = null
      audioEl.onerror = null
      audioEl.pause()
      audioEl.removeAttribute('src')
    } catch {
      /* already gone */
    }
    audioEl = null
  }
  try {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  } catch {
    /* no speech synthesis */
  }
  finishSpeaking()
}

function speakWithBrowser(text: string, locale: string, id: StationVoiceId) {
  if (!('speechSynthesis' in window)) {
    if (speakingId.value === id) finishSpeaking()
    return
  }
  try {
    const synth = window.speechSynthesis
    synth.cancel()
    const line = new SpeechSynthesisUtterance(text)
    line.lang = locale
    const voices = synth.getVoices()
    const target = locale.toLowerCase()
    const match =
      voices.find((v) => v.lang.replace('_', '-').toLowerCase() === target) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(target.slice(0, 2)))
    if (match) line.voice = match
    line.rate = locale.startsWith('zh') ? 1.02 : 1.0
    line.pitch = 1
    line.volume = 1
    const finish = () => {
      if (speakingId.value !== id) return
      finishSpeaking()
    }
    line.onend = finish
    line.onerror = finish
    utter = line
    speaking.value = true
    speakingId.value = id
    synth.speak(line)
    // Some browsers never fire onend when voices are unavailable; do not stay stuck "speaking".
    window.setTimeout(() => {
      if (utter === line && speakingId.value === id && !synth.speaking) finish()
    }, 4000)
  } catch {
    if (speakingId.value === id) finishSpeaking()
  }
}

function startSpeak(id: StationVoiceId, locale: string, mode: 'manual' | 'auto') {
  if (!voiceGuideAvailable || !enabled.value) return
  stop()
  claimAudio('guide')
  playbackMode = mode
  const zh = locale === 'zh-CN'
  const voice = (zh ? worldCopy['zh-CN'].voice : worldCopy.en.voice) as Record<StationVoiceId, string>
  const text = voice[id] ?? ''
  const lang = zh ? 'zh' : 'en'
  // Cloned clips win when present (online file, or a data URL injected into the
  // offline build); otherwise fall back to the browser voice reading `text`.
  const key = `${id}.${lang}`
  const url = window.__GUIDE_AUDIO__?.[key]
  if (!url) {
    speaking.value = true
    speakingId.value = id
    speakWithBrowser(text, zh ? 'zh-CN' : 'en-US', id)
    return
  }
  const audio = new Audio()
  audio.preload = 'auto'
  audio.src = url
  audioEl = audio
  speaking.value = true
  speakingId.value = id

  const fallback = () => {
    if (audioEl !== audio) return
    audioEl = null
    speakWithBrowser(text, zh ? 'zh-CN' : 'en-US', id)
  }

  audio.onended = () => {
    if (audioEl !== audio) return
    audioEl = null
    finishSpeaking()
  }
  audio.onerror = fallback
  const play = audio.play()
  if (play) {
    play.catch(() => {
      // Missing clip (404) or blocked playback: use the browser voice instead.
      if (audioEl === audio) fallback()
    })
  }
}

function toggle() {
  if (!voiceGuideAvailable) return false
  enabled.value = !enabled.value
  try {
    localStorage.setItem(STORAGE_KEY, enabled.value ? 'on' : 'off')
  } catch {
    /* storage may be unavailable */
  }
  if (!enabled.value) stop()
  return enabled.value
}

/** Explicit playback (replay button or project narration): takes over from other sounds. */
function speak(id: StationVoiceId, locale: string) {
  startSpeak(id, locale, 'manual')
}

/** Automatic arrival: yields to anything the visitor started, including a manual intro. */
function arrive(id: StationVoiceId, locale: string): boolean {
  if (!voiceGuideAvailable || !enabled.value) return false
  if (speaking.value && playbackMode === 'manual') return false
  if (anyAudioPlaying('guide')) return false
  chime(CHIMES[id] ?? CHIMES.work ?? [523.25, 659.25])
  startSpeak(id, locale, 'auto')
  return true
}

if (voiceGuideAvailable) {
  registerAudio('guide', {
    isPlaying: () => speaking.value,
    stop,
  })
}

export function useGuide() {
  return {
    enabled,
    speaking,
    speakingId,
    chime,
    speak,
    arrive,
    replay: (id: StationVoiceId, locale: string) => speak(id, locale),
    stop,
    toggle,
  }
}
