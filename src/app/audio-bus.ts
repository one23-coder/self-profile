/**
 * One small coordination bus so every deliberate sound on the site takes over
 * cleanly from the others. Modules register a control here instead of importing
 * each other, which keeps the players free of circular imports.
 *
 * `claimAudio` is only called for an explicit visitor action (pressing play,
 * starting the spoken intro, replaying the guide). Automatic guide arrivals
 * check `anyUserAudioPlaying` first and leave whatever the visitor chose alone.
 */

export type AudioSource = 'voice' | 'music' | 'guide'

interface AudioControl {
  isPlaying: () => boolean
  stop: () => void
}

const controls = new Map<AudioSource, AudioControl>()
let active: AudioSource | null = null

export function registerAudio(source: AudioSource, control: AudioControl): void {
  controls.set(source, control)
}

/** Stop every other source that is actually playing, then mark `source` as the one in charge. */
export function claimAudio(source: AudioSource): void {
  for (const [key, control] of controls) {
    if (key === source) continue
    try {
      if (control.isPlaying()) control.stop()
    } catch {
      /* a player that is already gone should not block the new sound */
    }
  }
  active = source
}

export function releaseAudio(source: AudioSource): void {
  if (active === source) active = null
}

export function activeAudio(): AudioSource | null {
  return active
}

export function anyAudioPlaying(except?: AudioSource): boolean {
  for (const [key, control] of controls) {
    if (key === except) continue
    try {
      if (control.isPlaying()) return true
    } catch {
      /* ignore */
    }
  }
  return false
}
