<script setup lang="ts">
import { computed, ref } from 'vue'
import {useLocale} from '@/app/locale'
const {isZh:zh}=useLocale()
const props=defineProps<{step:number}>()
const emit=defineEmits<{go:[n:number]}>()
// SafeOnboard evaluation/expert_gold_set.jsonl. These are evaluation inputs, never actual workers.
const profiles=[
 {id:'EXP-016',cert:false,skills:['作业前检查','个人防护'],en:['Pre-work checks','Personal protection'],score:44},
 {id:'EXP-018',cert:true,skills:['作业后复核','个人防护'],en:['Post-work review','Personal protection'],score:58},
]
const index=ref(0)
const sample=computed(()=>profiles[index.value]!)
const skills=computed(()=>zh.value?sample.value.skills:sample.value.en)
const row=ref(0), decision=ref(''),topic=ref(0)
const items=computed(()=>zh.value?['焊接操作证','焊接安全操作规程','动火作业审批']:['Welding certificate','Welding procedure','Hot work approval'])
const explanation=computed(()=>[
  sample.value.cert?(zh.value?'档案有焊接操作证，需单独核对培训记录':'Certificate on file. Training records are checked separately.'):(zh.value?'样例档案中没有证书记录，需要补交凭证':'The sample profile has no certificate on file.'),
  (zh.value?'对照规程复核薄弱项　':'Topics to review · ')+skills.value.join(zh.value?'、':' / '),
  zh.value?'目标岗位要求核对动火作业审批，证书与审批分别查验':'The target job requires hot work approval, separate from the certificate.'
][row.value])
const title=computed(()=> (zh.value?['装配工转焊接工','岗位准入核验','补训材料复核','补训清单']:['Assembly to welding','Job requirements','Material review','Training topics'])[props.step])
</script>
<template>
  <div class="safe try">
    <header><span class="brand"><img src="@/assets/interaction/favicon-192.png" alt="" width="21" style="vertical-align:middle;margin-right:6px">SafeOnboard AI</span><span>{{zh?'评测样例':'Sample'}}　{{sample.id}}</span></header>
    <strong class="title">{{title}}</strong>
    <template v-if="step===0">
      <div class="profiles">
        <button v-for="(p,i) in profiles" :key="p.id" :aria-pressed="index===i" @click="index=i;decision='';row=0;topic=0">
          <b>{{p.id}} <i>{{index===i?'✓':''}}</i></b>
          <strong>{{p.cert?(zh?'有焊接操作证':'Certificate on file'):(zh?'无证书记录':'No certificate')}}</strong>
          <span>{{zh?p.skills[0]:p.en[0]}}　{{p.score}}{{zh?' 分':''}}</span>
        </button>
      </div>
      <footer><span>{{zh?'选择一份档案':'Pick a profile'}}</span><button class="action" @click="emit('go',1)">{{zh?'开始核验':'Check records'}}　→</button></footer>
    </template>
    <template v-else-if="step===1">
      <div class="records">
        <button v-for="(item,i) in items" :key="item" :aria-pressed="row===i" @click="row=i">
          <span>{{item}}</span>
          <b>{{i?(zh?'查看要求':'Review'):(sample.cert?(zh?'已记录':'On file'):(zh?'待补证':'Missing'))}}　›</b>
        </button>
      </div>
      <p class="explain" aria-live="polite">{{explanation}}</p>
    </template>
    <template v-else-if="step===2">
      <div class="check">
        <b>{{zh?'知识点已覆盖，材料与焊接岗不匹配':'Topics covered, but the content does not fit welding'}}</b>
        <p>{{zh?'作为审核人，你会怎么处理这份补训材料？':'As reviewer, what would you do with the material?'}}</p>
      </div>
      <div class="choices">
        <button :aria-pressed="decision==='pass'" @click="decision='pass'">{{zh?'直接发布':'Publish'}}</button>
        <button :aria-pressed="decision==='review'" @click="decision='review'">{{zh?'退回复核':'Return for review'}}</button>
      </div>
      <p class="explain" aria-live="polite">{{decision==='pass'?(zh?'只看覆盖率会漏掉岗位错配，请重新核对适用岗位':'Coverage alone misses role mismatch. Check the target role again.'):decision==='review'?(zh?'已标记岗位错配，可按制度条款回查材料':'Job mismatch flagged for review against the relevant rules.'):(zh?'模拟审核，不会发布材料':'Practice review only')}}</p>
    </template>
    <template v-else>
      <div class="choices"><button v-for="(s,i) in skills" :key="s" :aria-pressed="topic===i" @click="topic=i">{{s}}</button></div>
      <div class="check">
        <b>{{skills[topic]}}</b>
        <p>{{topic===0?(zh?'样例测评分数　':'Sample score · ')+sample.score:(zh?'档案列为薄弱项，未提供单项分数':'Identified as a weak area. No separate score recorded.')}}</p>
        <p>{{zh?'关联规程　焊接安全操作规程':'Reference · Welding procedure'}}</p>
      </div>
      <footer><button @click="emit('go',0)">← {{zh?'切换档案':'Change profile'}}</button><span>{{sample.id}}</span></footer>
    </template>
  </div>
</template>
<style scoped>
.safe p{margin:0}
.safe{--action:#075fba;color:#112d48;background:linear-gradient(118deg,#eef4ff,#ddf5f6)}
.brand{font-weight:750;letter-spacing:-.025em;color:#075a98}
.brand:before{content:'';display:inline-block;border-radius:50%;background:#0bb399;width:8px;height:8px;margin-right:7px}
.title{font-size:clamp(19px,3.6cqw,26px);letter-spacing:-.02em}
.profiles,.choices{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.profiles button,.choices button,.check,.records{background:#ffffffde;border-radius:12px;border:1px solid #b8d8ea}
.profiles button,.check{padding:clamp(11px,2.7cqw,22px);display:grid;gap:10px;text-align:left}
.profiles b{display:flex;justify-content:space-between;color:#116096;font-size:.9em;font-variant-numeric:tabular-nums}
.profiles i{font-style:normal}
.profiles strong,.check b{font-size:1.14em}
.profiles span,.safe header span:last-child,.safe footer span,.explain{color:#3e596e}
.profiles button[aria-pressed=true],.choices button[aria-pressed=true]{background:#fafdff;border-color:#0878cb;box-shadow:0 0 0 1px #0878cb}
.choices button{padding:10px 4px;color:var(--action);font-weight:650}
.records{overflow:hidden}
.records button{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;width:100%;text-align:left}
.records button+button{border-top:1px solid #ddecf4}
.records button[aria-pressed=true]{background:#e1efff;box-shadow:inset 3px 0 var(--action)}
.records b{color:#0c6199;font-size:.93em}
.explain{min-height:3em}
@container(max-width:400px){.profiles{grid-template-columns:1fr}.profiles button{gap:3px}.records button{padding:10px 8px}}
</style>
