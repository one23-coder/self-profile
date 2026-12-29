<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import travelArt from '@/assets/interaction/panel-2.svg'
import factoryArt from '@/assets/interaction/welder-training.webp'
import guardArt from '@/assets/interaction/ill-pro.svg'
const art = [travelArt, factoryArt, guardArt]
import PhotoDemo from './PhotoDemo.vue'
import SafeDemo from './SafeDemo.vue'
import FraudDemo from './FraudDemo.vue'
import { projects } from '@/data/products'
import { useLocale } from '@/app/locale'
const props = defineProps<{ id?: string; jump?: {index:number} }>()
const emit = defineEmits<{ select: [id: string] }>()
const { locale: lang, isZh: zh } = useLocale()
const item = computed(() => projects.find(p => p.id === props.id) ?? projects[0]!)
const pos = ref(0)
const frame = computed(() => item.value.steps[pos.value] ?? item.value.steps[0]!)
const url = (src: string) => src.startsWith('/') ? src : '/images/products/' + src
const root = ref<HTMLElement>()
const viewer = ref<HTMLDialogElement>()
const full = ref(false)
const mobile = ref(false)
const shown = computed(() => mobile.value && frame.value.mobile ? frame.value.mobile : frame.value.src)
function show(i: number) {
  pos.value = (i + item.value.steps.length) % item.value.steps.length
  full.value = false
  if (!frame.value.mobile) mobile.value = false
  nextTick(() => viewer.value?.querySelector('.view-pan')?.scrollTo(0,0))
}
function focusDemo() {
  const tabs=root.value?.querySelector<HTMLElement>('.phases')
  tabs?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true})
  tabs?.scrollIntoView({block:'start'})
}
function changeStep(i:number) {
  show(i)
  nextTick(()=>{
    const host=root.value?.closest('.win__body')
    const tabs=root.value?.querySelector('.phases')
    if(host && tabs && tabs.getBoundingClientRect().top<host.getBoundingClientRect().top)
      host.scrollTop+=tabs.getBoundingClientRect().top-host.getBoundingClientRect().top
  })
}
function enlarge(phone = false) {
  mobile.value = phone
  full.value = false
  viewer.value?.showModal()
}
watch(item, () => {
  show(0)
  mobile.value = false
  root.value?.closest('.win__body')?.scrollTo(0,0)
})
watch(()=>props.jump,jump=>{
  if (jump) { show(jump.index); nextTick(focusDemo) }
},{immediate:true})
</script>

