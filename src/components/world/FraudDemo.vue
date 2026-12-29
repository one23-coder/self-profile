<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import Guards from './Guards.vue'
import { fraudEvidence } from '@/data/fraud-case'
import { useLocale } from '@/app/locale'
const {isZh:zh,locale:lang}=useLocale()
const props=defineProps<{step:number}>()
const emit=defineEmits<{go:[n:number]}>()
const focused=ref(false),visible=ref(false),senior=ref(false)
const round=ref(0),active=ref(2)
watch(()=>props.step,(step)=>{
  if(step!==0){focused.value=false;visible.value=false}
  if(step>1)round.value=2
})
const evidence=fraudEvidence.slice(0,3)
const current=computed(()=>evidence[active.value]!)
const status=computed(()=>evidence[round.value]!)
const reasons=computed(()=>zh.value
 ? ['来电人自称平台客服，身份尚未核实','短信要求通过短链接验证资金','对方要求先转账再退款']
 : ['The caller’s identity is unverified','A short link asks for financial verification','The caller demands a transfer before a refund'])
</script>
<template>
  <div class="fraud try" :class="{login:step===0}">
    <template v-if="step===0">
      <section class="blue">
        <Guards :closed="visible||focused"/>
        <strong><img src="@/assets/interaction/logo.png" alt="">{{zh?'打造安全智能的反诈生态':'FraudGuard'}}</strong>
        <div class="features">
          <span v-for="(f,i) in zh?['智能风险预警','数据可视化分析','防骗知识普及']:['Risk alerts','Visual analysis','Fraud education']" :key="f">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
              <path :d="['M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z','M5 20v-7m7 7V3m7 17V8','M3 20V4h18v16h-7l-2 2-2-2ZM8 9h8m-8 5h6'][i]"/>
            </svg>{{f}}
          </span>
        </div>
      </section>
      <section class="signin">
        <strong>{{zh?'登录':'Sign in'}}</strong>
        <div>{{zh?'用户名':'Username'}}<div class="field">{{zh?'体验账号':'Demo account'}}</div></div>
        <div>{{zh?'密码':'Password'}}
          <div class="field">
            <button class="mask" :aria-label="zh?'体验密码框':'Focus sample password'" @focus="focused=true" @click="focused=true" @blur="focused=false">{{ visible?'DEMO2026':'••••••••' }}</button>
            <button class="reveal" :aria-label="zh?'显示示例密码':'Show sample password'" :aria-pressed="visible" @click="focused=false;visible=!visible">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 12Q12-3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/><path v-if="!visible" d="M3 3l18 18"/></svg>
            </button>
          </div>
        </div>
        <button class="action" @click="visible=false;focused=false;emit('go',1)">{{zh?'体验登录':'Try sign-in'}}　→</button>
        <small>{{zh?'使用示例账号，无需填写个人信息':'Sample details only'}}</small>
      </section>
    </template>
    <template v-else-if="step===1">
      <header><strong>{{ zh?'反诈连续对话识别':'FraudGuard' }}</strong><button @click="round=0">{{zh?'新对话':'Start over'}} ↻</button></header>
      <div class="chat">
        <p v-for="e in evidence.slice(0,round+1)" :key="e.id">{{e.quote[lang]}}</p>
        <div class="assessment" :key="round" :class="'risk'+round" aria-live="polite"><b>{{status.level[lang]}}</b>　{{reasons[round]}}</div>
      </div>
      <footer><span>{{round+1}} / 3</span>
        <button v-if="round<2" class="action" @click="round++">{{round===0?(zh?'补充短信截图':'Add text message'):(zh?'补充通话录音':'Add call audio')}}　＋</button>
        <button v-else class="action" @click="emit('go',2)">{{zh?'查看提醒':'View alert'}}　→</button>
      </footer>
    </template>
    <template v-else-if="step===2">
      <header><strong>FraudGuard</strong><button class="switch" :aria-pressed="senior" @click="senior=!senior">{{zh?'长辈版':'Simple view'}}<i/></button></header>
      <div class="warn" :class="{senior}">
        <small>{{zh?'高危　冒充客服':'High risk · Impersonation'}}</small>
        <strong>{{zh?'暂停转账':'Pause the transfer'}}</strong>
        <p v-if="senior">{{zh?'先挂断电话，联系家人':'Hang up and call family'}}</p>
        <p v-else>{{zh?'对方通过短信短链接要求验证资金，又承诺转账后退款。请通过平台官方渠道核实':'A short link and a demand for payment precede a promised refund. Verify through the official platform.'}}</p>
      </div>
      <footer><button @click="emit('go',1)">← {{zh?'回看对话':'View chat'}}</button><button class="action" @click="active=2;emit('go',3)">{{zh?'核对证据':'Evidence'}}　→</button></footer>
    </template>
    <template v-else>
      <header><strong>{{zh?'证据时间轴':'Evidence timeline'}}</strong><span>{{zh?'模拟案例':'Sample case'}}</span></header>
      <div class="timeline">
        <button v-for="(e,i) in evidence" :key="e.id" :aria-pressed="active===i" @click="active=i">
          <time>{{e.time}}</time><i/>{{e.title[lang]}}
        </button>
      </div>
      <div class="quote" :key="current.id" aria-live="polite">
        <b :class="'risk'+active">{{current.level[lang]}}</b>　{{reasons[active]}}
        <p>{{current.quote[lang]}}</p>
        <div class="bars" v-if="current.bars"><i v-for="(v,i) in current.bars" :key="i" :style="{height:v+'px'}"/></div>
      </div>
    </template>
  </div>
