<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { albums, covers, selectedRecord as cover, available, isPlaying, toggleRecord, chooseRecord, pickFiles, playlist, favourites } from '@/app/record-player'
import { useEmailCopy } from '@/app/copy-email'
import { worldText, type WorldAppId } from '@/data/world'
import { awards, roles, school, target, email } from '@/data/products'
import AssistantApp from './AssistantApp.vue'
import ProductShowcase from './ProductShowcase.vue'
import WorldIcon from './WorldIcon.vue'
const props = defineProps<{ app: WorldAppId; jump?: {index:number}; projectId?: string; zh: boolean }>()
const emit = defineEmits<{ assistantAction: [kind: string, value: string]; 'update:projectId': [id: string] }>()
const copy = computed(() => worldText(props.zh))
const lang = computed(() => props.zh ? 'zh-CN' : 'en')
const { mail, label: copyLabel, copyEmail } = useEmailCopy()
const album = computed(() => albums[cover.value]!)
const libraryTab = ref<'playable' | 'collection'>(available(cover.value) ? 'playable' : 'collection')
const shelf = computed(() => libraryTab.value === 'playable' ? playlist.value : favourites)
watch([cover, () => available(cover.value)], ([, ready]) => {
  libraryTab.value = ready ? 'playable' : 'collection'
})

function switchShelf(tab: 'playable' | 'collection') {
  libraryTab.value = tab
  if (!shelf.value.includes(cover.value)) cover.value = shelf.value[0]!
}

</script>

<template>
  <ProductShowcase v-if="app==='work'" :id="projectId" :jump="jump" @select="emit('update:projectId',$event)" />
  <div v-else-if="app==='about'" class="bio">
    <header>
      <div>
        <h2>{{zh ? '裴家祥' : 'Jiaxiang Pei'}}</h2>
        <p>{{target[lang]}}</p>
        <small>{{school[lang]}}</small>
      </div>
      <img src="/images/photo/portrait-cutout.webp" alt="">
    </header>
    <section>
      <h3>{{zh?'实习经历':'Internships'}}</h3>
      <article v-for="role in roles" :key="role.time">
        <div><strong>{{role.company[lang]}}</strong><span>{{role.title[lang]}}</span><time>{{role.time}}</time></div>
        <p>{{role.work[lang]}}</p>
      </article>
    </section>
    <section>
      <h3>{{zh?'竞赛荣誉':'Awards'}}</h3>
      <p v-for="award in awards" :key="award.en">{{award[lang]}}</p>
    </section>
  </div>
  <!-- MUSIC -->
  <div v-else-if="app === 'music'" class="app app-music">
    <div class="music-top">
      <div>
        <p class="app-eyebrow">{{ copy.labels.collectionKicker }}　{{ album.no }}</p>
        <h2>{{ album.title }}</h2>
        <p class="music-sub">{{ album.source }}　{{ album.mood }}</p>
      </div>
      <button type="button" class="app-btn music-play" :aria-pressed="isPlaying(cover)" @click="toggleRecord(cover)">
        <WorldIcon v-if="available(cover)" :name="isPlaying(cover) ? 'pause' : 'play'" />
        {{ available(cover) ? (isPlaying(cover) ? copy.island.pause : copy.island.play) : (zh ? '选本地音频' : 'Choose audio') }}
      </button>
    </div>
    <div class="record-tabs">
      <button type="button" :disabled="!playlist.length" :aria-pressed="libraryTab === 'playable'" @click="switchShelf('playable')">
        {{ zh ? '可播放' : 'Ready' }} · {{ playlist.length }}
      </button>
      <button type="button" :aria-pressed="libraryTab === 'collection'" @click="switchShelf('collection')">
        {{ zh ? '收藏' : 'Favourites' }} · {{ favourites.length }}
      </button>
      <button type="button" @click="pickFiles(cover)">{{ zh ? '＋ 添加音频' : '+ Add audio' }}</button>
    </div>
    <p class="music-lede">{{ libraryTab === 'playable' ?
      (zh ? '关闭唱片店后音乐会继续播放' : 'Pick a cover to play. Music continues when you close the shop.') : copy.music.lede }}</p>
    <ul class="music-shelf" :class="{ 'music-shelf--pair': shelf.length <= 2 }" :aria-label="copy.labels.collectionName">
      <li v-for="i in shelf" :key="albums[i]!.id">
        <button type="button" class="music-item"
          :class="{ 'is-on': i === cover }"
          :aria-current="i === cover"
          :aria-label="albums[i]!.title + ' · ' + albums[i]!.source"
          @click="chooseRecord(i)">
          <img :src="covers[i]" alt="" draggable="false">
          <span class="music-item__no">{{ isPlaying(i) ? (zh ? '播放中' : 'Playing') : albums[i]!.no }}</span>
          <span class="music-item__title">{{ albums[i]!.title }}</span>
          <small>{{ albums[i]!.source }}</small>
        </button>
      </li>
    </ul>

  </div>

  <!-- ASSISTANT -->
  <AssistantApp
    v-else-if="app === 'assistant'"
    :zh="zh"
    @action="(kind, value) => emit('assistantAction', kind, value)"
  />


  <section v-else class="write-me">
    <h2>{{ zh ? '找我聊' : 'Get in touch' }}</h2>
    <a ref="mail" class="contact-mail" :href="'mailto:'+email">{{ email }}</a>
    <button type="button" class="app-btn" aria-live="polite" @click="copyEmail">{{ copyLabel }}</button>
  </section>
