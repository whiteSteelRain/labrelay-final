import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { Relay, evaluate } from '../relay.js'
import { startAgents } from '../agents/service.js'

let agents
before(async () => {
  agents = await startAgents()
})
after(() => agents.forEach((a) => a.close()))
async function create(recovery = true) {
  const r = new Relay(agents, { recovery })
  await r.init()
  return r
}
const act = (r, action) => r.act({ ...action, version: r.version })
const toggle = (r, name) => act(r, { type: 'fault', name })
// The test driver plays the researcher and explicitly approves each new offer.
const approve = (r, id = r.state().slots[0]?.id) => act(r, { type: 'approve', id, approved: true })

test('comparison on identical simulated failures', async () => {
  const scenarios = [
    'control',
    'conflict',
    'displaced',
    'timeout',
    'revoked after booking',
    'two conflicts',
  ]
  const results = []
  for (const scenario of scenarios) {
    const row = { scenario }
    for (const enabled of [false, true]) {
      const r = await create(enabled)
      if (['conflict', 'timeout', 'two conflicts'].includes(scenario))
        await toggle(r, scenario === 'timeout' ? 'timeout' : 'conflict')
      await approve(r)
      if (scenario === 'displaced') await toggle(r, 'conflict')
      if (scenario === 'revoked after booking') await toggle(r, 'revoke')
      if (scenario === 'two conflicts' && !r.stopped) {
        await toggle(r, 'conflict')
        await approve(r)
      }
      if (!r.receipt && !r.stopped) await approve(r)
      const catalogs = await Promise.all(agents.map((a) => a.call(r.key, 'catalog')))
      const booked = catalogs.flatMap((a) => a.slots).filter((s) => s.status === 'booked')
      assert.ok(booked.length <= 1)
      const success =
        !!r.receipt && r.receipt.slot.id === booked[0]?.id && r.credentials.includes(booked[0].requires)
      row[enabled ? 'recovery' : 'baseline'] = success ? 'confirmed' : 'unresolved'
      assert.equal(success, enabled || scenario === 'control')
    }
    results.push(row)
  }
  console.table(results)
  for (const group of [results, results.filter((r) => r.scenario !== 'control')]) {
    const score = (mode) => group.filter((row) => row[mode] === 'confirmed').length + '/' + group.length
    console.log(
      group === results ? 'All scenarios' : 'Fault cases only',
      'baseline',
      score('baseline'),
      'recovery',
      score('recovery'),
    )
  }
})

test('all reasons reported, boundary values allowed', async () => {
  const r = await create()
  const slots = r.state().slots
  assert.equal(slots.filter((s) => s.eligible).length, 3)
  assert.deepEqual(
    slots.slice(3).map((s) => s.checks.find((c) => !c.pass).name),
    ['Budget', 'Training', 'Deadline'],
  )
  const slot = slots[0]
  assert.ok(
    evaluate(slot, { budget: slot.price, deadline: slot.end, duration: slot.hours }, r.credentials)
      .eligible,
  )
  const failed = evaluate(
    { ...slot, status: 'taken' },
    { budget: 1, deadline: '2027-06-14T12:00', duration: 4 },
    [],
  )
  assert.equal(failed.checks.filter((c) => !c.pass).length, 5)
})

test('eligibility, explicit approval, stale revision and duplicate guard', async () => {
  const r = await create()
  await assert.rejects(act(r, { type: 'approve', id: 'MB-101' }), /approval/)
  await assert.rejects(approve(r, 'MB-102'), /ineligible/)
  const stale = { type: 'approve', approved: true, id: 'MB-101', version: r.version }
  await toggle(r, 'revoke')
  await assert.rejects(r.act(stale), /changed/)
  await assert.rejects(approve(r, 'MB-101'), /ineligible/)
  assert.equal(r.receipt, null)
  await approve(r)
  assert.equal(r.receipt.slot.id, 'AR-301')
  await assert.rejects(approve(r, 'AR-301'), /No active/)
})

test('displacement never transfers approval and exhaustion fails closed', async () => {
  const r = await create()
  for (let remaining = 2; remaining >= 0; remaining--) {
    await approve(r)
    await toggle(r, 'conflict')
    assert.equal(r.receipt, null)
    assert.equal(r.state().slots.filter((s) => s.eligible).length, remaining)
  }
  await assert.rejects(approve(r, 'MB-101'), /ineligible/)
  await act(r, { type: 'reset' })
  assert.equal(r.state().slots.length, 0)
  await toggle(r, 'failure')
  assert.equal(r.state().slots.filter((s) => s.eligible).length, 3)
})

test('session state is independent across all three facility inventories', async () => {
  const a = await create(),
    b = await create()
  await approve(a)
  await approve(b)
  assert.notEqual(a.receipt.ref, b.receipt.ref)
  assert.equal(a.receipt.slot.id, b.receipt.slot.id)
  await act(a, { type: 'reset' })
  await b.refresh()
  assert.equal(b.labs[0].slots[0].status, 'booked')
})

test('lab revalidates credentials and rejects a second claim atomically', async () => {
  const r = await create()
  const agent = agents[0]
  const id = 'MB-101'
  const reserve = (token, credentials = r.credentials) =>
    agent.call(r.key, 'reserve', { id, token, credentials })
  assert.equal((await reserve('invalid', ['Safety'])).status, 'ineligible')
  const results = await Promise.all([reserve('one'), reserve('two')])
  assert.deepEqual(results.map((x) => x.status).sort(), ['booked', 'conflict'])
  const booked = results.find((x) => x.status === 'booked')
  assert.equal((await reserve(booked.token)).ref, booked.ref)
})

test('a stale offer taken directly at a facility cannot be booked', async () => {
  const r = await create()
  await agents[0].call(r.key, 'displace', { id: 'MB-101' })
  await approve(r, 'MB-101')
  assert.equal(r.receipt, null)
  assert.equal(r.state().slots[0].id, 'HI-201')
  assert.equal(r.state().slots.find((s) => s.id === 'MB-101').eligible, false)
})
