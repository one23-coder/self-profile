import { classify } from '../../api/topics.ts'

interface Context {
  request: Request
  env: { DEEPSEEK_API_KEY?: string }
}

export async function onRequest({request,env}:Context):Promise<Response> {
  const key=env.DEEPSEEK_API_KEY
  const reply=(status:number,body:object={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
  if(request.method==='GET') return reply(200,{enabled:Boolean(key)})
  if(request.method!=='POST') return reply(405)
  if(!key) return reply(503)
  const headers=request.headers
  const origin=headers.get('Origin')
  if(origin!==new URL(request.url).origin || (headers.get('Sec-Fetch-Site')??'same-origin')!=='same-origin') return reply(403)
  if(headers.get('Content-Type')?.split(';')[0]?.trim()!=='application/json') return reply(415)
  if(Number(headers.get('Content-Length'))>1800) return reply(413)
  const reader=request.body?.getReader()
  if(!reader) return reply(400)
  let query:unknown
  try {
    const decoder=new TextDecoder()
    let raw='',size=0
    for(;;) {
      const chunk=await reader.read()
      if(chunk.done) break
      size+=chunk.value.byteLength
      if(size>1800) { void reader.cancel(); return reply(413) }
      raw+=decoder.decode(chunk.value,{stream:true})
    }
    query=JSON.parse(raw+decoder.decode())?.query
  } catch { return reply(400) }
  const result=await classify(query,headers.get('CF-Connecting-IP')??'local',key)
  return reply(result.status,result.body)
}
