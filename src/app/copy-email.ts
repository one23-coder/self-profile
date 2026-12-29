import { computed, onBeforeUnmount, ref } from 'vue'
import { useLocale } from './locale'
import { email } from '@/data/products'

export function useEmailCopy() {
  const { isZh } = useLocale()
  const mail = ref<HTMLElement | null>(null)
  const copy = ref<'copy' | 'copied' | 'selected' | 'manual'>('copy')
  const label = computed(() => (isZh.value
    ? {copy:'复制邮箱', copied:'已复制', selected:'已选中邮箱', manual:'请手动复制'}
    : {copy:'Copy email', copied:'Copied', selected:'Email selected', manual:'Select and copy'})[copy.value])
  let timer = 0
  let attempt = 0

  function selectEmail() {
    const el = mail.value
    if (!el?.isConnected) return false
    try {
      const selection = window.getSelection()
      if (!selection) return false
      const range = document.createRange()
      range.selectNodeContents(el)
      selection.removeAllRanges()
      selection.addRange(range)
      return selection.toString() === email && el.contains(selection.anchorNode)
    } catch {
      return false
    }
  }

  async function copyEmail() {
    const current = ++attempt
    clearTimeout(timer)
    try {
      await navigator.clipboard.writeText(email)
      if (current !== attempt) return
      copy.value = 'copied'
    } catch {
      if (current !== attempt) return
      copy.value = selectEmail() ? 'selected' : 'manual'
    }
    timer = window.setTimeout(() => { copy.value = 'copy' }, 3500)
  }

  onBeforeUnmount(() => {
    attempt++
    clearTimeout(timer)
  })
  return { mail, copy, label, copyEmail }
}
