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
  title: string
  source: string
  mood: string
  fit: 'cover' | 'poster'
  blend?: 'multiply'
  position: string
  palettes: Record<EditionMode, Palette>
}

export const defaultRecord = 2 // 演员

export const albums: Album[] = [
  {
    id: '186016', no: '01', ratio: 1,
    title: '晴天', source: '周杰伦', mood: '叶惠美',
    fit: 'cover', position: '50% 50%',
    palettes: {
      day: { bg: '#f4e8d4', bg2: '#ffe4c4', ink: '#1c1a16', dim: '#6c5f50', rule: '#cbb99d', accent: '#ff7a1a', accent2: '#2fb7a8', wash: '#ffb37a' },
      night: { bg: '#1b1410', bg2: '#2c1c12', ink: '#fff3e2', dim: '#cbb7a1', rule: '#4d392a', accent: '#ff9142', accent2: '#4fd8c8', wash: '#7a3b17' },
    },
  },
  {
    id: '108914', no: '02', ratio: 1,
    title: '江南', source: '林俊杰', mood: '第二天堂',
    fit: 'cover', position: '50% 50%',
    palettes: {
      day: { bg: '#e8f2f7', bg2: '#cfe7f3', ink: '#102027', dim: '#4d6470', rule: '#b6ccd7', accent: '#ff5a36', accent2: '#1aa7c9', wash: '#8ed4ea' },
      night: { bg: '#0d1b2a', bg2: '#13293d', ink: '#eaf6ff', dim: '#a8c1d1', rule: '#27455c', accent: '#ff7a5c', accent2: '#4ed8ff', wash: '#1c5470' },
    },
  },
  {
    id: '32507038', no: '03', ratio: 1,
    title: '演员', source: '薛之谦', mood: '绅士',
    fit: 'cover', position: '50% 50%',
    palettes: {
      day: { bg: '#e9f5ff', bg2: '#cfeeff', ink: '#0b1b24', dim: '#4b6878', rule: '#b5d7e7', accent: '#00a6d6', accent2: '#ff4d6d', wash: '#7bd8f5' },
      night: { bg: '#071521', bg2: '#0b2233', ink: '#e6f8ff', dim: '#9dc6d8', rule: '#183a4e', accent: '#33c6f0', accent2: '#ff6b83', wash: '#0e4c66' },
    },
  },
  {
    id: '185904', no: '04', ratio: 1,
    title: '夜曲', source: '周杰伦', mood: '十一月的萧邦',
    fit: 'cover', position: '50% 50%',
    palettes: {
      day: { bg: '#f6efdf', bg2: '#ffe6c9', ink: '#1e1a17', dim: '#6f6157', rule: '#d5c3ab', accent: '#e23b2e', accent2: '#f4b400', wash: '#ffcf7d' },
      night: { bg: '#1e1412', bg2: '#2f1b16', ink: '#ffeede', dim: '#d2b6a9', rule: '#4c322c', accent: '#ff5a45', accent2: '#ffc247', wash: '#6d2f1d' },
    },
  },
  {
    id: '25727803', no: '05', ratio: 1,
    title: '修炼爱情', source: '林俊杰', mood: '因你而在',
    fit: 'cover', position: '50% 50%',
    palettes: {
      day: { bg: '#e7eefb', bg2: '#cfe0f7', ink: '#101c2c', dim: '#566a83', rule: '#b9cbe0', accent: '#4f7cff', accent2: '#b38cff', wash: '#9cc6ff' },
      night: { bg: '#0b1225', bg2: '#141d3a', ink: '#edf2ff', dim: '#a9b7d9', rule: '#293659', accent: '#7d9dff', accent2: '#caa8ff', wash: '#263b74' },
    },
  },
  {
    id: '27808044', no: '06', ratio: 1,
    title: '丑八怪', source: '薛之谦', mood: '意外',
    fit: 'cover', position: '50% 50%',
    palettes: {
      day: { bg: '#efe6fa', bg2: '#e2d2f6', ink: '#1b1230', dim: '#66587f', rule: '#cdbbdf', accent: '#8b5cf6', accent2: '#ff4fa3', wash: '#c4a6ff' },
      night: { bg: '#120a24', bg2: '#1d1038', ink: '#f5ecff', dim: '#c0b1de', rule: '#3a2a5c', accent: '#b18aff', accent2: '#ff6bc4', wash: '#41206e' },
    },
  },
  {
    id: '418603077', no: '07', ratio: 1,
    title: '告白气球', source: '周杰伦', mood: '周杰伦的床边故事',
    fit: 'cover', position: '50% 50%',
    palettes: {
      day: { bg: '#ffeef4', bg2: '#ffe0ec', ink: '#2a1522', dim: '#806071', rule: '#e8c3d4', accent: '#ff5f9e', accent2: '#45c8a1', wash: '#ffa8c8' },
      night: { bg: '#24101d', bg2: '#37182b', ink: '#fff0f7', dim: '#d8b3c7', rule: '#5a2b45', accent: '#ff7fb4', accent2: '#5fe0b7', wash: '#672647' },
    },
  },
  {
    id: '415792881', no: '08', ratio: 1,
    title: '刚刚好', source: '薛之谦', mood: '初学者',
    fit: 'cover', position: '50% 50%',
    palettes: {
      day: { bg: '#f3ecdf', bg2: '#e9dcc6', ink: '#211710', dim: '#796656', rule: '#d4c1a8', accent: '#b3372c', accent2: '#c9a227', wash: '#d9a878' },
      night: { bg: '#170d0b', bg2: '#251310', ink: '#fff0e2', dim: '#d6b9a8', rule: '#4a2b24', accent: '#e0553f', accent2: '#e0b64a', wash: '#5b2419' },
    },
  },
]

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
