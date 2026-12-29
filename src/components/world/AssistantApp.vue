<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { answerQuestion, assistantGreeting, assistantSuggestions, type AssistantAction } from '@/data/assistant'
import { worldText } from '@/data/world'
import WorldIcon from './WorldIcon.vue'

const props = defineProps<{ zh: boolean }>()
const emit = defineEmits<{ action: [kind: string, value: string] }>()

const copy = computed(() => worldText(props.zh).assistant)

interface Message {
  id: number
  role: 'bot' | 'user'
  text: string
  source?: string
  actions?: AssistantAction[]
}

let seq = 0
const messages = ref<Message[]>([])
const draft = ref('')
const busy = ref(false)
const listEl = ref<HTMLElement | null>(null)
const inputEl = ref<HTMLInputElement | null>(null)
const connected = ref(false)
const useModel = ref(false)
let active: AbortController | undefined
onMounted(async () => {
  try {
    const result = await fetch('/api/assistant', {signal:AbortSignal.timeout(3000)})
    if (result.ok && result.headers.get('content-type')?.includes('application/json')) {
      connected.value = (await result.json()).enabled === true
    }
  } catch { /* Static hosting uses the local catalogue. */ }
})

const suggestions = computed(() => assistantSuggestions(props.zh))

function greetingMessage(): Message {
  return { id: ++seq, role: 'bot', text: assistantGreeting(props.zh) }
}

function reset() {
  active?.abort()
  active = undefined
  messages.value = [greetingMessage()]
  draft.value = ''
  busy.value = false
}

reset()

watch(
  () => props.zh,
  () => {
    // Only refresh the language of the conversation when nothing has been asked yet.
    if (messages.value.length === 1 && messages.value[0]?.role === 'bot') messages.value = [greetingMessage()]
  },
)

function scrollDown() {
  nextTick(() => {
    const el = listEl.value
    if (el) el.scrollTop = el.scrollHeight
  })
}

async function send(text?: string) {
  const query = (text ?? draft.value).trim()
  if (!query || busy.value) return
  messages.value.push({ id: ++seq, role: 'user', text: query })
  draft.value = ''
  busy.value = true
  scrollDown()
  const zh = props.zh
  const task = new AbortController()
  active = task
  let intent: string | undefined
  if (useModel.value && connected.value && answerQuestion(query, zh).source) {
    const timeout = setTimeout(() => task.abort('timeout'), 8000)
    try {
      const result = await fetch('/api/assistant', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({query}), signal:task.signal
      })
      if(result.ok) intent = (await result.json()).intent
    } catch { /* Use local matching for network errors. */ }
    finally { clearTimeout(timeout) }
  }
  if (active !== task || (task.signal.aborted && task.signal.reason!=='timeout')) return
  const reply = answerQuestion(query, zh, intent)
  messages.value.push({id:++seq,role:'bot',...reply})
  busy.value = false
  scrollDown()
}

function onKeydown(e: KeyboardEvent) {
  if (!e.isComposing && e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    send()
  }
}

function runAction(action: AssistantAction) {
  emit('action', action.kind, action.value)
}

onBeforeUnmount(() => active?.abort())
</script>

<template>
  <div class="app app-assistant">
    <header class="assistant-head">
      <span class="assistant-avatar" :class="{'is-thinking':busy}"><WorldIcon name="assistant"/></span>
      <div class="assistant-id">
        <strong>{{ copy.title }}</strong>
        <span><i class="assistant-dot" aria-hidden="true"></i>{{ copy.status }}</span>
      </div>
      <button type="button" class="assistant-clear" :title="copy.clear" :aria-label="copy.clear" @click="reset">
        <WorldIcon name="refresh" />
        <span>{{ copy.clear }}</span>
      </button>
    </header>

    <div ref="listEl" class="assistant-log" role="log" aria-live="polite">
      <div v-for="message in messages" :key="message.id" class="assistant-msg" :class="`is-${message.role}`">
        <div class="assistant-bubble">
          <p v-for="(line, i) in message.text.split('\n')" :key="i">{{ line }}</p>
          <small v-if="message.source" class="answer-source">{{message.source}}</small>
          <div v-if="message.actions?.length" class="assistant-actions">
            <button
              v-for="action in message.actions"
              :key="action.value"
              type="button"
              class="assistant-action"
              @click="runAction(action)"
            >
              {{ props.zh ? action.label['zh-CN'] ?? action.label.en : action.label.en ?? action.label['zh-CN'] }} <span aria-hidden="true">↗</span>
            </button>
          </div>
        </div>
      </div>
      <div v-if="busy" class="assistant-msg is-bot">
        <div class="assistant-bubble assistant-typing" role="status">
          <i></i><i></i><i></i><span>{{ copy.thinking }}</span>
        </div>
      </div>
    </div>

    <div class="assistant-suggestions">
      <button v-for="s in suggestions" :key="s" type="button" class="assistant-chip" @click="send(s)">{{ s }}</button>
    </div>

    <form class="assistant-form" @submit.prevent="send()">
      <input
        ref="inputEl"
        v-model="draft"
        maxlength="250"
        type="text"
        :placeholder="copy.placeholder"
        autocomplete="off"
        spellcheck="false"
        :aria-label="copy.placeholder"
        @keydown="onKeydown"
      >
      <button type="submit" class="assistant-send" :disabled="busy || !draft.trim()" :aria-label="copy.send">
        <WorldIcon name="arrow" />
      </button>
    </form>
    <label v-if="connected" class="assistant-note"><input v-model="useModel" type="checkbox"> {{zh?'用 DeepSeek 理解问题　仅发送本次提问':'Send this question to DeepSeek for topic matching'}}</label>
    <p v-else class="assistant-note">{{ copy.offline }}</p>
  </div>
</template>
