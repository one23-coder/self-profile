import { preview } from 'vite'
import assert from 'node:assert/strict'
import { mkdirSync,readFileSync,readdirSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
const server=await preview({preview:{host:'127.0.0.1',port:0}})
const url=server.resolvedUrls.local[0]+'#/'
const dir='.qa/products'
mkdirSync(dir,{recursive:true})
const errors=[]
const browser=await puppeteer.launch({headless:true,pipe:true,executablePath:process.env.CHROME_PATH||process.env.LOCALAPPDATA+'/Google/Chrome/Application/chrome.exe',args:['--mute-audio','--enable-unsafe-swiftshader']})
let total=0
function check(label,result){assert.ok(result,label);total++;console.log('PASS',label)}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const banned=/After Class|AI 语音产品|重播语音|语音导览|海外评测|锦鸳记|锦苑记|页面版|请求超时|数字人导游|sonocore|github\.com|speechSynthesis/i
try{
  for(const f of readdirSync('dist/assets').filter(n=>n.endsWith('.js')&&!n.startsWith('three.')&&!n.includes('Loader')&&!n.includes('decoder'))){
    check('clean public bundle '+f,!banned.test(readFileSync('dist/assets/'+f,'utf8').replace(/Voice guide (on|off)|语音导览已[开关]|重播语音介绍/g,'')))
  }
  const p=await browser.newPage()
  p.setDefaultTimeout(8500)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await p.evaluateOnNewDocument(()=>{
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:get.call(this,type,...args)}
    localStorage.setItem('pei:voice','on')
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(){window.record=this;return play.call(this)}
  })
  const click=async s=>{await p.waitForSelector(s,{visible:true});await p.click(s)}
  const visible=async s=>{await p.waitForSelector(s,{visible:true})}
  const gone=async s=>{await p.waitForSelector(s,{hidden:true})}
  const app=id=>'.win[data-app="'+id+'"]'
  const dock=id=>'.dock-item[data-app="'+id+'"]'
  const text=()=>p.evaluate(()=>document.body.innerText)
  const snap=async name=>{await wait(300);await p.screenshot({path:dir+'/'+name+'.jpg',quality:88})}
  const work=app('work')
  const control=(id,type)=>app(id)+' .win-dot--'+type
  const thumb=async s=>{await p.waitForFunction(s=>Array.from(document.querySelectorAll(s+' img')).every(i=>i.complete&&i.naturalWidth),{},s)}
  const frame=async()=>{
    await p.waitForFunction(()=>{const node=document.querySelector('.win[data-app=work]');return node?.offsetWidth&&!node.getAnimations().length})
    return p.$eval(work,w=>{const b=w.getBoundingClientRect();return [b.x,b.y,b.width,b.height]})
  }
  await p.setViewport({width:1440,height:900})
  await p.goto(url+'classic')
  await visible('.boot__work')
  check('classic redirected and no WebGL fallback retained',p.url().endsWith('#/home')&&!!await p.$('.static-island'))
  check('clean opening',!banned.test(await text()) && (await text()).includes('AI 产品经理'))
  await click('.boot__work')
  await visible(work)
  check('only 3 products',(await p.$$('.product-nav button')).length===3)
  const initial=await frame()
  for(const id of ['onephoto','manufacturing','anti-fraud']){
    await click('[data-project="'+id+'"]')
    await visible('[data-product="'+id+'"]')
    const n=(await p.$$('.phases button')).length
    check('substantial '+id,n===4)
    for(let i=1;i<=n;i++){
      await click('.phases button:nth-child('+i+')')
      await thumb('.stage')
      await visible('.stage .try')
      check(id+' step '+i,!banned.test(await text()))
      await click('.caption .large')
      await visible('dialog[open]')
      await p.keyboard.press('Escape')
      await gone('dialog[open]')
      check('viewer closes independently',!!await p.$(work))
    }
    check('share link '+id,p.url().endsWith('project='+id))
  }
  await click(control('work','max'))
  await wait(315)
  check('max width',(await frame())[2]===1416)
  await click(control('work','max'))
  await wait(325)
  check('restore bounds',String(await frame())===String(initial))
  for(let i=0;i<4;i++){
    await p.$eval(control('work','min'),n=>n.click())
    await wait(60)
    await p.$eval(dock('work'),n=>n.click())
    await wait(350)
    check('reverse minimize '+i,!!await p.$('.win:not([inert]) [data-product="anti-fraud"]')&&String(await frame())===String(initial))
  }
  await click(control('work','min'))
  await gone(work)
  await click(dock('work'))
  await wait(350)
  check('minimize keeps current step',await p.$eval('.phases button:last-child',b=>b.ariaPressed==='true'))
  await click(dock('about'))
  await wait(340)
  const resumeText=await text()
  check('about résumé',!banned.test(await text()) && ['百融智能','科大讯飞','讯飞聆智','语音产品实习生'].every(s=>resumeText.includes(s)))
  await click(control('about','close'))
  await gone(app('about'))
  check('switching parks work in the dock',!!await p.$(dock('work')+'.is-min') && !await p.$('.win:not([inert])'))
  await click(dock('contact'))
  await wait(340)
  check('email only',await p.$$eval('.write-me a',a=>a.length===1&&a[0].href.startsWith('mailto:')))
  await click('.write-me button')
  await wait(150)
  check('email copy fallback',!/复制邮箱/.test(await p.$eval('.write-me button',b=>b.innerText)))
  await click(dock('assistant'))
  await wait(350)
  await click('.assistant-chip')
  check('assistant 3 products',(await p.$$('.assistant-action')).length===3)
  await click('.assistant-action:nth-child(2)')
  await visible('[data-product="manufacturing"]')
  check('assistant opens product',p.url().includes('project=manufacturing'))
  await click('.os-brand')
  await gone('.win')
  await p.keyboard.press('v')
  await click('.os-chip--help')
  await visible('.shortcuts')
  check('no voice toggle or stale links',!banned.test(await text())&&!await p.$('a[href*="classic"]'))
  await p.keyboard.press('Escape')
  await gone('.shortcuts')
  await click('.os-chip--search')
  await visible('.spot')
  check('search clean',!banned.test(await text()))
  await p.keyboard.press('Escape')
  await gone('.spot')
  await click(dock('music'))
  await wait(400)
  check('six records', (await p.$$('.music-item')).length===6)
  {
    await click('.music-play')
    await p.waitForFunction(()=>window.record?.currentTime>.3)
    await click(control('music','close'))
    await gone(app('music'))
    await click(dock('work'))
    await p.waitForFunction(()=>window.record?.currentTime>1)
    check('music continuity',await p.evaluate(()=>!record.paused))
    await p.evaluate(()=>{record.currentTime=record.duration-.4})
    await p.waitForFunction(()=>record.currentTime>0&&record.currentTime<3)
    check('automatic next',await p.evaluate(()=>!record.paused))
  }
  await p.goto(url+'projects/manufacturing')
  await visible('[data-product=manufacturing]')
  await p.reload()
  await visible('[data-product=manufacturing]')
  check('deep link retained',true)
  await p.goto(url+'demo/guide')
  await gone('.win')
  check('old demo retired',p.url().endsWith('#/home'))
  await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
  for(const [width,height] of [[390,844],[320,680],[844,390],[1280,720]]){
    await p.setViewport({width,height})
    await p.goto(url+'home?open=work&project=anti-fraud')
    await visible('[data-product=anti-fraud]')
    await thumb('.stage')
    await snap('fraud-'+width)
    if(width===1280)check('laptop image controls visible',await p.$eval('.caption button',b=>b.getBoundingClientRect().bottom<=b.closest('.win__body').getBoundingClientRect().bottom))
    if(width===320)check('small phone caption fits',await p.$eval('.caption',c=>c.scrollWidth<=c.clientWidth && c.offsetHeight<45))
    check('layout '+width,await p.$eval(work,w=>{const b=w.getBoundingClientRect();return b.x>=0&&b.y>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight&&w.scrollWidth<=w.clientWidth+1}))
    check('compact controls '+width,await p.$eval(control('work','max'),el=>Boolean(el.offsetWidth)===(innerWidth>820&&innerHeight>520)))
    await click(control('work','min'))
    await gone(work)
    await click(dock('work'))
    await visible(work)
    await wait(90)
    await click(control('work','close'))
    await gone(work)
    await wait(80)
  }
  check('no browser errors',errors.length===0)
  console.log(total+' passed')
}finally{console.log({errors});await browser.close();await server.close()}
