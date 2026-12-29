/**
 * Island desktop.
 *
 * One explorable island and a small desktop system floating on top of it.
 * The first screen has to answer three questions before it asks anyone to
 * play: who made this, what do they do, and what can I try right now.
 */

// Release switch. A saved visitor preference must never override a frozen feature.
export const voiceGuideAvailable = false

export type WorldAppId = 'work' | 'about' | 'music' | 'contact' | 'assistant'

export type WorldStationId = 'about' | 'work' | 'music' | 'contact' | 'lamp' | 'assistant'

export interface WorldStation {
  id: WorldStationId
  /** Which app this landmark opens. `lamp` is not an app: it switches the light. */
  app: WorldAppId | 'lamp'
  /** Position on the island, in world units (island is 110 × 76, origin at its centre). */
  x: number
  z: number
  /** Where the floating label hangs above the ground. */
  height: number
  /** Collision radius of the building so the car stops at the wall, not inside it. */
  radius: number
}

export const worldStations: WorldStation[] = [
  { id: 'work', app: 'work', x: 0, z: -8, height: 7.1, radius: 7.6 },
  { id: 'about', app: 'about', x: -33, z: -9, height: 9.0, radius: 4.9 },
  { id: 'music', app: 'music', x: 31, z: 8, height: 9.2, radius: 5.6 },
  { id: 'contact', app: 'contact', x: -11, z: 20, height: 8.1, radius: 3.5 },
  { id: 'lamp', app: 'lamp', x: 26, z: -22, height: 18.4, radius: 3.4 },
  { id: 'assistant', app: 'assistant', x: 8.5, z: 14.5, height: 5.1, radius: 2.2 },
]

/** The island's half extents; the top surface is a rounded rectangle. */
export const island = { halfW: 55, halfZ: 38, edge: 24 } as const

/** Where the car starts, facing north toward the Work campus. */
export const carStart = { x: 0, z: 8, heading: 0 } as const

