<script setup lang="ts">
import {computed,ref} from 'vue'
import {useLocale} from '@/app/locale'
import gate from '@/assets/interaction/gate.jpg'
import iron from '@/assets/interaction/iron.jpg'
import park from '@/assets/interaction/park.jpg'
import forest from '@/assets/interaction/forest.jpg'
import p1 from '@/assets/interaction/panel-1.svg'
import p2 from '@/assets/interaction/panel-2.svg'
import p3 from '@/assets/interaction/panel-3.svg'
import p4 from '@/assets/interaction/panel-4.svg'
defineProps<{step:number}>()
const emit=defineEmits<{go:[n:number]}>()
const {isZh:zh}=useLocale()
const target=ref(0), station=ref(1), panel=ref(0)
const pictures=[park,iron,forest]
const frames=[p1,p2,p3,p4]
const variants=ref<Record<number,number>>({})
function choosePicture(i:number) {
  if(variants.value[panel.value]===i) delete variants.value[panel.value]
  else variants.value[panel.value]=i
}
function imageAt(i:number) {
  const source=variants.value[i]
  return source===undefined ? frames[i] : pictures[source]
}
const places=computed(()=>zh.value?['湖畔步道','开封铁塔','林间小径']:['Lakeside','Iron Pagoda','Woodland path'])
const notes=computed(()=>zh.value?['沿湖观景，步道平缓','留出拍照时间','回程前林下休息']:['Walk by the lake','Allow time for photos','Rest in the shade'])
const times=['09:00','09:30','10:15']
const selected=ref([0,1])
const lines=computed(()=>zh.value?['沿着湖岸散步，树梢间露出一座塔。','我沿着小路走近，塔檐一层层展开。','阳光落在砖上，亮起一点温柔的褐色。','回到水边，整座塔又落进了湖里。']:['A tower appears through the trees.','I walk closer and the eaves unfold.','Sunlight catches the brown bricks.','Back by the water, the whole tower is reflected in the lake.'])
const captions=ref<Record<string,string>>({})
const key=computed(()=>String(zh.value)+panel.value)
const caption=computed({get:()=>captions.value[key.value]??lines.value[panel.value]!,set:(s:string)=>{captions.value[key.value]=s}})
function toggle(i:number){
  if(selected.value.includes(i)) {
    for(const n of [0,1,2,3]) if(variants.value[n]===i) delete variants.value[n]
  }
  selected.value=selected.value.includes(i)?selected.value.filter(n=>n!==i):[...selected.value,i]
}
</script>
<template>
  <div class="photo try" :class="{split:step!==2}">
    <template v-if="step===0">
      <div class="pick">
        <img :src="gate" :alt="zh?'少林寺山门与石狮':'Temple gate and lion'">
        <button v-for="(name,i) in (zh?['石狮','山门']:['Lion','Gate'])" :key="name" :aria-label="name" :aria-pressed="target===i" @click="target=i"><span>{{name}}</span></button>
      </div>
      <section>
        <small>OnePhoto　/　{{zh?'识别纠错':'Correct selection'}}</small>
        <strong aria-live="polite">{{target?(zh?'少林寺山门':'Shaolin Temple gate'):(zh?'前景石狮':'Stone lion')}}</strong>
        <p>{{target?(zh?'选区已移到山门，原图保留':'The gate is selected and the original photo is kept.'):(zh?'想看后面的建筑？点击照片里的山门切换选区':'Select the building behind the lion in the photo.')}}</p>
        <button v-if="!target" class="action" @click="target=1">{{zh?'改选山门':'Select gate'}}　↗</button>
        <button v-else class="action" @click="target=0">{{zh?'重试纠错':'Try again'}}　↻</button>
      </section>
    </template>
    <template v-else-if="step===1">
      <div class="station">
        <img :key="station" :src="pictures[station]" alt="">
        <div><b>{{places[station]}}</b><span>{{notes[station]}}</span></div>
      </div>
      <section>
        <strong>{{zh?'铁塔公园':'Iron Pagoda Park'}}</strong>
        <small>{{zh?'开封　手动选站':'Kaifeng · Select a stop'}}</small>
        <button class="stop" v-for="(place,i) in places" :key="place" :aria-pressed="station===i" @click="station=i"><time>{{times[i]}}</time>{{place}}</button>
      </section>
    </template>
    <template v-else-if="step===2">
      <header><strong><img src="@/assets/interaction/mark.svg" alt="" width="21" style="vertical-align:middle;margin-right:6px">{{zh?'旅行手账':'Journal'}}</strong><span>{{zh?'已选':'Selected'}} {{selected.length}} / 3</span></header>
      <div class="photos">
        <button v-for="(src,i) in pictures" :key="src" :aria-pressed="selected.includes(i)" @click="toggle(i)">
          <img :src="src" alt=""><i>{{selected.includes(i)?selected.indexOf(i)+1:'＋'}}</i>{{places[i]}}
        </button>
      </div>
      <footer><span>{{zh?'点击照片选择片段':'Choose moments'}}</span><button class="action" :disabled="!selected.length" @click="panel=0;emit('go',3)">{{zh?'预览示例剧本':'Sample script'}} →</button></footer>
    </template>
    <template v-else>
      <div class="panels">
        <button v-for="(pic,i) in frames" :key="pic" :aria-pressed="panel===i" :aria-label="(zh?'分镜 ':'Panel ')+(i+1)" @click="panel=i"><img :key="imageAt(i)" :src="imageAt(i)" alt=""><b>0{{i+1}}</b></button>
      </div>
      <section>
        <small>{{zh?'湖畔遇塔　示例剧本':'Sample script'}}</small>
        <strong>{{zh?'第 '+(panel+1)+' 格':'Panel '+(panel+1)}}</strong>
        <div v-if="selected.length" class="sources">
          <button v-for="i in selected" :key="i" :aria-label="places[i]" :aria-pressed="variants[panel]===i" @click="choosePicture(i)"><img :src="pictures[i]" alt=""></button>
          <small>{{zh?'替换为原片':'Use photo'}}</small>
        </div>
        <button v-else class="undo" @click="emit('go',2)">← {{zh?'选择照片':'Pick photos'}}</button>
        <textarea v-model="caption" :aria-label="zh?'编辑旁白':'Edit caption'" maxlength="110" rows="3" @keydown.stop/>
        <button class="undo" :disabled="caption===lines[panel] && variants[panel]===undefined" @click="delete captions[key];delete variants[panel]">↻ {{zh?'还原本格':'Reset caption'}}</button>
      </section>
    </template>
  </div>
