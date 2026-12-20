import limits from '../contracts/limits.json' with { type: 'json' }
import { createServer } from 'node:http'
import { createReadStream, readFileSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { rooms } from '../server/rooms.js'
import { attachRelay } from '../server/relay.js'

// Local testing only. Exercise the same endpoints without cloud credentials.
export function memoryStore() {
  const rows = new Map()
  return {
    read: (id) => rows.get(id),
    write(id, room, etag) {
      for (const [k, v] of rows)
        if ((v.room.joined ? v.room.joined + limits.sessionMs : v.room.expires) <= Date.now())
          rows.delete(k)
      if (rows.get(id)?.etag !== etag)
        throw Object.assign(new Error('Conflict'), { name: 'BlobPreconditionFailedError' })
      rows.set(id, { room, etag: crypto.randomUUID() })
    },
    remove: (id) => rows.delete(id),
  }
}

export function gameServer() {
  const store = memoryStore()
  const api = rooms(store)
  const html = readFileSync('dist/index.html')
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    if (!/^127\.0\.0\.1:\d+$/.test(req.headers.host)) return res.writeHead(403).end()
    const url = new URL(req.url, 'http://' + req.headers.host)
    if (url.pathname === '/')
      return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html)
    if (/^\/art\/[a-f0-9]{20}\.bin$/.test(url.pathname)) {
      const file = 'dist' + url.pathname
      if (!existsSync(file)) return res.writeHead(404).end()
      res.writeHead(200, {
        'content-type': 'application/octet-stream',
        'cache-control': 'public, max-age=31536000, immutable',
      })
      return createReadStream(file).on('error', () => res.destroy()).pipe(res)
    }
    // Development-only allowlist. Production must authorize /packs/ before serving it.
    const path = ['/play', '/play/'].includes(url.pathname) ? '/play/index.html' : url.pathname
    if (
      path === '/play/index.html' ||
      /^\/(?:play\/shared|packs\/[a-z][a-z0-9-]*)(?:\/[a-zA-Z0-9_-]+)*\/(?:game\.json|[a-zA-Z0-9_-]+\.(?:webp|png))$/.test(
        path,
      )
    ) {
      const file = path.startsWith('/packs/liga/')
        ? 'content/liga/' + path.slice('/packs/liga/'.length)
        : 'dist' + path
      if (!existsSync(file)) return res.writeHead(404).end()
      const type = {
        html: 'text/html; charset=utf-8',
        json: 'application/json',
        webp: 'image/webp',
        png: 'image/png',
      }
      return res
        .writeHead(200, { 'content-type': type[path.split('.').pop()], 'cache-control': 'no-store' })
        .end(readFileSync(file))
    }
    if (url.pathname !== '/api/rooms') return res.writeHead(404).end()
    if (req.method !== 'POST') return res.writeHead(405).end()
    const body = []
    let bytes = 0
    for await (const chunk of req) {
      bytes += chunk.length
      if (bytes > limits.roomBytes) return res.writeHead(413).end()
      body.push(chunk)
    }
    const response = await api(
      new Request(url, {
        method: req.method,
        headers: req.headers,
        body: body.length ? Buffer.concat(body) : undefined,
      }),
    )
    res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text())
  })
  server.relay = attachRelay(server, store)
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  gameServer().listen(4173, '127.0.0.1', () =>
    console.log('http://127.0.0.1:4173/  http://127.0.0.1:4173/play/?pack=liga'),
  )
