import assert from 'node:assert/strict'
import {onRequest} from '../functions/audio/music/playback/[track].ts'

// Substitute a Web Stream for the Cloudflare length-enforcing stream in Node.
globalThis.FixedLengthStream = class extends TransformStream {
  constructor(length) {
    super({
      transform(chunk, controller) { length -= chunk.byteLength; controller.enqueue(chunk) },
      flush() { assert.equal(length, 0) },
    })
  }
}
const url = 'https://portfolio.example/audio/music/playback/test.mp3'
const env = {ASSETS:{async fetch(request) {
  const headers = {'Content-Type':'audio/mpeg', ETag:'"track"'}
  if (!request.headers.has('omit-size')) headers['Content-Length'] = '10'
  const stream = new ReadableStream({start(c) {
    for (const part of ['012','345','6789']) c.enqueue(new TextEncoder().encode(part))
    c.close()
  }})
  return new Response(stream, {headers})
}}}
for (const extra of [{},{'omit-size':'1'}]) {
  for (const [range, expected, contentRange] of [
    ['0-1','01','0-1'], ['2-6','23456','2-6'], ['6-','6789','6-9'],
    ['-3','789','7-9'], ['7-20','789','7-9'], ['0-','0123456789','0-9'],
    ['10-','','*'], ['8-1','','*'], ['-0','','*'],
  ]) {
    const request = new Request(url,{headers:{Range:'bytes='+range,...extra}})
    const response = await onRequest({request,env})
    assert.equal(response.status,expected ? 206 : 416)
    assert.equal(response.headers.get('Content-Range'),'bytes '+contentRange+'/10')
    assert.equal(Number(response.headers.get('Content-Length')),expected.length)
    assert.equal(await response.text(), expected)
  }
}
for (const headers of [{},{Range:'bytes=1-3','If-Range':'"stale"'}]) {
  const response = await onRequest({request:new Request(url,{headers}),env})
  assert.equal(response.status, 200)
  assert.equal(await response.text(), '0123456789')
}
console.log('PASS 20 Pages audio range cases')
