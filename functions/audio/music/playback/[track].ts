// Some Pages edges return a full 200 response even for a media range request.
// FixedLengthStream keeps Content-Length intact when streaming a partial response.
declare const FixedLengthStream: new (bytes:number) => TransformStream<Uint8Array,Uint8Array>
type Context = { request: Request, env: { ASSETS: { fetch(request: Request): Promise<Response> } } }

export async function onRequest({request, env}: Context) {
  const asset = await env.ASSETS.fetch(request)
  if (asset.status !== 200 || !asset.headers.get('content-type')?.startsWith('audio/')) return asset
  const headers = new Headers(asset.headers)
  headers.set('Accept-Ranges', 'bytes')
  const range = request.headers.get('Range')?.match(/^bytes=(\d*)-(\d*)$/i)
  const validator = request.headers.get('If-Range')
  if (!asset.body || !range || (!range[1] && !range[2]) ||
    (validator && validator !== headers.get('ETag') && validator !== headers.get('Last-Modified'))) {
    return new Response(asset.body, {headers})
  }

  // Assets without a known size need measuring before Content-Range can be sent.
  const blob = headers.has('Content-Length') ? null : await asset.blob()
  const size = blob?.size ?? Number(headers.get('Content-Length'))
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
  headers.delete('Content-Length')
  if (start > end) {
    if (!blob) await asset.body.cancel()
    headers.set('Content-Range', 'bytes */' + size)
    return new Response(null, {status:416, headers})
  }
  const length = end - start + 1
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`)
  headers.set('Content-Length', String(length))
  if (blob) return new Response(blob.slice(start, end + 1), {status:206, headers})

  const stream = new FixedLengthStream(length)
  const reader = asset.body.getReader()
  const writer = stream.writable.getWriter()
  async function sendRange() {
    try {
      let offset = 0
      while (offset <= end) {
        const {done, value} = await reader.read()
        if (done) throw new Error('Unexpected end of audio')
        const next = offset + value.byteLength
        if (next > start) await writer.write(value.subarray(Math.max(0, start - offset), end + 1 - offset))
        offset = next
      }
      await writer.close()
    } catch (error) {
      await writer.abort(error)
    } finally {
      await reader.cancel()
    }
  }
  void sendRange()
  return new Response(stream.readable, {status:206, headers})
}