export const worldCopy = {
  en: {
    boot: {
      kicker: "Product portfolio",
      name: "Jiaxiang Pei",
      primary: "View products",
      secondary: "Explore the island",
      experience: "About",
      contact: "Contact",
      hint: "Drive with W A S D or choose a landmark",
      touchHint: "Drag the joystick or tap a landmark",
      hintGo: "View products",
    },
    menu: { work: 'Work', about: 'About', music: 'Records', contact: 'Contact', help: 'Help', day: 'Day', night: 'Night', language: 'Language', search: 'Search' },
    windows: { work: 'Work', about: 'About', music: 'Records', contact: 'Contact', assistant: 'Assistant' },
    dock: { work: 'Work', about: 'About', music: 'Records', contact: 'Contact', assistant: 'Assistant', help: 'Help' },
    labels: {
      aboutKicker: 'About',
      aboutName: 'The Studio',
      workKicker: '{n} products',
      workName: 'The Work Hall',
      collectionKicker: 'Music',
      collectionName: 'Record shop',
      contactKicker: 'Contact',
      contactName: 'Post office',
      lampKicker: 'Lighthouse',
      lampDay: 'Switch to night',
      lampNight: 'Switch to day',
      assistantKicker: 'Guide',
      assistantName: 'Ask the guide',
    },
    island: {
      idle: 'Portfolio',
      search: 'Search',
      menu: 'Go to',
      apps: 'Apps',
      projects: 'Projects',
      light: 'Light',
      sound: 'Sound',
      play: 'Play',
      pause: 'Pause',
      prev: 'Previous record',
      next: 'Next record',
      open: 'Open',
      close: 'Close',
      closeAll: 'Close all windows',
      dayMode: 'Day mode — lamp off',
      nightMode: 'Night mode — lamp on',
      openedWork: 'Opened Work',
      restored: 'Restored',
      voiceOn: 'Voice guide on',
      voiceOff: 'Voice guide off',
    },
    voice: {
      welcome: "Welcome",
      about: "About Jiaxiang Pei",
      work: "Three products",
      music: "Records",
      contact: "Get in touch",
      lamp: "Light",
      assistant: "Assistant",
      'project-onephoto': "OnePhoto",
      'project-manufacturing': "SafeOnboard",
      'project-anti-fraud': "FraudGuard",
    },
    assistant: {
      title: "Portfolio assistant",
      status: "Portfolio Q&A",
      placeholder: "Ask about a project or role",
      send: "Send",
      clear: "New chat",
      thinking: "Looking up…",
      offline: "Answers from this portfolio",
    },
    shortcuts: {
      title: 'Controls',
      hint: 'Driving is optional: you can also click a landmark, the bottom app bar or the top menu.',
      touch: 'On this screen: drag the stick to drive, tap the prompt to open Work, and use the Dock or the Dynamic Island panel for apps.',
      windowHints: { close: 'Close window  ⌘W', min: 'Minimize to the bottom bar  ⌘M', max: 'Maximize / restore  ⌘↑' },
      groups: [
        { title: 'Windows', items: [
          { keys: '⌘ W', label: 'Close the focused window' },
          { keys: '⌘ M', label: 'Minimize the focused window to the bottom bar' },
          { keys: '⌘ ↑', label: 'Maximize / restore the focused window' },
          { keys: 'Esc', label: 'Close search or the focused window' },
        ] },
        { title: 'Everywhere', items: [
          { keys: '⌘ K', label: 'Search apps, projects and actions' },
          { keys: '?', label: 'Open this controls sheet' },
          ...(voiceGuideAvailable ? [{ keys: 'V', label: 'Voice guide on / off' }] : []),
        ] },
        { title: 'Driving', items: [
          { keys: 'W A S D', label: 'Drive (or arrow keys)' },
          { keys: 'Shift', label: 'Boost' },
          { keys: 'E', label: 'Open the landmark you are near' },
        ] },
      ],
    },
    music: {
      lede: 'Choose a record and add audio from your device. Files stay in this tab.',
      play: 'Open song',
    },
    spotlight: {
      placeholder: 'Find products, companies or songs',
      empty: 'No matches',
      apps: 'Applications',
      projects: 'Projects',
      actions: 'Actions',
      hint: '↑↓ navigate · ↵ open · esc close',
      work: 'View products',
      about: 'Open About',
      music: 'Open records',
      contact: 'Open Contact',
      toggleNight: 'Switch to night',
      toggleDay: 'Switch to day',
      closeAll: 'Close all windows',
      toggleLang: '中文',
      projectHint: 'Open in Work',
      badgeWork: 'Work',
      badgeCase: 'Case',
    },
  },
  'zh-CN': {
    boot: {
      kicker: "产品作品集",
      name: "裴家祥",
      primary: "看作品",
      secondary: "开车逛岛",
      experience: "关于",
      contact: "联系",
      hint: "WASD 驾驶　Shift 加速　靠近按 E 进入",
      touchHint: "拖动摇杆探索　轻触地标直接进入",
      hintGo: "看作品",
    },
    menu: { work: '作品', about: '关于', music: '唱片', contact: '联系', help: '帮助', day: '日间', night: '夜间', language: '语言', search: '搜索' },
    windows: { work: '作品', about: '关于', music: '唱片店', contact: '联系', assistant: '小助手' },
    dock: { work: '作品', about: '关于', music: '唱片', contact: '联系', assistant: '小助手', help: '帮助' },
    labels: {
      aboutKicker: '关于',
      aboutName: '工作室',
      workKicker: '{n} 个产品',
      workName: '作品馆',
      collectionKicker: '音乐',
      collectionName: '唱片店',
      contactKicker: '联系',
      contactName: '邮局',
      lampKicker: '灯塔',
      lampDay: '切到夜晚',
      lampNight: '切到白天',
      assistantKicker: '向导',
      assistantName: '问问小助手',
    },
    island: {
      idle: '作品集',
      search: '搜索',
      menu: '快速前往',
      apps: '应用',
      projects: '项目',
      light: '灯光',
      sound: '声音',
      play: '播放',
      pause: '暂停',
      prev: '上一张唱片',
      next: '下一张唱片',
      open: '打开',
      close: '关闭',
      closeAll: '关闭全部窗口',
      dayMode: '日间模式',
      nightMode: '夜间模式',
      openedWork: '已打开作品',
      restored: '已恢复',
      voiceOn: '语音导览已开',
      voiceOff: '语音导览已关',
    },
    voice: {
      welcome: "欢迎",
      about: "关于裴家祥",
      work: "产品作品",
      music: "唱片店",
      contact: "找我聊",
      lamp: "灯光",
      assistant: "小助手",
      'project-onephoto': "途见",
      'project-manufacturing': "安途",
      'project-anti-fraud': "反诈助手",
    },
    assistant: {
      title: "小助手",
      status: "作品集问答",
      placeholder: "输入想了解的问题",
      send: "发送",
      clear: "新对话",
      thinking: "查找中",
      offline: "根据简历和项目资料回答",
    },
    shortcuts: {
      title: '操作说明',
      hint: '点击地标直接进入　按 ? 打开玩法指南',
      touch: '拖动摇杆转向和前进　靠近建筑点提示进入　也可以直接轻触地标',
      windowHints: { close: '关闭窗口  ⌘W', min: '最小化到底部应用栏  ⌘M', max: '最大化 / 还原  ⌘↑' },
      groups: [
        { title: '窗口', items: [
          { keys: '⌘ W', label: '关闭当前窗口' },
          { keys: '⌘ M', label: '最小化到底部应用栏' },
          { keys: '⌘ ↑', label: '最大化 / 还原当前窗口' },
          { keys: 'Esc', label: '关闭搜索或当前窗口' },
        ] },
        { title: '全局', items: [
          { keys: '⌘ K', label: '搜索应用、项目和操作' },
          { keys: '?', label: '打开这张操作说明' },
          ...(voiceGuideAvailable ? [{ keys: 'V', label: '语音导览开 / 关' }] : []),
        ] },
        { title: '开车', items: [
          { keys: 'W A S D', label: '驾驶（也可以用方向键）' },
          { keys: 'Shift', label: '加速' },
          { keys: 'E', label: '打开你靠近的地标' },
        ] },
      ],
    },
    music: {
      lede: '选择唱片后可添加本地音频',
      play: '打开歌曲',
    },
    spotlight: {
      placeholder: '搜索作品、实习公司或歌曲',
      empty: '没有找到',
      apps: '应用',
      projects: '项目',
      actions: '操作',
      hint: '↑↓ 选择　↵ 打开　Esc 关闭',
      work: '打开作品馆',
      about: '打开关于',
      music: '打开唱片店',
      contact: '打开联系',
      toggleNight: '切换到夜间',
      toggleDay: '切换到日间',
      closeAll: '关闭全部窗口',
      toggleLang: 'EN',
      projectHint: '在作品里打开',
      badgeWork: '项目',
      badgeCase: '案例',
    },
  },
} as const

export type WorldCopy = (typeof worldCopy)['en']

export function worldText(zh: boolean): WorldCopy {
  return (zh ? worldCopy['zh-CN'] : worldCopy.en) as WorldCopy
}
