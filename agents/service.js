import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import meridian from './meridian.js'
import helix from './helix.js'
import atlas from './atlas.js'

export const definitions = [meridian, helix, atlas]

export function endTime(slot) {
  const t = new Date(slot.start + ':00Z')
  t.setUTCHours(t.getUTCHours() + slot.hours)
  return t.toISOString().slice(0, 16)
}

// Each HTTP origin owns its own inventory and atomically validates and claims slots.
export async function startAgent({ slots, training, ...lab }) {
  const inventories = new Map()
  const inventory = (key) => {
    if (!inventories.has(key)) inventories.set(key, new Map())
    return inventories.get(key)
  }
  const catalog = (records) => ({
    ...lab,
    slots: slots.map((slot) => ({
      ...slot,
      lab: lab.id,
      end: endTime(slot),
      requires: training(slot),
      status: records.get(slot.id)?.status ?? 'available',
    })),
  })
  const server = createServer(async (req, res) => {
    const reply = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    }
    try {
      const key = req.headers['x-sandbox']
      if (!key) return reply(400, { error: 'Missing sandbox' })
      const records = inventory(key)
      if (req.method === 'GET' && req.url === '/catalog') return reply(200, catalog(records))
      if (req.method !== 'POST') return reply(404, { error: 'Unknown route' })
      let json = ''
      for await (const chunk of req) json += chunk
      const { id, token, credentials, timeout } = JSON.parse(json)
      if (req.url === '/reset') {
        inventories.delete(key)
        return reply(200, { ok: true })
      }
      const slot = slots.find((x) => x.id === id)
      if (!slot) return reply(404, { error: 'Unknown slot' })
      const record = records.get(id)
      if (req.url === '/displace') {
        records.set(id, { status: 'taken' })
        return reply(200, { ok: true })
      }
      if (req.url === '/release' && record?.token === token && token) {
        records.delete(id)
        return reply(200, { ok: true })
      }
      if (req.url === '/lookup') {
        return reply(200, record?.token === token ? record : { status: 'missing' })
      }
      if (req.url === '/reserve') {
        if (!token || !credentials.includes(training(slot))) return reply(403, { status: 'ineligible' })
        if (record?.token === token) return reply(200, record)
        if (record) return reply(409, { status: 'conflict' })
        const reservation = {
          status: 'booked',
          token,
          ref: lab.code + '-' + randomUUID().slice(0, 8).toUpperCase(),
        }
        records.set(id, reservation)
        // Simulate a lost acknowledgment after the facility commits the reservation.
        if (timeout) return reply(504, { status: 'timeout' })
        return reply(200, reservation)
      }
      reply(404, { error: 'Unknown action' })
    } catch {
      reply(400, { error: 'Invalid request' })
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    id: lab.id,
    async call(key, route, data) {
      const response = await fetch('http://127.0.0.1:' + server.address().port + '/' + route, {
        headers: { 'x-sandbox': key, 'Content-Type': 'application/json' },
        method: data ? 'POST' : 'GET',
        body: JSON.stringify(data),
      })
      const result = await response.json()
      if (result.error) throw new Error(result.error)
      return result
    },
    close: () => server.close(),
  }
}

export async function startAgents() {
  return Promise.all(definitions.map(startAgent))
}
