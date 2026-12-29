import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {preview} from 'vite'
import puppeteer from 'puppeteer-core'

const server = await preview({preview:{host:'127.0.0.1',port:0}})
const browser = await puppeteer.launch({headless:true,pipe:true,
  executablePath:process.env.CHROME_PATH||process.env.LOCALAPPDATA+'/Google/Chrome/Application/chrome.exe',
  args:['--disable-webgl','--mute-audio']})
try {
  const p=await browser.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(5500)
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  const size=async(width,height)=>{await p.setViewport({width,height});await wait(150)}
  const click=async s=>{await p.waitForSelector(s,{visible:true});await p.click(s);await wait(100)}
  const press=async key=>{await p.keyboard.press(key);await wait(90)}
  const active=sel=>p.evaluate(sel=>document.activeElement?.matches(sel),sel)
  const snap=async name=>p.screenshot({path:'.qa/layout/'+name+'.jpg',quality:86})
  mkdirSync('.qa/layout',{recursive:true})
  await size(1440,900)
  await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
  await p.goto(server.resolvedUrls.local[0]+'#/home')
  await p.waitForSelector('.scene-status')
  assert.ok(await p.$('.static-island'))
  assert.equal(await p.$('.boot__enter'),null)
  await press('Tab')
  assert.ok(await active('.skip-link'))
  await press('Tab')
  assert.ok(await active('.boot__lang'))
  await press('Tab')
  assert.ok(await active('.boot__work'))
  await press('Tab')
  assert.ok(await active('.boot__contact'))
  await click('[data-boot-experience]')
  assert.ok(await active('.win[data-app=about]'))
  const bio=await p.$eval('.bio',e=>e.innerText)
  assert.match(bio,/软件著作权/)
  assert.doesNotMatch(bio,/论文|中文核心/)
  await snap('about')
  await click('.dock-item[data-app=work]')
  assert.equal(await p.$$eval('.win:not([inert])',els=>els.length),1)
  assert.ok(await p.$('.dock-item[data-app=about].is-min'))
  const ax=await (await p.createCDPSession()).send('Accessibility.getFullAXTree')
  const labels=ax.nodes.filter(n=>!n.ignored && n.role.value==='button').map(n=>n.name?.value)
  assert.ok(labels.some(t=>t?.includes('关闭窗口')) && labels.some(t=>t?.includes('查看原界面')))
  await press('Escape')
  assert.equal(await p.$('.win:not([inert])'),null)
  assert.ok(await active('.dock-item[data-app=work]'))
  await click('.profile-strip button')
  await snap('desktop')
  console.log('PASS keyboard order, static fallback, AX names, single panel, Escape and focus')
  for (const [width,height] of [[880,700],[780,695],[1440,900],[1000,440],[390,844],[320,580],[1440,900]]) {
    await size(width,height)
    const metrics=await p.evaluate(()=>{
      const article=document.querySelector('.win[data-app=work]')
      const frame=article.getBoundingClientRect()
      const body=article.querySelector('.win__body')
      body.scrollTop=0
      const info={left:frame.left,width:frame.width,gap:document.querySelector('.os-dock').getBoundingClientRect().top-frame.bottom,
        layout:getComputedStyle(article.querySelector('.exhibit')).display,overflow:body.scrollWidth-body.clientWidth}
      body.scrollTop=body.scrollHeight
      info.last=article.querySelector('.next').getBoundingClientRect().bottom <= frame.bottom+1
      body.scrollTop=0
      return info
    })
    assert.ok(metrics.gap>=3 && metrics.overflow<=1 && metrics.last,JSON.stringify({width,metrics}))
    if(width<=880) assert.equal(metrics.layout,'flex')
    if(width===1440) assert.deepEqual([metrics.width,metrics.left],[1090,175])
    await snap('layout-'+width)
    console.log('PASS',width,height,metrics.layout,'Dock gap',metrics.gap)
  }
  await click('.demo-heading>button')
  assert.ok(await active('.phases button[aria-pressed=true]'))
  await click('.dock-item[data-app=assistant]')
  await p.focus('.assistant-form input')
  await p.keyboard.sendCharacter('简历上是否有已发表的期刊论文')
  await press('Enter')
  assert.match(await p.$eval('.assistant-msg:last-child',n=>n.innerText),/没有这项信息/)
  await press('Escape')
  assert.equal(await p.$('.win:not([inert])'),null)
  assert.deepEqual(errors,[])
  console.log('PASS assistant publication guard, Escape from input and demo focus')
} finally {
  await browser.close()
  await server.close()
}
