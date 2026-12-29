import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { mkdirSync, readdirSync } from 'node:fs'
import { albums, audioPath, sleevePath } from '../src/data/after-class.ts'

const server=await preview({preview:{host:'127.0.0.1',port:0}})
const base=server.resolvedUrls.local[0]
const chrome=await puppeteer.launch({headless:true,pipe:true,executablePath:process.env.CHROME_PATH||process.env.LOCALAPPDATA+'/Google/Chrome/Application/chrome.exe',args:['--mute-audio']})
try {
  const p=await chrome.newPage()
  const errors=[]
  p.setDefaultTimeout(8500)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{
    if(r.status()>=400 || r.url().includes('/__records/')) errors.push(r.status()+' '+r.url())
  })
  await p.evaluateOnNewDocument(()=>{
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(){window.track=this;return play.call(this)}
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(t,...args){return t.includes('webgl')?null:get.call(this,t,...args)}
  })
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  const playing=async id=>p.waitForFunction(id=>window.track?.src.endsWith('/'+id+'.mp3') && !window.track.paused && window.track.currentTime>.15,{},id)
  await p.setViewport({width:1366,height:800})
  await p.goto(base+'#/home?open=music')
  await p.waitForSelector('.music-item')
  await p.waitForFunction(()=>[...document.querySelectorAll('.music-item img')].every(i=>i.naturalWidth>0))
  await wait(600)
  assert.equal(await p.$$eval('.music-item',els=>els.length),6)
  assert.equal(readdirSync('dist/audio/music/playback').length,6)
  assert.equal(await p.evaluate(()=>!!window.track),false)
  mkdirSync('.qa/music',{recursive:true})
  const snap=async name=>p.screenshot({path:'.qa/music/'+name+'.jpg',quality:88})
  await snap('initial')
  for(const [index,record] of albums.entries()) {
    const response=await fetch(base+audioPath(record.id),{headers:{Range:'bytes=22-66'}})
    assert.equal(response.status,206)
    assert.equal((await response.arrayBuffer()).byteLength,45)
    const item='.music-shelf li:nth-child('+(index+1)+') .music-item'
    assert.equal(await p.$eval(item+' img',i=>i.src),base+sleevePath(record.id))
    await p.click(item)
    await playing(record.id)
    const length=await p.evaluate(()=>window.track.duration)
    assert.ok(length>210 && length<325)
    await p.click('.song-progress input')
    await p.waitForFunction(()=>window.track.currentTime>100)
    console.log('PASS',record.title,Math.round(length),'s, seek and byte range')
  }
  await snap('desktop')
  await p.click('.music-play')
  await p.waitForFunction(()=>window.track.paused)
  await p.click('.music-play')
  await playing('time-machine')
  await p.evaluate(()=>{window.track.currentTime=window.track.duration-.3})
  await playing('your-name')
  await p.click('.win[data-app=music] .win-dot--close')
  await p.waitForSelector('.win[data-app=music]',{hidden:true})
  const before=await p.evaluate(()=>window.track.currentTime)
  await p.click('.dock-item[data-app=about]')
  await p.waitForFunction(before=>window.track.currentTime>before+.35,{},before)
  await p.click('.os-chip--search')
  await p.waitForSelector('.spot__search input')
  await p.keyboard.sendCharacter('deca joins')
  await wait(330)
  await p.click('.spot__item')
  await playing('bathroom')
  await wait(450)
  await p.click('.music-controls button:last-child')
  await playing('time-machine')
  for(const width of [390,320]) {
    await p.setViewport({width,height:800})
    await wait(500)
    await snap('mobile'+width)
    assert.ok(await p.$eval('.app-music',e=>e.scrollWidth<=e.clientWidth+1))
    await p.click('.music-controls button:first-child')
    await playing('bathroom')
    await p.click('.music-controls button:last-child')
    await playing('time-machine')
  }
  assert.deepEqual(errors,[])
  console.log('PASS pause/resume, loop, background, search, mobile previous and next')
}finally{await chrome.close();server.httpServer.close()}