</template>
<style scoped>
.photo p{margin:0}
.photo{--action:#38645e;background:#f9faf8;color:#203835}
.split{display:grid;grid-template-columns:1.08fr 1fr;gap:5%;align-items:center}
section{display:grid;gap:clamp(7px,1.9cqw,16px);justify-items:start;min-width:0}
section strong{font-size:clamp(18px,3.6cqw,25px);line-height:1.3}
small{color:#44645e;font-weight:600}
.pick,.station{position:relative;width:100%;height:100%;min-height:220px;isolation:isolate;border-radius:12px;overflow:hidden}
.pick{aspect-ratio: .694;min-height:0;justify-self:center;width:auto;max-width:100%;height:clamp(225px,49cqw,344px)}
.pick img,.station img{position:absolute;inset:0;height:100%;width:100%;object-fit:cover;z-index:-1}
.pick button{position:absolute;left:4%;top:52%;width:42%;height:44%;border:1px dashed #fff9;border-radius:8px;color:white}
.pick button+button{top:19%;left:24%;width:62%;height:31%}
.pick button[aria-pressed=true]{border:2px solid #fff;box-shadow:0 0 0 100vmax #102e2f49}
.pick span{position:absolute;left:1px;bottom:1px;background:#183132d9;padding:1px 6px;font-size:12px;border-radius:5px}
.pick button[aria-pressed=true] span{color:#182c29;background:#fff}
.pick button:hover{background:#ffffff22}
.station>div{display:grid;position:absolute;bottom:0;width:100%;color:white;padding:20% 6% 6%;background:linear-gradient(transparent,#05211cd9)}
.station b{font-size:1.3em}
.stop{padding:9px 8px;border-radius:8px;width:100%;display:flex;align-items:center;gap:10px;text-align:left}
.stop time{font-size:12px;color:#56756f;font-variant-numeric:tabular-nums}
.stop[aria-pressed=true],.stop:hover{background:#e0eee9;color:#224f45;font-weight:650}
.photos{display:grid;grid-template-columns:repeat(3,1fr);gap:3%}
.photos button,.panels button{position:relative}
.photos img{width:100%;height:clamp(95px,25cqw,170px);object-fit:cover;display:block;border-radius:9px;margin-bottom:6px}
.photos i,.panels b{position:absolute;right:6px;top:6px;background:#ffffffec;border-radius:20px;width:24px;line-height:24px;font-style:normal;font-size:12px}
.photos button[aria-pressed=true] i,.panels button[aria-pressed=true] b{background:var(--action);color:white}
.photos button[aria-pressed=true] img,.panels button[aria-pressed=true] img{outline:2px solid var(--action);outline-offset:2px}
.panels{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.panels img{width:100%;display:block;object-fit:cover;aspect-ratio:1.1;border-radius:8px}
textarea{resize:vertical;width:100%;padding:9px;border-radius:8px;border:1px solid #bccfc8;line-height:1.55;color:#203835;background:white;font:inherit;min-height:4em}
.sources{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
.sources img{display:block;width:39px;height:36px;border-radius:6px;object-fit:cover}
.sources button[aria-pressed=true]{outline:2px solid var(--action);outline-offset:2px;border-radius:6px}
@media(prefers-reduced-motion:no-preference){
 .panels img,.station img{animation:reveal .28s ease-out}
 .photos button[aria-pressed=true] i{animation:reveal .18s ease-out}
 @keyframes reveal{from{opacity:.4;transform:scale(.94)}}
}
.undo{color:var(--action);font-weight:600}
@container(max-width:460px){
 .split{grid-template-columns:1fr;gap:14px}
 .pick{height:238px}
 .station{min-height:140px}
 section{gap:8px}.stop{padding:7px}
 .panels img{aspect-ratio:1.65}
 .photos{font-size:12px}
}
</style>
