<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useLocale } from '@/app/locale'
import WorldIcon from './world/WorldIcon.vue'
import {
  albums, covers, picker, importFiles, activeRecord, current, playing, elapsed, duration, volume, expanded,
  toggleRecord, stepRecord, stopRecord, seek, setVolume, notice, pickFiles,
} from '@/app/record-player'

const { isZh: zh } = useLocale()
const route = useRoute()
const album = computed(() => albums[current.value]!)
const time = (seconds: number) => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
const message = computed(() => ({
  retry: zh.value ? '音乐连接中断' : 'Audio unavailable',
  decode: zh.value ? '音频无法播放，请换一个文件。' : 'Cannot play this file. Choose another.',
  unmatched: zh.value ? '请选择音频文件' : 'Select an audio file',
  partial: zh.value ? '已跳过不支持的文件' : 'Skipped unsupported files',
  blocked: zh.value ? '请再点一次播放。' : 'Press play again.',
  '': '',
})[notice.value])
</script>

<template>
  <input ref="picker" hidden type="file" multiple accept=".mp3,.m4a,.aac,.flac,.ogg,.wav" @change="importFiles">
  <aside v-if="activeRecord !== null" class="record-bar" :class="{ home: route.name === 'home', expanded }"
    :aria-label="zh ? '音乐播放器' : 'Music player'" @keydown.stop @keydown.esc="expanded = false">
    <div class="row-controls">
      <button class="identity" :aria-label="zh ? '展开或收起播放器' : 'Expand or collapse player'"
        :aria-expanded="expanded" @click="expanded = !expanded">
        <img :src="covers[current]" alt="">
        <span>{{ album.title }}<small>{{ album.source }}</small></span>
      </button>
      <button class="skip" :aria-label="zh ? '上一首' : 'Previous'" @click="stepRecord(-1)"><WorldIcon name="prev" /></button>
      <button class="toggle" :aria-label="playing ? (zh ? '暂停' : 'Pause') : (zh ? '播放' : 'Play')" @click="toggleRecord(current)">
        <WorldIcon :name="playing ? 'pause' : 'play'" />
      </button>
      <button class="skip" :aria-label="zh ? '下一首' : 'Next'" @click="stepRecord(1)"><WorldIcon name="next" /></button>
      <button v-if="expanded" class="stop" :aria-label="zh ? '停止并关闭' : 'Stop and close'" @click="stopRecord">×</button>
    </div>
    <template v-if="expanded">
      <div class="settings">
        {{ time(elapsed) }}
        <input type="range" min="0" :max="duration || 1" step="0.1" :value="elapsed" :disabled="!duration"
          :aria-label="zh ? '歌曲进度' : 'Seek'" @input="seek(($event.target as HTMLInputElement).valueAsNumber)">
        {{ time(Math.round(duration)) }}
      </div>
      <div class="settings">
        <WorldIcon :name="volume ? 'volume' : 'volumeOff'" />
        <input type="range" min="0" max="1" step="0.01" :value="volume" :aria-label="zh ? '音乐音量' : 'Volume'"
          @input="setVolume(($event.target as HTMLInputElement).valueAsNumber)">
        <button @click="pickFiles(current)">{{ zh ? '选音频' : 'Add files' }}</button>
      </div>
    </template>
  </aside>
  <div v-if="message" role="alert" class="record-message">
    {{ message }}
    <button v-if="notice==='retry'" @click="toggleRecord(current)">{{zh?'重试':'Retry'}}</button>
    <button :aria-label="zh ? '关闭提示' : 'Dismiss'" @click="notice = ''">×</button>
  </div>
</template>

<style scoped>
.record-bar, .record-message {
  position: fixed;
  right: 18px;
  bottom: calc(16px + env(safe-area-inset-bottom));
  z-index: 90;
  border-radius: 28px;
  background: #151618;
  color: #fff9ef;
  box-shadow: 0 6px 22px #10111435;
  font: 600 13px/1.35 Inter, 'Microsoft YaHei', sans-serif;
  padding: 7px;
}
.record-bar.home { bottom: calc(90px + env(safe-area-inset-bottom)); }
.record-bar.expanded { width: min(310px, calc(100vw - 24px)); border-radius: 22px; padding: 10px 12px; }
.row-controls, .identity, .settings, .record-message { display: flex; align-items: center; gap: 8px; }
.row-controls { gap: 3px; }
button { color: inherit; display: grid; place-items: center; min-width: 32px; height: 34px; border-radius: 18px; }
button:hover { background: #ffffff22; }
button:focus-visible { outline: 2px solid #ff8865; }
button.identity span { overflow:hidden; text-overflow:ellipsis; }
button.identity { min-width:0; display: flex; flex: 1; text-align: left; padding-right: 10px; white-space: nowrap; }
img { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; }
small { display: block; font-weight: 400; color: #ccc; }
.toggle { color: #17191d; background: #fff8ee; width: 34px; }
.toggle:hover { background: #ff865f; }
svg { width: 16px; height: 16px; }
.settings { margin: 10px 5px 0; font-size: 11px; color: #f1ede5; font-variant-numeric: tabular-nums; }
input { flex: 1; min-width: 0; accent-color: #ff7146; cursor: pointer; }
.settings button { padding: 0 9px; background: #ffffff20; }
.record-message { top: 62px; left: 50%; right: auto; bottom: auto; transform: translateX(-50%); z-index: 150; padding-left: 15px; width: max-content; max-width: 95vw; }
.stop, .record-message button { font-size: 20px; }
:global(body:has(.spot, .shortcuts) .record-bar) { display: none; }
@media(min-width: 821px) {
  :global(body:has(.world-page.is-entered .island--music) .record-bar.home:not(.expanded)) { display: none; }
}
@media(max-width: 820px) {
  .record-bar:not(.expanded) .identity span, .record-bar:not(.expanded) .skip { display: none; }
  .record-bar:not(.expanded) .identity { padding-right: 0; }
  .record-bar.home:not(.expanded) { top: 2px; bottom: auto; left: 38px; right: auto; padding: 2px; }
  .record-bar.home:not(.expanded) :is(button,img) { height: 28px; min-width: 28px; width: 28px; }
}
</style>
