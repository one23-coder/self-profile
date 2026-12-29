import type { IncomingMessage, ServerResponse } from 'node:http'

import { classify } from './topics.ts'

export async function handle(req:IncomingMessage & {body?: unknown},res:ServerResponse,key?:string) {
  function reply(status:number,value:object) {
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
    res.end(JSON.stringify(value))
  }
  if(req.method==='GET') return reply(200,{enabled:!!key})
  if(req.method!=='POST') return reply(405,{})
  if(!key) return reply(503,{})
  if(req.headers['sec-fetch-site'] && req.headers['sec-fetch-site']!=='same-origin') return reply(403,{})
  if(!req.headers['content-type']?.startsWith('application/json')) return reply(415,{})
  let query:unknown
  try {
    let body=req.body
    if(body===undefined){
      let raw=''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw+=chunk
        if(raw.length>1800) return reply(413,{})
      }
      body=JSON.parse(raw)
    }
    query=(body as {query?:unknown})?.query
  } catch { return reply(400,{}) }
  const result=await classify(query, req.socket.remoteAddress??'local', key)
  reply(result.status,result.body)
}

export default function assistant(req:IncomingMessage,res:ServerResponse) {
  return handle(req,res,process.env.DEEPSEEK_API_KEY)
}