</template>
<style scoped>
.fraud p{margin:0}
@media(prefers-reduced-motion:no-preference){
 .assessment,.chat p,.quote,.warn{animation:appear .24s ease-out}
 @keyframes appear{from{opacity:.1;translate:0 5px}}
}
.fraud{--action:#2563eb;background:linear-gradient(120deg,#eef5ff,#f8fbff);color:#122d58}
.login{display:grid;grid-template-columns:45fr 55fr;padding:0;gap:0;background:#f3f4f6;color:#0f172a}
.blue,.signin{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;padding:7%;gap:clamp(9px,2.2cqw,19px)}
.blue{background:linear-gradient(135deg,#2563eb,#60a5fa);color:white;align-items:center;--pair-size:min(27cqw,172px)}
.blue strong,.features span{display:flex;align-items:center;gap:7px}
.blue strong{font-size:clamp(13px,2.55cqw,18px)}
.blue img{width:1.4em}
.features{width:90%;line-height:2.2;opacity:.97}
.features svg{width:1.23em}
.signin>strong{border-bottom:2px solid #2563eb;padding:0 .65em .36em;font-size:1.12em}
.signin>div{width:100%;font-weight:600}
.field{border:1px solid #d5ddea;padding:0 10px;height:clamp(36px,6cqw,44px);margin-top:4px;border-radius:6px;display:flex;align-items:center;justify-content:space-between;font-weight:450}
.field:focus-within{border-color:#2563eb;box-shadow:0 0 0 3px #2563eb16}
.mask{flex:1;text-align:left;height:100%;letter-spacing:.1em}
.reveal{width:32px;display:grid;place-items:center;height:100%;color:#52647c}
.reveal svg{width:19px}
.signin small{color:#5c687c}
.chat{display:grid;gap:7px;border:1.5px solid #73a0fb;border-radius:12px;padding:2.6%;background:#ffffff8a}
.chat p,.assessment{padding:7px 12px;border-radius:11px;background:#e1ecff;justify-self:end;max-width:93%;margin:0}
.assessment{background:white;box-shadow:0 3px 10px #12234512;justify-self:start}
.risk0{color:#21599e}.risk1{color:#865212}.risk2{color:#aa292b}
.switch{display:flex;align-items:center;gap:9px}
.switch i{background:#acb8cb;width:34px;height:20px;border-radius:12px;padding:3px}
.switch i:after{content:'';display:block;background:white;width:14px;height:14px;border-radius:50%;transition:translate .18s}
.switch[aria-pressed=true] i{background:#2563eb}.switch[aria-pressed=true] i:after{translate:14px}
.warn{padding:5%;color:white;border-radius:14px;background:linear-gradient(121deg,#801b16,#bf3034)}
.warn strong{display:block;font-size:2em;margin:.2em 0}
.warn.senior{font-size:1.26em}
.timeline{display:grid;grid-template-columns:repeat(3,1fr);position:relative}
.timeline:before{content:'';position:absolute;top:50%;width:66.66%;left:16.66%;height:2px;background:#b2c8ef}
.timeline button{display:grid;gap:9px;justify-items:center;position:relative;line-height:1.5;grid-template-rows:1.5em 12px auto}
.timeline button[aria-pressed=true]{color:#1e5cd3;font-weight:700}
.timeline i{background:#acc4ed;width:12px;height:12px;border-radius:50%}
.timeline button[aria-pressed=true] i{background:#2563eb;box-shadow:0 0 0 5px #2563eb26}
.quote{padding:4%;background:white;border-radius:12px}
.quote p{font-size:1.14em;margin-top:10px}
.bars{display:flex;align-items:center;gap:3px;height:18px;margin-top:10px}
.bars i{width:3px;background:#4682d4;border-radius:4px}
@container(max-width:460px){
 .login{grid-template-columns:1fr}
 .blue{padding:15px;--pair-size:112px}.features{display:none}
 .signin{padding:14px 18px;gap:8px}
 .signin>strong{display:none}
 .signin .action{width:100%}
 .timeline{font-size:12px}
}
</style>
