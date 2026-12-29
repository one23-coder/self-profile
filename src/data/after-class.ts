export type EditionMode = 'day' | 'night'

export interface Palette {
  bg: string
  bg2: string
  ink: string
  dim: string
  rule: string
  accent: string
  accent2: string
  wash: string
}

export interface Album {
  id: string
  no: string
  ratio: number
  length?: string
  searchTitle?: string
  title: string
  source: string
  mood: string
  fit: 'cover' | 'poster'
  blend?: 'multiply'
  position: string
  palettes: Record<EditionMode, Palette>
}

export const defaultRecord = 0

// One sequence for the 3D shop, shelf, search, player and production build.
const records = [
  ['your-name', '刻在我心底的名字', '卢广仲', '刻在我心底的名字', '5:20'],
  ['young', '年少有为', '李荣浩', '年少有为', '4:39'],
  ['snow', '认真的雪', '薛之谦', '薛之谦', '4:19'],
  ['fish', '鱼仔', '卢广仲', '鱼仔', '4:41'],
  ['bathroom', '浴室 (2019 Reprise)', 'deca joins', '浴室 (2019 Reprise)', '4:54'],
  ['time-machine', 'time machine (feat. aren park)', 'mj apanay', 'seen 11:23 pm', '3:46'],
] as const

const palettes = {
  day: { bg: '#f4e8d4', bg2: '#ffe4c4', ink: '#1c1a16', dim: '#6c5f50', rule: '#cbb99d', accent: '#ff7a1a', accent2: '#2fb7a8', wash: '#ffb37a' },
  night: { bg: '#1b1410', bg2: '#2c1c12', ink: '#fff3e2', dim: '#cbb7a1', rule: '#4d392a', accent: '#ff9142', accent2: '#4fd8c8', wash: '#7a3b17' },
}

export const albums: Album[] = records.map(([id,title,source,mood,length],i) => ({
  id, no: String(i + 1).padStart(2,'0'), title: title.split(' (feat.')[0]!, searchTitle:title,
  source: id==='time-machine' ? 'mj apanay, aren park' : source, mood, length,
  ratio: 1, fit: 'cover', position: '50% 50%', palettes,
}))

export const audioPath = (id:string) => 'audio/music/playback/' + id + '.mp3'
export const sleevePath = (id:string) => 'audio/music/covers/' + id + '.jpg'

const ROOM = {
  day: { paper: '#f5f3ee', paper2: '#ebe8e0', ink: '#14161a', dim: '#5f636b', rule: 'rgba(20,22,26,0.14)' },
  night: { paper: '#0f1114', paper2: '#171a1e', ink: '#f3f1ea', dim: '#a7a49c', rule: 'rgba(243,241,234,0.16)' },
} as const

export function paperColor(mode: EditionMode): string {
  return ROOM[mode].paper
}

export function paletteVars(album: Album, mode: EditionMode): Record<string, string> {
  const p = album.palettes[mode]
  const room = ROOM[mode]
  return {
    '--paper': room.paper,
    '--bg': room.paper,
    '--bg-2': room.paper2,
    '--ink': room.ink,
    '--ink-2': room.ink,
    '--ink-3': room.dim,
    '--ink-4': room.dim,
    '--dim': room.dim,
    '--rule': room.rule,
    '--line': room.rule,
    '--line-strong': room.dim,
    '--blue': p.accent,
    '--accent': p.accent,
    '--accent-2': p.accent2,
    '--wash': p.wash,
    '--fog': room.paper,
    '--vermilion': p.accent,
    '--vermilion-deep': p.accent,
    '--vermilion-light': p.accent2,
  }
}
