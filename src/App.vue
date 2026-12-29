<script setup lang="ts">
import { watchEffect } from 'vue'
import { useLocale } from '@/app/locale'
import { useEditionMode } from '@/app/mode'
import { paperColor } from '@/data/after-class'
import RecordBar from '@/components/RecordBar.vue'
const { locale, isZh } = useLocale()
const { mode } = useEditionMode()
watchEffect(() => {
  const bg = paperColor(mode.value)
  document.documentElement.lang = locale.value
  document.documentElement.dataset.mode = mode.value
  document.documentElement.style.backgroundColor = bg
  document.body.style.backgroundColor = bg
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
})
function skip() { document.getElementById('main')?.focus({preventScroll:true}) }
</script>
<template>
  <a class="skip-link" href="#main" @click.prevent="skip">{{ isZh ? '跳到主要内容' : 'Skip to content' }}</a>
  <main id="main" tabindex="-1"><RouterView /></main>
  <RecordBar />
</template>