<template>
  <section ref="root" class="showcase" :data-product="item.id">
    <nav class="product-nav" :aria-label="zh ? '产品作品' : 'Products'">
      <button v-for="(p,i) in projects" :key="p.id" :data-project="p.id" :aria-pressed="p.id === item.id" @click="emit('select',p.id)">
        <img :src="art[i]" alt="">
        <span><i>{{p.index}}</i><strong>{{ p.shortTitle[lang] }}</strong></span>
      </button>
    </nav>
    <div class="product-body">
      <div class="intro">
        <h2>{{ item.category[lang] }}</h2>
        <span class="role"><b>{{zh?'职责':'Role'}}</b>{{item.role[lang]}}</span>
      </div>
      <p class="summary">{{ item.summary[lang] }}</p>
      <dl class="overview">
        <div><dt>{{zh?'关键决策':'Key decision'}}</dt><dd>{{item.decision[lang]}}</dd></div>
        <div><dt>{{zh?'验证与发现':'Validation'}}</dt><dd>{{item.validation[lang]}}</dd></div>
      </dl>
      <div class="demo-heading">
        <button type="button" @click="focusDemo">{{zh?'体验演示':'Try the demo'}} ↓</button>
        <div class="caption">
          <span>{{zh?'示例数据':'Sample data'}}</span>
          <button class="large" @click="enlarge()">{{zh?'查看原界面':'Original screen'}} ↗</button>
        </div>
      </div>
      <div class="phases" role="group" :aria-label="zh?'演示步骤':'Demo steps'">
        <button v-for="(step,i) in item.steps" :key="i" :aria-pressed="pos===i" @click="changeStep(i)"><i>0{{ i+1 }}</i>{{ step.tab[lang] }}</button>
      </div>
      <section class="exhibit" :key="item.id">
        <div class="product-figure">
          <div class="stage">
            <PhotoDemo v-if="item.id==='onephoto'" :step="pos" @go="changeStep"/>
            <SafeDemo v-else-if="item.id==='manufacturing'" :step="pos" @go="changeStep"/>
            <FraudDemo v-else :step="pos" @go="changeStep"/>
          </div>
          <details v-if="item.id==='onephoto'" class="attribution">
            <summary>{{zh?'照片来源':'Photo credits'}}</summary>
            <p v-if="pos===0">Entrance (6168943847) · kevinmcgill from Den Bosch, Netherlands · <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noopener">CC BY-SA 2.0</a></p>
            <p v-else>20250622 Iron Pagoda Park 01 &amp; 03 · 20250531 Songshan Pagoda Forest 02 · Windmemories · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a></p>
          </details>
        </div>
        <div class="insight">
          <h3>{{ frame.title[lang] }}</h3>
          <p>{{ frame.problem[lang] }}</p>
          <h4>{{ zh?'产品设计':'Design decision' }}</h4>
          <p>{{ frame.decision[lang] }}</p>
          <button class="next" @click="changeStep(pos+1)">{{ pos+1===item.steps.length ? (zh?'回到第一步':'Start over') : item.steps[pos+1]!.tab[lang] }} <span>→</span></button>
        </div>
      </section>
    </div>
    <dialog ref="viewer" :aria-label="frame.title[lang]" @click.self="viewer?.close()" @keydown.stop @keydown.left.prevent="show(pos-1)" @keydown.right.prevent="show(pos+1)">
      <div class="view-tools">
        <button @click="show(pos-1)" :aria-label="zh?'上一步':'Previous'">←</button>
        <span>{{ frame.tab[lang] }}</span>
        <button @click="show(pos+1)" :aria-label="zh?'下一步':'Next'">→</button>
        <button v-if="frame.mobile" @click="mobile=!mobile;full=false">{{ mobile?'Web':zh?'手机':'Phone' }}</button>
        <button @click="full=!full">{{ full?(zh?'适应':'Fit'):(zh?'原图':'Actual size') }}</button>
        <button autofocus @click="viewer?.close()" :aria-label="zh?'关闭图片':'Close image'">×</button>
      </div>
      <div class="source">{{frame.source[lang]}}</div>
      <div class="view-pan" :class="{full}" @click.self="viewer?.close()">
        <img :src="url(shown)" :alt="frame.tab[lang]" @click="full=!full">
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.showcase{container-type:inline-size;--tint:#27725e;--wash:#dcebe0;min-height:100%;background:var(--wp-glass-solid);color:var(--wp-ink)}
.showcase[data-product=manufacturing]{--tint:#2163ae;--wash:#dae8f7}
.showcase[data-product=anti-fraud]{--tint:#205ac2;--wash:#e1ecff}
.is-night .showcase{--tint:#83d7b8;--wash:#244038}
.is-night .showcase[data-product=manufacturing]{--tint:#92c4ff;--wash:#203650}
.is-night .showcase[data-product=anti-fraud]{--tint:#a4c4ff;--wash:#253a62}
.product-nav{display:grid;grid-template-columns:repeat(3,1fr);background:var(--wp-paper-2);border-bottom:1px solid var(--wp-rule)}
.product-nav button{display:flex;gap:14px;align-items:center;justify-content:center;padding:14px 6px;text-align:left;color:var(--wp-ink-2);transition:background .2s}
.product-nav button+button{border-left:1px solid var(--wp-rule)}
.product-nav button:hover{background:var(--wp-paper)}
.product-nav button[aria-pressed=true]{background:var(--wp-glass-solid);color:var(--tint);box-shadow:inset 0 -3px var(--tint)}
.product-nav svg{width:33px;flex-shrink:0}
.product-nav strong,.product-nav small{display:block;line-height:1.45}
.product-nav strong{font-size:16px;letter-spacing:-.015em}
.product-nav small{font-size:12px;margin-top:2px;opacity:.85}
.product-body{max-width:1200px;margin-inline:auto;padding:clamp(16px,3cqw,38px)}
.intro,.caption,.phases,.next,.view-tools,.caption button{display:flex;align-items:center}
.intro{gap:10px 22px;flex-wrap:wrap;justify-content:space-between}
.intro h2,.insight h3{margin:0;color:inherit;line-height:1.32;text-wrap:balance}
.intro h2{font-size:clamp(23px,3cqw,36px);font-weight:760}
.intro span,.caption{font-size:13px;color:var(--wp-ink-2)}
.summary,.insight p{font-size:clamp(14px,1.5cqw,17px);line-height:1.75;color:var(--wp-ink-2);margin:8px 0 0;text-wrap:pretty}
.phases{gap:clamp(16px,3cqw,42px);margin:16px 0 20px;border-bottom:1px solid var(--wp-rule)}
.phases button{padding:9px 0 12px;font-size:14px;color:var(--wp-ink-2);font-weight:550}
.phases i{font:12px 'JetBrains Mono',monospace;margin-right:8px;opacity:.75}
.phases button[aria-pressed=true],.phases button:hover{color:var(--tint);box-shadow:0 2px var(--tint)}
.exhibit{display:grid;grid-template-columns:minmax(0,1.95fr) minmax(255px,1fr);gap:3cqw;align-items:start}
.stage{container-type:inline-size;border:1px solid var(--wp-rule);border-radius:16px;overflow:hidden;box-shadow:0 6px 22px #142f4a0a}
.product-figure{min-width:0}
.stage :deep(.try){display:flex;flex-direction:column;gap:clamp(10px,2.4cqw,18px);justify-content:center;padding:clamp(13px,4cqw,26px);font:500 clamp(13px,2.36cqw,16px)/1.55 Inter,'Noto Sans SC',sans-serif;min-height:clamp(268px,53cqw,390px)}
.stage :deep(.try.split),.stage :deep(.try.login){display:grid}
.stage :deep(.try.login){gap:0;padding:0}
.stage :deep(.try.split){gap:clamp(12px,4cqw,28px)}
.stage :deep(.try p){color:inherit}
.stage :deep(.try button){transition:background .2s,transform .15s;cursor:pointer}
.stage :deep(.try button:active){transform:scale(.975)}
.stage :deep(.try button:disabled){opacity:.5;cursor:default}
.stage :deep(.try button:focus-visible){outline:2px solid var(--action);outline-offset:2px}
.stage :deep(.try header),.stage :deep(.try footer){display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.stage :deep(.try header){border-bottom:1px solid #1536671c;padding-bottom:10px}
.stage :deep(.try .action){padding:9px 15px;background:var(--action);border-radius:8px;color:white;font-weight:600}
.stage :deep(.try .action:hover){filter:brightness(1.1);transform:translateY(-1px)}
.stage :deep(.try small){font-size:clamp(11px,2cqw,13px)}
.source{height:30px;font-size:13px;text-align:center;color:#e7e8e8}
.attribution{font-size:11px;color:var(--wp-dim)}
.attribution summary{cursor:pointer;width:fit-content}
.attribution a{text-decoration:underline}
.caption{justify-content:space-between;gap:6px;padding-top:5px;font-size:12px}
.caption button{flex:none;white-space:nowrap;gap:7px;padding:7px 0;color:var(--tint);font-weight:650}
.insight{padding-top:5px}
.insight h3{font-size:clamp(20px,2.16cqw,27px)}
.insight h4{font-size:13px;letter-spacing:.03em;color:var(--tint);margin:17px 0 0}
.insight p{margin-top:7px;font-size:clamp(14px,1.42cqw,16px)}
.next{margin-top:19px;gap:15px;padding:8px 15px;border-radius:9px;background:var(--wash);color:var(--tint);font-size:14px;font-weight:650}
.next span{font-size:18px}
.next:hover{box-shadow:inset 0 0 0 1px currentColor}
dialog{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;color:white}
dialog::backdrop{background:#0d131aec;backdrop-filter:blur(10px)}
.view-tools{height:62px;justify-content:center;gap:6px;font-size:14px}
.view-tools button{padding:8px 12px;border-radius:8px;background:#ffffff1c;color:white}
.view-tools button:hover{background:#ffffff40}
.view-tools span{margin:0 8px}
.view-pan{display:flex;overflow:auto;height:calc(100dvh - 92px);padding:0 2vw 3vh;overscroll-behavior:contain}
.view-pan img{margin:auto;max-width:100%;max-height:100%;flex:none;cursor:zoom-in;border-radius:5px}
.view-pan.full img{max-width:none;max-height:none;min-width:min(1000px,140vw);cursor:zoom-out}
@container(max-width:940px){
 .product-nav button{gap:6px;padding:13px 3px}
 .product-nav svg{width:24px}
 .product-nav strong{font-size:14px}
 .product-nav small,.phases i{display:none}
 .exhibit{display:flex;flex-direction:column;gap:18px}.product-figure,.insight{width:100%}
 .intro{gap:5px}.intro span{font-size:12px}
 .summary,.insight p{font-size:14px;line-height:1.7}
 .insight{padding-top:10px}.insight h3{font-size:20px}
 .phases{justify-content:space-between;gap:4px;margin:8px 0 14px}
 .phases button{font-size:13px;padding:9px 0}
 .next{margin-top:13px}
}
@container(max-width:500px){
 .product-nav button{flex-direction:column;gap:3px;text-align:center}
 .product-nav strong{font-size:clamp(11px,3.4cqw,14px)}
 .product-nav svg{width:22px}
 .intro{display:block}.intro span{display:block;margin-top:4px}
 .intro h2{font-size:clamp(18px,5.7cqw,22px)}.phases button{font-size:clamp(11px,3.6cqw,14px)}
 .view-tools{font-size:12px;gap:4px}.view-tools button{padding:7px}.view-tools span{margin:0}
}
@container project-window (width > 940px) and (height < 760px) {
 .product-nav button{padding:9px 4px}
 .product-nav svg{width:27px}
 .product-body{padding:clamp(12px,2.7cqh,21px) 3cqw;max-width:1120px}
 .intro h2{font-size:clamp(24px,4.6cqh,32px)}
 .summary{margin-top:4px;font-size:15px;line-height:1.6}
 .phases{margin:6px 0 13px}
 .phases button{padding:8px 0}
 .exhibit{grid-template-columns:minmax(0,min(61%,102cqh)) minmax(260px,1fr)}
 .insight{padding:0}
 .insight h3{font-size:clamp(20px,3.5cqh,24px)}
 .insight p{font-size:15px;line-height:1.65}
 .insight h4,.next{margin-top:12px}
 .stage :deep(.try){min-height:clamp(248px,49cqw,335px)}
}
@container project-window (width > 940px) and (height < 610px) {
 .stage :deep(.try){min-height:255px}
 .caption{padding-top:0}
 .caption button{padding:5px 0}
 .stage :deep(.signin){padding:5% 7%;gap:9px}
}
@container(max-width:350px){
 .caption{font-size:11px;line-height:1.5}
 .caption button{gap:3px}
}

.product-nav button,.product-nav button:hover,.product-nav button[aria-pressed=true]{--base:#223d3d;--light:#ffcc7b;background:var(--base);isolation:isolate;overflow:hidden;position:relative;min-width:0;padding:0 7%;height:clamp(62px,9cqw,94px);justify-content:flex-start;color:white;box-shadow:none}
.product-nav button:nth-child(2){--base:#102b47;--light:#78d8ff}
.product-nav button:nth-child(3){--base:#191d42;--light:#bcb3ff}
.product-nav img{position:absolute;right:0;top:0;width:72%;height:100%;object-fit:cover;z-index:-2;opacity:.56;transition:transform .6s,opacity .3s}
.product-nav button::before,.product-nav button::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,var(--base) 28%,transparent 97%)}
.product-nav button::after{inset:auto 0 0;height:4px;background:var(--light);transform:scaleX(0);transform-origin:left;transition:transform .32s}
.product-nav button[aria-pressed=true]::after{transform:scaleX(1)}
.product-nav button:is(:hover,[aria-pressed=true]) img{opacity:1;transform:scale(1.08)}
.product-nav i{font:600 11px/1.6 monospace;color:var(--light);letter-spacing:.1em}
.product-nav strong{text-shadow:0 1px 6px #080e1a}
@container project-window (width > 940px) and (height < 760px){.product-nav button,.product-nav button:hover,.product-nav button[aria-pressed=true]{height:54px}}
@container(max-width:570px){
.product-nav button,.product-nav button:hover,.product-nav button[aria-pressed=true]{align-items:flex-start;text-align:left;padding:0 7%;justify-content:center}
.product-nav button::before{background:linear-gradient(25deg,var(--base) 8%,#08142ca8 60%,transparent)}
.product-nav strong{font-size:clamp(10px,3.2cqw,14px);line-height:1.22}
.product-nav img{width:100%}}
@media(prefers-reduced-motion:no-preference){.exhibit{animation:lift .34s ease-out}@keyframes lift{from{opacity:.35;transform:translateY(7px)}}}

.intro .role{font-size:15px;line-height:1.6;color:var(--wp-ink-2)}
.role b{font-size:14px;color:var(--tint);margin-right:10px}
.product-body .summary,.insight p{font-size:16px;line-height:1.7}
.overview{display:grid;grid-template-columns:1fr 1fr;gap:3cqw;margin:16px 0 20px;border-block:1px solid var(--wp-rule);padding:16px 0}
.overview dt,.insight h4{font-size:15px;line-height:1.6;color:var(--tint);font-weight:700}
.overview dd{margin:5px 0 0;font-size:16px;line-height:1.65;color:var(--wp-ink-2);text-wrap:pretty}
.demo-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.demo-heading>button,.caption .large{border-radius:10px;padding:10px 15px;min-height:40px;font-weight:650;font-size:15px;cursor:pointer}
.demo-heading>button{color:var(--wp-paper);background:var(--wp-ink)}
.caption{padding:0;gap:12px;font-size:14px;color:var(--wp-ink-2)}
.caption .large{background:var(--wash);color:var(--tint)}
.caption .large:hover,.demo-heading>button:hover{box-shadow:inset 0 0 0 2px currentColor}
.product-body .phases{margin:10px 0 16px;gap:8px;scroll-margin-top:10px}
.product-body .phases button{flex:1;min-height:44px;padding:10px 6px;font-size:16px;line-height:1.4;border-radius:9px 9px 0 0}
.phases button[aria-pressed=true]{background:var(--wash);font-weight:700}
.phases i{font-size:13px;opacity:1}
.product-nav button:focus-visible{outline:3px solid white;outline-offset:-5px}
.attribution summary,.next{font-size:14px;min-height:36px;line-height:1.5;padding-block:8px}
.stage :deep(.try small){font-size:clamp(13px,2.2cqw,15px)}
@container(max-width:940px){
 .intro{display:block}
 .intro .role{display:block;margin-top:6px}
 .product-body{padding:20px 4cqw 35px}
 .product-body .phases i{display:inline}
 .insight{padding:0}
}
@container(max-width:625px){
 .overview{grid-template-columns:1fr;gap:14px;margin:14px 0;padding:12px 0}
 .overview dd,.product-body .summary,.insight p{font-size:15px}
 .product-body .phases i{display:none}
 .product-body .phases button{font-size:14px;padding:9px 2px}
 .product-body .phases{gap:3px}
 .demo-heading>button,.caption .large{font-size:14px;padding:8px 10px}
 .caption{gap:8px;font-size:13px}
}
@container(max-width:390px){
 .demo-heading{align-items:stretch}
 .demo-heading>button{width:100%}
 .demo-heading .caption{width:100%;justify-content:space-between}
 .product-body .phases{display:grid;grid-template-columns:1fr 1fr}
 .product-body .phases button{border-radius:8px}
}
</style>
