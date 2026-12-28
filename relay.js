import { randomUUID } from 'node:crypto'

export function evaluate(slot, experiment, credentials) {
  const { budget, deadline, duration } = experiment
  const checks = [
    ['Availability', slot.status === 'available', 'Slot already taken'],
    ['Budget', slot.price <= budget, '$' + (slot.price - budget) + ' over budget'],
    ['Deadline', slot.end <= deadline, 'Ends after deadline'],
    ['Duration', slot.hours >= duration, 'Session too short'],
    ['Training', credentials.includes(slot.requires), slot.requires + ' training required'],
  ].map(([name, pass, reason]) => ({ name, pass, reason: pass ? null : reason }))
  return { ...slot, checks, eligible: checks.every((x) => x.pass) }
}

function validate({ budget, deadline, duration }) {
  const stamp = Date.parse(deadline + ':00Z')
  if (
    !Number.isInteger(budget) ||
    budget < 1 ||
    budget > 9999 ||
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > 4 ||
    !Number.isFinite(stamp) ||
    new Date(stamp).toISOString().slice(0, 16) !== deadline ||
    deadline < '2027-06-14T09:00' ||
    deadline > '2027-06-30T23:59'
  ) {
    throw new Error('Choose a valid budget, duration and June deadline.')
  }
  return { budget, deadline, duration }
}

