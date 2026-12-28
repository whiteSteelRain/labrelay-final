import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { startAgents } from './agents/service.js'
import { Relay } from './relay.js'

const agents = await startAgents()
const sessions = new Map()
const types = {
  '.woff2': 'font/woff2',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.hocon': 'text/plain',
}
setInterval(() => {
  for (const [id, s] of sessions) {
    if (Date.now() - s.last > 3600000) {
      sessions.delete(id)
      s.relay.clear().catch(console.error)
    }
  }
}, 60000).unref()

const server = createServer(async (req, res) => {
  const send = (status, value) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(value))
  }
  try {
    const path = new URL(req.url, 'http://local').pathname
    if (!path.startsWith('/api/')) {
      // Open Agentic Web compliance files + runtime, served same-origin with CORS
      const compliance = ['/agent-manifest.json','/labrelay.network.json','/labrelay.hocon','/links.json','/site-actions.js','/site.js','/core.js','/assistant.css']
      if (compliance.includes(path) || path.startsWith('/runtime/')) {
        const body = await readFile(new URL('.' + path, import.meta.url)).catch(() => null)
        if (!body) return send(404, { error: 'Asset missing' })
        res.writeHead(200, { 'Content-Type': types[extname(path)] || 'text/javascript', 'Access-Control-Allow-Origin': '*' })
        return res.end(body)
      }
      const file =
        path.startsWith('/assets/') || ['/scope.png', '/logo.svg'].includes(path) ? path : '/index.html'
      const body = await readFile(new URL('./dist' + file, import.meta.url)).catch(() => null)
      if (!body) return send(404, { error: 'Asset missing' })
      res.writeHead(200, { 'Content-Type': types[extname(file)], 'Access-Control-Allow-Origin': '*' })
      return res.end(body)
    }
    let id = req.headers.cookie?.match(/(?:^|; *)relay=([a-f0-9-]+)/)?.[1]
    if (!sessions.has(id)) {
      id = randomUUID()
      const relay = new Relay(agents)
      sessions.set(id, { relay, queue: relay.init(), last: Date.now() })
      res.setHeader('Set-Cookie', 'relay=' + id + '; Path=/; HttpOnly; SameSite=Lax')
    }
    const session = sessions.get(id)
    const { relay } = session
    session.last = Date.now()
    if (req.method === 'GET') {
      await session.queue
      if (path === '/api/state') return send(200, relay.state())
      const agent = agents.find((a) => path === '/api/labs/' + a.id + '/catalog')
      if (agent) return send(200, await agent.call(relay.key, 'catalog'))
      return send(404, { error: 'Unknown endpoint' })
    }
    if (
      req.method !== 'POST' ||
      path !== '/api/action' ||
      req.headers['content-type'] !== 'application/json'
    )
      return send(400, { error: 'Invalid request' })
    let body = ''
    for await (const chunk of req) {
      body += chunk
      if (body.length > 4096) return send(413, { error: 'Request too large' })
    }
    const action = JSON.parse(body)
    // Serialize writes per sandbox so only one decision can consume a revision.
    session.queue = session.queue.then(async () => {
      try {
        send(200, await relay.act(action))
      } catch (e) {
        send(409, { error: e.message, state: relay.state() })
      }
    })
    await session.queue
  } catch {
    send(400, { error: 'Sandbox request failed' })
  }
})
server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () =>
  console.log('LabRelay ready on port ' + server.address().port),
)