</template>

<style scoped>
.bio,.write-me{color:var(--wp-ink);min-height:100%;background:var(--wp-glass-solid);container-type:inline-size}
.bio header{display:flex;align-items:center;position:relative;padding:28px 6%;min-height:185px;background:linear-gradient(92deg,#fff9eafc,#fff9ead9 44%,#fff9ea25),url('/ink-tide/01-lake.webp') center 54%/cover;color:#182e31;overflow:hidden}
.is-night .bio header{background:linear-gradient(98deg,#111b28 12%,#122438eb 48%,#0d203299),url('/ink-tide/03-below.webp') center/cover;color:#f3f3ec}
.is-night .bio header img{filter:brightness(.84) saturate(.84) drop-shadow(0 5px 14px #050c1699)}
.bio header div{width:75%;position:relative;z-index:1}
.bio header img{position:absolute;right:3%;bottom:0;max-width:29%;height:95%;object-fit:contain;object-position:center bottom;filter:drop-shadow(0 6px 15px #14262b26)}
.bio h2,.write-me h2{margin:0;font-size:clamp(29px,6cqw,42px);line-height:1.3;color:inherit}
.bio header p{margin:10px 0 6px;font-size:clamp(14px,2.8cqw,18px);font-weight:650}
.bio small{font-size:clamp(12px,2.2cqw,14px)}
.bio section{margin:0 6%;padding:22px 0}
.bio section+section{border-top:1px solid var(--wp-rule)}
.bio h3{font-size:17px;font-weight:720;margin:0 0 12px;color:inherit}
.bio article+article{margin-top:15px}
.bio article div{display:flex;gap:4px 12px;flex-wrap:wrap;font-size:14px;align-items:center}
.bio time{margin-left:auto;font:12px 'JetBrains Mono',monospace;color:var(--wp-dim)}
.bio section p{font-size:14px;color:var(--wp-ink-2);margin:5px 0;line-height:1.7}
.write-me{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:18px;padding:9%;color:#162a2c;background:linear-gradient(115deg,#f9f7ebfa,#f8f3ded6 46%,#ecebd849),url('/ink-tide/02-boat.webp') center/cover}
.write-me .contact-mail{font:550 clamp(17px,5cqw,25px)/1.38 Inter,sans-serif;letter-spacing:-.02em;margin:0;color:inherit}
.write-me .app-btn{background:#163d39;color:white;margin-top:5px}
@container(max-width:465px){
 .bio header{padding:18px 5%;min-height:155px}
 .bio header p{max-width:15em}
 .bio header small{display:block;max-width:15em;line-height:1.7}
 .bio section{padding:18px 0}
 .bio time{width:100%}
 .bio section p{font-size:13px}
}
</style>