export class Relay {
  constructor(agents, { recovery = true } = {}) {
    this.agents = agents
    this.recovery = recovery
    this.key = randomUUID()
    this.version = randomUUID()
  }
  async clear() {
    await Promise.all(this.agents.map((a) => a.call(this.key, 'reset', {})))
  }
  async init(failed = true) {
    await this.clear()
    this.version = randomUUID()
    this.faults = { failure: failed, conflict: false, timeout: false, revoke: false }
    this.experiment = { budget: 400, deadline: '2027-06-18T17:00', duration: 2 }
    this.events = []
    this.receipt = null
    this.notice = null
    this.stopped = false
    this.log('online', 'Facilities connected', 'All three lab agents are online.')
    if (failed)
      this.log(
        'failure',
        'Instrument failure detected',
        'Nikon Eclipse Ti2 went offline at the home lab.',
      )
    await this.search()
    return this.state()
  }
  log(type, title, detail) {
    const time = new Date(Date.UTC(2027, 5, 14, 9, 41, 0) + this.events.length * 3000)
      .toISOString()
      .slice(11, 19)
    this.events.unshift({ type, title, detail, time })
  }
  get credentials() {
    return this.faults.revoke ? ['Safety'] : ['Safety', 'FL-1']
  }
  agent(slot) {
    return this.agents.find((a) => a.id === slot.lab)
  }
  async refresh() {
    this.labs = await Promise.all(this.agents.map((a) => a.call(this.key, 'catalog')))
  }
  candidates() {
    return this.labs
      .flatMap((l) => l.slots)
      .map((s) => evaluate(s, this.experiment, this.credentials))
      .sort(
        (a, b) =>
          Number(b.eligible) - Number(a.eligible) || a.start.localeCompare(b.start) || a.price - b.price,
      )
  }
  async search(retry = false) {
    await this.refresh()
    if (!this.faults.failure) return
    const all = this.candidates()
    const count = all.filter((x) => x.eligible).length
    this.log(
      'search',
      retry ? 'Facilities searched again' : '3 facilities searched',
      all.length + ' slots returned by independent lab agents.',
    )
    this.log(
      'check',
      retry ? 'Eligibility rechecked' : 'Eligibility verified',
      count +
        ' eligible, ' +
        (all.length - count) +
        ' rejected. Checked availability, cost, end time, duration and training.',
    )
    if (count)
      this.log(
        'approval',
        'Awaiting approval',
        retry ? 'Review a replacement before booking.' : 'Review an eligible slot to continue.',
      )
  }
  state() {
    const { labs, experiment, faults, events, version, receipt, notice, credentials, stopped } = this
    const slots = faults.failure && !stopped && !receipt ? this.candidates() : []
    return { labs, experiment, faults, events, version, receipt, notice, credentials, slots, stopped }
  }
  async recover(title, detail) {
    this.receipt = null
    this.log('failure', title, detail)
    if (!this.recovery) {
      this.stopped = true
      return
    }
    await this.search(true)
    const next = this.candidates().some((s) => s.eligible) ? ' Review a new slot to approve it.' : ''
    this.notice = { title, detail: detail + ' All three labs were searched again.' + next }
  }
  async fault(name) {
    const f = this.faults
    if (!Object.hasOwn(f, name) || (this.receipt && ['failure', 'timeout'].includes(name)))
      throw new Error('Fault unavailable')
    this.notice = null
    if (name === 'conflict' && this.receipt) {
      const slot = this.receipt.slot
      await this.agent(slot).call(this.key, 'displace', { id: slot.id })
      return this.recover('Confirmed slot lost', slot.id + ' was taken by another researcher.')
    }
    f[name] = !f[name]
    if (name === 'failure') {
      this.log(
        f.failure ? 'failure' : 'online',
        f.failure ? 'Instrument failure detected' : 'Instrument restored',
        f.failure
          ? 'Nikon Eclipse Ti2 went offline at the home lab.'
          : 'The home lab can run the experiment.',
      )
      await this.search()
    } else if (name === 'revoke') {
      this.log(
        'training',
        f.revoke ? 'FL-1 training revoked' : 'FL-1 training restored',
        'Safety certification remains valid.',
      )
      if (this.receipt && !this.credentials.includes(this.receipt.slot.requires)) {
        const slot = this.receipt.slot
        await this.agent(slot).call(this.key, 'release', { id: slot.id, token: this.token })
        return this.recover('Training no longer valid', 'The lab released ' + slot.id + '.')
      }
      if (!this.receipt) await this.search(true)
    } else {
      const label = name === 'timeout' ? 'Booking timeout' : 'Slot conflict'
      this.log(
        'fault',
        label + (f[name] ? ' armed' : ' cleared'),
        f[name] ? 'Applies once on the next approval.' : 'Disabled for the next booking.',
      )
    }
  }
  async approve(id) {
    if (!this.faults.failure || this.receipt || this.stopped) throw new Error('No active search')
    const offer = this.candidates().find((s) => s.id === id)
    if (!offer?.eligible) throw new Error('This slot is ineligible.')
    this.log('approved', 'Booking approved', id + ' approved for $' + offer.price + '.')
    if (this.faults.conflict) {
      this.faults.conflict = false
      await this.agent(offer).call(this.key, 'displace', { id })
    }
    await this.refresh()
    const slot = this.candidates().find((s) => s.id === id)
    if (
      !slot?.eligible ||
      slot.price !== offer.price ||
      slot.start !== offer.start ||
      slot.end !== offer.end ||
      slot.requires !== offer.requires
    ) {
      return this.recover('Slot conflict', id + ' is no longer available on the approved terms.')
    }
    this.token = randomUUID()
    const request = {
      id,
      token: this.token,
      credentials: this.credentials,
      timeout: this.faults.timeout,
    }
    this.faults.timeout = false
    const agent = this.agent(slot)
    let result = await agent.call(this.key, 'reserve', request)
    let reconciled = false
    if (result.status === 'timeout') {
      this.log('fault', 'Booking timed out', 'The facility did not acknowledge ' + id + '.')
      if (!this.recovery) {
        this.stopped = true
        return
      }
      result = await agent.call(this.key, 'lookup', { id, token: this.token })
      reconciled = result.status === 'booked'
      if (reconciled)
        this.log(
          'check',
          'Reservation verified',
          'Matched the original request without a second booking.',
        )
    }
    if (result.status !== 'booked') return this.recover('Booking failed', id + ' could not be reserved.')
    this.log('approved', 'Booking confirmed', slot.id + ' reserved. Receipt ' + result.ref + '.')
    this.receipt = { ref: result.ref, slot, time: this.events[0].time, reconciled }
    await this.refresh()
  }
  async act(action) {
    if (action.version !== this.version)
      throw new Error('Your session changed. Review the latest results.')
    if (action.type === 'reset') return this.init(false)
    if (action.type === 'fault') await this.fault(action.name)
    else if (action.type === 'edit' && !this.receipt) {
      this.experiment = validate(action.experiment)
      this.notice = null
      this.log('edit', 'Experiment updated', 'Saved budget, duration and deadline.')
      await this.search(true)
    } else if (action.type === 'approve' && action.approved === true) {
      this.notice = null
      await this.approve(action.id)
    } else throw new Error('Explicit approval or a valid action is required.')
    this.version = randomUUID()
    return this.state()
  }
}
