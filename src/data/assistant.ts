import { supportedTopic } from './assistant-scope'
import { projects, roles, email, target, school, awards } from './products'
export interface AssistantAction {
  kind:'app'|'project'
  value:string
  label:{'zh-CN':string; en:string}
}
const actions:Record<string,AssistantAction> = {
  contact:{kind:'app',value:'contact',label:{'zh-CN':'找我聊',en:'Contact'}},
  about:{kind:'app',value:'about',label:{'zh-CN':'关于',en:'About'}},
  music:{kind:'app',value:'music',label:{'zh-CN':'打开唱片店',en:'Records'}},
}
const showcase = projects.map((p):AssistantAction=>({kind:'project',value:p.id,label:p.shortTitle}))
export const assistantGreeting = (zh:boolean)=>zh?'想了解哪个产品？也可以问实习经历和求职方向':'Which product interests you? You can also ask about experience or roles.'
export const assistantSuggestions = (zh:boolean)=>zh?['有哪些作品','求职方向','实习经历','联系方式']:['Products','Target roles','Internships','Contact']
// Public facts only. A model may choose a topic, never compose the reply.
export function answerQuestion(query:string, zh:boolean, intent?:string) {
  const lang=zh?'zh-CN':'en'
  const reply=(text:string,links:AssistantAction[]=[],source='')=>({text,actions:links,source})
  const about=[actions.about!]
  const cv=zh?'简历':'Résumé'
  const missing=()=>reply(zh?'简历和公开项目资料里没有这项信息':'The résumé and public project materials do not cover that.',[actions.contact!])
  const local=supportedTopic(query)
  if (!local || intent==='unknown') return missing()
  const detail:Record<string,string>={onephoto:'journal',manufacturing:'review','anti-fraud':'evidence'}
  const topic=intent && detail[local]===intent ? intent : local
  switch(topic) {
    case 'about':return reply((zh?'裴家祥':'Jiaxiang Pei')+'\n'+school[lang]+'\n'+target[lang],about,cv)
    case 'jobs':return reply(target[lang],[actions.contact!],zh?'求职方向':'Target roles')
    case 'availability':return reply(zh?'简历注明 2027 年 1 月中旬可到岗，每周全勤，可连续实习 6 个月以上。当前安排请通过邮箱确认':'The résumé lists full-time availability from mid-January 2027 for at least six months. Confirm current availability by email.',[actions.contact!],cv)
    case 'skills':return reply(zh?'产品设计　需求分级、竞品分析、PRD 与交互原型\n开发与评测　Vue 页面开发与接口联调，Python 模型效果和服务性能评估':'Product design · Prioritisation, competitive analysis, PRDs and prototypes\nDevelopment and evaluation · Vue, API integration and Python model evaluation',about,cv)
    case 'contact':return reply(email,[actions.contact!],cv)
    case 'roles':{
      const list=roles.filter(r=>/百融|bairong/i.test(query)?r===roles[0]:/聆智|lingzhi/i.test(query)?r===roles[2]:/科大讯飞|iflytek/i.test(query)?r===roles[1]:true)
      return reply(list.map(r=>r.company[lang]+'　'+r.title[lang]+'\n'+r.time+'\n'+r.work[lang]).join('\n\n'),about,cv)
    }
    case 'awards':return reply(awards.map(a=>a[lang]).join('\n'),about,cv)
    case 'music':return reply(zh?'选一首歌开始播放，关闭唱片店后可以继续听':'Select a song. Music continues after you close the shop.',[actions.music!])
    case 'help':return reply(zh?'点击地标或底部图标打开应用。也可以用方向键开车，靠近地标后按 E':'Select a landmark or app icon. Drive with arrow keys and press E near a landmark.',showcase)
    case 'projects':return reply(projects.map(p=>p.shortTitle[lang]+'　'+p.category[lang]).join('\n'),showcase,cv)
  }
  const projectId=topic==='journal'?'onephoto':topic==='review'?'manufacturing':topic==='evidence'?'anti-fraud':topic
  const idx=projects.findIndex(p=>p.id===projectId)
  const p=projects[idx]
  if(!p) return missing()
  const title=p.shortTitle[lang]
  const source=cv+' · '+title
  const link=[showcase[idx]!]
  const line=(n:number)=>p.steps[n]!.decision[lang]
  if(/负责|分工|角色|职责|贡献|做了什么|role|responsib|contribut/i.test(query)){
    const work=idx===0?(zh?'独立开发 Web 端和微信小程序，串联拍照识别、现场讲解与游后创作':'Designed and developed the web and mini app experiences from photo recognition through travel storytelling.'):idx===1?line(0)+'\n'+line(2):line(1)+'\n'+line(3)
    return reply(p.role[lang]+'\n'+work,link,source)
  }
  if(idx===0){
    if(/史实|画风|冲突|historical/i.test(query))return reply(zh?'讲解区分史实、地方记载和传说。画风可能改变建筑形制时，游客可以选择保留画风或优先还原建筑':'The guide distinguishes history, local records and legends. Visitors can prioritise a visual style or architectural fidelity.',link,source)
    if(topic==='journal'||/手账|漫画|单格|重画|comic|journal/i.test(query)) return reply(line(2)+'\n'+line(3),link,source)
    return reply(p.steps[0]!.problem[lang]+'\n'+line(0),link,source)
  }
  if(idx===1){
    if(topic==='review'||/覆盖|评测|材料|审核人|复核|rag|评估|review|evaluat/i.test(query))return reply(p.steps[2]!.problem[lang]+'\n'+line(2),link,source)
    return reply(p.steps[1]!.problem[lang]+'\n'+line(0),link,source)
  }
  if(/登录|密码|眼睛|保镖|login|sign.in/i.test(query))return reply(line(0),link,zh?'反诈助手登录页源码':'FraudGuard login source')
  if(topic==='evidence'||/时间轴|证据|审核|evidence|timeline/i.test(query))return reply(line(3),link,source)
  return reply(line(1)+'\n'+line(2),link,source)
}
