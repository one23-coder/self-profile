<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
// Adapted from FraudGuard's user/login.html, scaled to the host window.
defineProps<{ closed?:boolean }>()
const pair=ref<HTMLElement>()
let frame=0
let px=0,py=0
function follow(event:PointerEvent) {
  px=event.clientX
  py=event.clientY
  if(frame)return
  frame=requestAnimationFrame(()=>{
    frame=0
    const el=pair.value
    if(!el || !el.offsetWidth || matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const rect=el.getBoundingClientRect()
    const clamp=(value:number)=>Math.min(1,Math.max(-1,value))
    const x=clamp((px-rect.left-rect.width/2)/Math.max(105,rect.width*1.45))
    const y=clamp((py-rect.top-rect.height/2)/Math.max(95,rect.height*2.5))
    el.style.setProperty('--dx',x+'')
    el.style.setProperty('--dy',y+'')
  })
}
function reset(){
  cancelAnimationFrame(frame)
  frame=0
  pair.value?.style.removeProperty('--dx')
  pair.value?.style.removeProperty('--dy')
}
onMounted(()=>{
  window.addEventListener('pointermove',follow,{passive:true})
  window.addEventListener('pointerdown',follow,{passive:true})
  document.addEventListener('pointerleave',reset)
  window.addEventListener('blur',reset)
})
onUnmounted(()=>{
  window.removeEventListener('pointermove',follow)
  window.removeEventListener('pointerdown',follow)
  document.removeEventListener('pointerleave',reset)
  window.removeEventListener('blur',reset)
  reset()
})
</script>
<template>
  <span ref="pair" class="guards" :class="{closed}" aria-hidden="true">
    <span v-for="tone in ['blue','white']" :key="tone" class="bodyguard" :class="tone">
      <span class="face"><i/><i/></span>
    </span>
  </span>
</template>
<style scoped>
.guards{--dx:0;--dy:0;display:inline-flex;align-items:center;justify-content:space-between;width:var(--pair-size,150px);flex:none;pointer-events:none}
.bodyguard{position:relative;width:41%;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;background:#1d4ed8;box-shadow:0 6px 16px #0002,0 0 20px #ffffff80;transform:perspective(260px) rotateY(calc(var(--dx)*8deg)) rotateX(calc(var(--dy)*-6deg));transition:transform .17s}
.white{background:#fff;box-shadow:inset 0 0 0 1px #e0e0e0,0 6px 16px #0002,0 0 20px #ffffff80}
.face{width:52%;height:21%;border-radius:999px;background:#b4d2f0;display:flex;align-items:center;justify-content:space-around;position:relative;translate:calc(var(--dx)*7%) calc(var(--dy)*16%);transition:translate .14s}
.white .face{background:#cecece}
.face:after{content:'';position:absolute;top:132%;left:42%;width:16%;height:19%;border-radius:20px;background:#929292}
i{width:21%;aspect-ratio:1;border-radius:50%;background:#252b35;translate:calc(var(--dx)*46%) calc(var(--dy)*31%);transition:translate .1s,scale .14s}
@media(prefers-reduced-motion:no-preference){.guards:not(.closed) i{animation:blink 4.5s infinite}.white i{animation-delay:.15s!important}}
@keyframes blink{0%,46%,50%,100%{scale:1}48%{scale:1 .18}}
.closed i{translate:0;scale:1.24 .2}
.closed .face{translate:0 18%}
</style>
