// The page and the functions on this computer. node --env-file=.env scripts/dev.mjs
import http from 'node:http'
import { readFile } from 'node:fs/promises'
const type = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', mp3: 'audio/mpeg', woff2: 'font/woff2', json: 'application/json', glb: 'model/gltf-binary' }, port = +(process.env.PORT || 4791)
http.createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname, api = /^\/api\/(\w+)$/.exec(p)?.[1]
  try {
    if (api) {
      const parts = []; for await (const c of req) parts.push(c)
      const r = await (await import('../api/' + api + '.js'))[req.method](new Request('http://localhost' + req.url, { method: req.method, headers: { 'x-forwarded-for': '1', 'content-type': req.headers['content-type'] || '' }, body: parts.length ? Buffer.concat(parts) : undefined }))
      return res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()))
    }
    const b = await readFile(new URL('../public' + (p.endsWith('/') ? p + 'index.html' : decodeURIComponent(p).replaceAll('..', '')), import.meta.url))
    res.writeHead(200, { 'content-type': type[p.split('.').pop()] || type.html }).end(b)
  } catch (e) { if (api) console.log(e.message); res.writeHead(404).end() }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
