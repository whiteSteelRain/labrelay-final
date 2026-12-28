import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity,
  LayoutGrid,
  Building2,
  History,
  FlaskConical,
  CircleHelp,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Check,
  X,
  Pencil,
  Clock3,
  CalendarDays,
  Timer,
  Wallet,
  ShieldCheck,
  ShieldOff,
  Zap,
  RotateCcw,
  Microscope,
  TriangleAlert,
  CalendarX2,
  TimerOff,
  Search,
  CircleCheck,
  CircleX,
  FileCheck2,
  Download,
  Radio,
  LoaderCircle,
  Info,
  MapPin,
  BadgeCheck,
  RefreshCw,
} from 'lucide-react'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'

const date = (stamp) =>
  new Date(stamp + ':00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
const hm = (stamp) => stamp.slice(11)
const range = (slot) => hm(slot.start) + ' – ' + hm(slot.end)
const when = (stamp) => date(stamp) + ', ' + hm(stamp)
const day = (slot) =>
  new Date(slot.start + ':00Z').toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
const labOf = (state, slot) => state.labs.find((l) => l.id === slot.lab)
const nav = [
  ['/', 'Recovery', LayoutGrid],
  ['/facilities', 'Facilities', Building2],
  ['/activity', 'Activity log', History],
]
const icons = {
  online: Radio,
  search: Search,
  failure: TriangleAlert,
  check: ShieldCheck,
  approval: Clock3,
  approved: CircleCheck,
  training: ShieldOff,
  fault: Zap,
  edit: Pencil,
}

function LabLogo({ id }) {
  return (
    <span className={'lab-logo ' + id} aria-hidden="true">
      <svg viewBox="0 0 32 32">
        {id === 'meridian' ? (
          <g fill="currentColor">
            <path d="M3 24 12 7h5L8 24Z" />
            <path d="M11 24 20 7h5l-9 17Z" />
            <path d="m19 24 5-9 5 9Z" />
          </g>
        ) : id === 'helix' ? (
          <g
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            transform="rotate(35 16 16)"
          >
            <path d="M8 3c0 13 16 13 16 26M24 3C24 16 8 16 8 29M9 6h14M9 26h14M13 11h6M13 21h6" />
          </g>
        ) : (
          <g stroke="currentColor" strokeLinecap="round" strokeWidth="3.2">
            {Array.from({ length: 10 }, (_, i) => (
              <path key={i} d="M16 3v7" transform={'rotate(' + i * 36 + ' 16 16)'} />
            ))}
          </g>
        )}
      </svg>
    </span>
  )
}

function Header({ path, go, open }) {
  return (
    <header>
      <div className="wrap top">
        <a
          href="/"
          className="brand"
          onClick={(e) => {
            e.preventDefault()
            go('/')
          }}
        >
          <img src="/logo.svg" alt="" />
          LabRelay
        </a>
        <nav>
          {nav.map(([url, name, Icon]) => (
            <a
              key={url}
              href={url}
              className={(url === '/' ? path === '/' : path.startsWith(url)) ? 'selected' : ''}
              onClick={(e) => {
                e.preventDefault()
                go(url)
              }}
            >
              <Icon size={17} />
              {name}
            </a>
          ))}
        </nav>
        <div className="tools">
          <button className="sandbox" onClick={() => open('guide')}>
            <FlaskConical size={15} /> Sandbox demo
          </button>
          <span className="divide" />
          <button className="plain help" aria-label="How it works" onClick={() => open('guide')}>
            <CircleHelp size={21} />
          </button>
        </div>
      </div>
    </header>
  )
}

function Experiment({ state, open }) {
  const { faults: f, receipt, experiment: e } = state
  return (
    <section className="hero box">
      <div className="grid-bg" />
      <div className="scope" />
      <div className="plus p1">+</div>
      <div className="plus p2">+</div>
      <div className="hero-text">
        <div className="eyebrow">
          <span className="teal">Experiment</span>
          <span className="small-divider" />
          EXP-2048
        </div>
        <div className="exp-title">
          <h2>Fluorescence microscopy</h2>
          {!receipt && (
            <button
              className="plain edit"
              title="Edit experiment"
              aria-label="Edit experiment"
              onClick={() => open('edit')}
            >
              <Pencil size={15} />
            </button>
          )}
        </div>
        <div className="instrument">
          <span className={'tag ' + (receipt || !f.failure ? 'green' : 'red')}>
            <i />
            {receipt ? 'Recovered' : f.failure ? 'Instrument offline' : 'Instrument online'}
          </span>
          <span>
            {receipt ? (
              labOf(state, receipt.slot).name + ' · ' + receipt.slot.id
            ) : (
              <>
                Nikon Eclipse Ti2 <em>·</em> Home lab
              </>
            )}
          </span>
        </div>
        <div className="metrics">
          {[
            [Wallet, 'Budget', '$' + e.budget],
            [CalendarDays, 'Deadline', when(e.deadline)],
            [Timer, 'Duration', e.duration + (e.duration === 1 ? ' hour' : ' hours')],
            [ShieldCheck, 'Training', f.revoke ? 'Safety' : 'FL-1'],
          ].map(([Icon, label, value]) => (
            <div className="metric" key={label}>
              <div>
                <Icon size={15} />
                {label}
              </div>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

const faults = [
  [
    'failure',
    TriangleAlert,
    'Instrument failure',
    'Take the home microscope offline and search all three facilities.',
  ],
  [
    'conflict',
    CalendarX2,
    'Slot conflict',
    'Take the chosen slot on the next approval. After confirmation, this removes the booked slot immediately.',
  ],
  [
    'timeout',
    TimerOff,
    'Booking timeout',
    'Lose the next booking response. LabRelay checks the reservation ID to prevent a duplicate.',
  ],
  [
    'revoke',
    ShieldOff,
    'Revoke eligibility',
    'Revoke FL-1 training. Staff-assisted sessions only require safety training.',
  ],
]
function Simulator({ state, act, open }) {
  const [help, setHelp] = useState(false)
  const { receipt, faults: f } = state
  return (
    <section className="box simulator">
      <div className="row">
        <h2>
          <Zap className="teal" size={20} />
          Fault simulator
        </h2>
        <button className="plain reset" onClick={() => open('reset')}>
          <RotateCcw size={14} />
          Reset demo
        </button>
      </div>
      <div className="faults">
        {faults.map(([name, Icon, title, desc]) => {
          const trigger = receipt && name === 'conflict'
          const disabled = !!receipt && ['timeout', 'failure'].includes(name)
          return (
            <div key={name}>
              <button
                className={f[name] ? 'active' : ''}
                disabled={disabled}
                role={trigger ? 'button' : 'switch'}
                aria-checked={trigger ? undefined : f[name]}
                title={disabled ? 'Reset the demo to change this fault.' : desc}
                onClick={() => act({ type: 'fault', name })}
              >
                <Icon size={18} />
                {title}
                {trigger ? (
                  <span className="trigger">
                    Trigger <Zap size={13} />
                  </span>
                ) : (
                  <span className="switch" />
                )}
              </button>
              {(help || (f[name] && ['timeout', 'conflict'].includes(name))) && <p>{desc}</p>}
            </div>
          )
        })}
      </div>
      <button className="plain hints" onClick={() => setHelp(!help)}>
        <Info size={14} />
        {help ? 'Hide fault details' : 'How faults work'}
        {help ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
    </section>
  )
}

function Timeline({ events, go, all = false }) {
  return (
    <section className={'box timeline ' + (all ? 'full' : '')}>
      <div className="row">
        <h2>
          <Activity size={20} className="teal" />
          {all ? 'Event history' : 'Live activity'}
        </h2>
        {all ? (
          <span className="muted">Jun 14, 2027 · UTC</span>
        ) : (
          <span className="live">
            <i />
            Live
          </span>
        )}
      </div>
      <div className="events">
        {events.slice(0, all ? undefined : 5).map(({ title, detail, type, time }, i) => {
          const Icon = icons[type]
          return (
            <div className="event" key={events.length - i}>
              <div className={'event-icon ' + type}>
                <Icon size={15} />
              </div>
              <div className="event-copy">
                <div className="row">
                  <b>{title}</b>
                  <time>{time}</time>
                </div>
                {all && <p>{detail}</p>}
              </div>
            </div>
          )
        })}
      </div>
      {!all && (
        <button className="plain link" onClick={() => go('/activity')}>
          View full log <ArrowRight size={15} />
        </button>
      )}
    </section>
  )
}

function Checks({ slot, state }) {
  const e = state.experiment
  const values = [
    slot.status === 'available' ? 'Open' : 'Taken',
    '$' + slot.price + ' / $' + e.budget,
    when(slot.end) + ' end',
    slot.hours + 'h / ' + e.duration + 'h required',
    slot.requires + ' required',
  ]
  return (
    <div className="checks">
      {slot.checks.map(({ name, pass, reason }, i) => (
        <div key={name} className={pass ? '' : 'fail'}>
          {pass ? <CircleCheck size={16} /> : <CircleX size={16} />}
          <b>{name}</b>
          <span>{reason || values[i]}</span>
        </div>
      ))}
    </div>
  )
}

function Slot({ slot, best, state, review, go }) {
  const [show, setShow] = useState(false)
  const lab = labOf(state, slot)
  return (
    <article className={'box slot ' + (best ? 'best' : '') + (show ? ' expanded' : '')}>
      <div className="slot-main">
        <button className="summary" onClick={() => setShow(!show)} aria-expanded={show}>
          <LabLogo id={lab.id} />
          <div className="slot-details">
            <div className="slot-title">
              <h3>{lab.name}</h3>
              {best ? (
                <span className="tag match">
                  <BadgeCheck size={14} />
                  Best match
                </span>
              ) : slot.eligible ? (
                <span className="tag green">
                  <Check size={14} />
                  Eligible
                </span>
              ) : (
                <span className="tag red">Rejected</span>
              )}
            </div>
            <div className="slot-when">
              <span>
                <CalendarDays size={14} />
                {day(slot)}
              </span>
              <span>
                <Clock3 size={14} />
                {range(slot)}
              </span>
            </div>
            {!slot.eligible && (
              <div className="reason">
                {slot.checks
                  .filter((c) => !c.pass)
                  .map((c) => c.reason)
                  .join(' · ')}
              </div>
            )}
          </div>
        </button>
        <strong className="price">${slot.price}</strong>
        {slot.eligible ? (
          <button className={'btn review ' + (best ? 'primary' : '')} onClick={() => review(slot)}>
            Review <ArrowRight size={16} />
          </button>
        ) : (
          <button className="btn review reject" onClick={() => setShow(!show)} aria-expanded={show}>
            Details {show ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        )}
      </div>
      {show && (
        <div className="more">
          <div className="row">
            <span>
              {slot.id} · {lab.instrument}
            </span>
            <button className="plain link" onClick={() => go('/facilities/' + lab.id)}>
              Facility <ArrowUpRight size={14} />
            </button>
          </div>
          <Checks state={state} slot={slot} />
        </div>
      )}
    </article>
  )
}

function Receipt({ state }) {
  const { slot, ref, time, reconciled } = state.receipt
  const lab = labOf(state, slot)
  const rows = [
    ['Receipt', ref],
    ['Experiment', 'EXP-2048'],
    ['Facility', lab.name],
    ['Instrument', lab.instrument],
    ['Slot', slot.id],
    ['Session', day(slot) + ', 2027 · ' + range(slot) + ' UTC'],
    ['Training', slot.requires],
    ['Confirmed', 'Jun 14, 2027 · ' + time + ' UTC'],
    ['Total', '$' + slot.price],
  ]
  const download =
    'data:text/plain;charset=utf-8,' +
    encodeURIComponent(
      'LabRelay | Simulated booking receipt\n' +
        rows.map((r) => r.join('  ')).join('\n') +
        '\nSandbox only. No real reservation or charge.',
    )
  return (
    <section className="box receipt">
      <div className="row">
        <h2>
          <FileCheck2 className="teal" />
          Booking confirmed
        </h2>
        <a href={download} download={ref + '.txt'} className="btn">
          <Download size={16} />
          Receipt
        </a>
      </div>
      {reconciled && (
        <p className="note">
          Booking timed out. The lab verified the original reservation, so no second booking was made.
        </p>
      )}
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="muted">
        Simulated receipt only. Trigger a slot conflict to test automatic recovery.
      </p>
    </section>
  )
}

function Candidates({ state, open, go, filter, setFilter, act }) {
  const { slots, receipt, faults, notice } = state
  const eligible = slots.filter((s) => s.eligible)
  const groups = { All: slots, Eligible: eligible, Rejected: slots.filter((s) => !s.eligible) }
  if (receipt) return <Receipt state={state} />
  if (!faults.failure)
    return (
      <section className="box empty">
        <Microscope size={36} />
        <h2>Home instrument online</h2>
        <p>Simulate an instrument failure to find replacement slots across three labs.</p>
        <button className="btn primary" onClick={() => act({ type: 'fault', name: 'failure' })}>
          <Zap size={16} />
          Simulate instrument failure
        </button>
      </section>
    )
  return (
    <section className="candidates">
      {notice && (
        <div role="status" className="notice">
          <RefreshCw size={19} />
          <div>
            <b>{notice.title} · Search complete</b>
            <p>{notice.detail}</p>
          </div>
        </div>
      )}
      <div className="result-head row">
        <h2>Replacement slots</h2>
        <div className="filters">
          {Object.entries(groups).map(([key, group]) => (
            <button aria-pressed={filter === key} key={key} onClick={() => setFilter(key)}>
              {key}
              <span>{group.length}</span>
            </button>
          ))}
        </div>
      </div>
      {!eligible.length && (
        <div className="notice">
          <TriangleAlert size={19} />
          <div>
            <b>No eligible slots</b>
            <p>
              Check the rejection reasons, restore training or{' '}
              <button className="plain link" onClick={() => open('edit')}>
                edit the experiment
              </button>
              .
            </p>
          </div>
        </div>
      )}
      <div className="slot-list">
        {groups[filter].map((slot) => (
          <Slot key={slot.id} {...{ slot, state, go }} best={slot === eligible[0]} review={open} />
        ))}
        {filter === 'Rejected' && !groups.Rejected.length && (
          <div className="box empty">
            <h2>No rejected slots</h2>
          </div>
        )}
      </div>
      <div className="footnote">
        <ShieldCheck size={15} />
        Rule-based checks · Sorted by eligibility, then earliest start · Times in UTC
      </div>
    </section>
  )
}

function Facilities({ state, path, go }) {
  const lab = state.labs.find((l) => path === '/facilities/' + l.id)
  if (lab)
    return (
      <>
        <button className="plain link back" onClick={() => go('/facilities')}>
          <ArrowLeft size={16} />
          All facilities
        </button>
        <section className="box lab-detail">
          <div className="facility-name">
            <LabLogo id={lab.id} />
            <div>
              <h1>{lab.name}</h1>
              <p>
                {lab.location} · {lab.instrument}
              </p>
            </div>
          </div>
          <h3>Facility policy</h3>
          <p>{lab.policy}</p>
          <div className="row">
            <h2>Slot catalog</h2>
            <a
              className="link"
              href={'/api/labs/' + lab.id + '/catalog'}
              target="_blank"
              rel="noreferrer"
            >
              Agent JSON <ArrowUpRight size={16} />
            </a>
          </div>
          {lab.slots.map((s) => (
            <div className="catalog-row" key={s.id}>
              <b>{s.id}</b>
              <span>
                {day(s)} · {range(s)} UTC
              </span>
              <span>{s.requires} required</span>
              <b>${s.price}</b>
              <span className={'tag ' + (s.status === 'available' ? 'green' : 'neutral')}>
                {s.status}
              </span>
            </div>
          ))}
          <button className="btn primary" onClick={() => go('/')}>
            Recovery console <ArrowRight size={16} />
          </button>
        </section>
      </>
    )
  return (
    <>
      <div className="page-heading">
        <h1>Facilities</h1>
        <p>Three independent lab agents publish their own slots, prices and training rules.</p>
      </div>
      <div className="facility-list">
        {state.labs.map((lab) => (
          <section className="box facility" key={lab.id}>
            <LabLogo id={lab.id} />
            <h2>{lab.name}</h2>
            <span className="muted">
              <MapPin size={15} /> {lab.location}
            </span>
            <h3>{lab.instrument}</h3>
            <p>{lab.policy}</p>
            <div className="row">
              <b>{lab.slots.filter((x) => x.status === 'available').length} open slots</b>
              <button className="plain link" onClick={() => go('/facilities/' + lab.id)}>
                View facility <ArrowRight size={16} />
              </button>
            </div>
          </section>
        ))}
      </div>
    </>
  )
}

function Dialog({ modal, state, close, act, busy }) {
  const ref = useRef(null)
  useEffect(() => {
    const node = ref.current
    node.showModal()
    return () => node.close()
  }, [])
  const e = state.experiment
  const slot = modal.id ? modal : null
  const lab = slot && labOf(state, slot)
  function save(ev) {
    ev.preventDefault()
    const fields = new FormData(ev.currentTarget)
    act({
      type: 'edit',
      experiment: {
        budget: +fields.get('budget'),
        duration: +fields.get('duration'),
        deadline: fields.get('deadline'),
      },
    })
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialogtitle"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        <div className="row">
          <h2 id="dialogtitle">
            {slot
              ? 'Review booking'
              : { guide: 'How LabRelay works', reset: 'Reset demo?', edit: 'Edit experiment' }[modal]}
          </h2>
          <button className="plain" aria-label="Close" onClick={close}>
            <X size={21} />
          </button>
        </div>
        {slot && (
          <>
            <div className="facility-name">
              <LabLogo id={lab.id} />
              <div>
                <h3>{lab.name}</h3>
                <p>
                  {lab.instrument} · {slot.id}
                </p>
              </div>
            </div>
            <div className="row booking-time">
              <span>
                {day(slot)}, 2027 · {range(slot)} UTC
              </span>
              <b>${slot.price}</b>
            </div>
            <h3 className="verified">
              <ShieldCheck size={17} />
              All eligibility checks passed
            </h3>
            <Checks state={state} slot={slot} />
            <p className="muted">
              Approval applies only to this slot. This sandbox uses simulated data and makes no real
              charges.
            </p>
            {(state.faults.timeout || state.faults.conflict) && (
              <p className="note">
                A {state.faults.conflict ? 'slot conflict' : 'booking timeout'} will be simulated on
                approval.
              </p>
            )}
            <div className="actions">
              <button className="btn" onClick={close}>
                Cancel
              </button>
              <button
                className="btn primary"
                disabled={busy}
                onClick={() => act({ type: 'approve', id: slot.id, approved: true })}
              >
                {busy ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />}Approve &amp;
                book · ${slot.price}
              </button>
            </div>
          </>
        )}
        {modal === 'edit' && (
          <form onSubmit={save}>
            <p>EXP-2048 · Fluorescence microscopy</p>
            <label>
              Maximum budget (USD)
              <input type="number" name="budget" min="1" max="9999" defaultValue={e.budget} required />
            </label>
            <label>
              Deadline (UTC)
              <input
                type="datetime-local"
                name="deadline"
                min="2027-06-14T09:00"
                max="2027-06-30T23:59"
                defaultValue={e.deadline}
                required
              />
            </label>
            <label>
              Minimum duration (hours)
              <input type="number" min="1" max="4" name="duration" defaultValue={e.duration} required />
            </label>
            <p className="muted">
              Credentials on file · {state.credentials.join(', ')}. Change FL-1 eligibility in the fault
              simulator.
            </p>
            <div className="actions">
              <button type="button" className="btn" onClick={close}>
                Cancel
              </button>
              <button className="btn primary">Save changes</button>
            </div>
          </form>
        )}
        {modal === 'reset' && (
          <>
            <p>
              This clears all simulated bookings, faults, experiment edits and activity. The home
              instrument will be online.
            </p>
            <div className="actions">
              <button className="btn" onClick={close}>
                Cancel
              </button>
              <button className="btn primary" onClick={() => act({ type: 'reset' })}>
                Reset demo
              </button>
            </div>
          </>
        )}
        {modal === 'guide' && (
          <div className="guide">
            <p>
              LabRelay is a sandbox for the Open Agentic Web Challenge. All facilities, credentials,
              times and bookings are simulated. The clock starts on June 14, 2027 UTC.
            </p>
            <h3>1. Find a replacement</h3>
            <p>
              The demo starts with a failed instrument. LabRelay checks three catalogs for availability,
              budget, deadline, minimum duration and training using fixed rules. The earliest eligible
              slot is the best match.
            </p>
            <h3>2. Review and approve</h3>
            <p>
              Open a slot to see every check. Only your approval can book it. Each price covers the full
              listed session.
            </p>
            <h3>3. Test recovery</h3>
            <p>
              Trigger a conflict after booking to take the confirmed slot. LabRelay repeats the search
              and waits for fresh approval. You can also simulate a lost booking response or revoke FL-1
              training.
            </p>
            <button className="btn primary" onClick={close}>
              Got it
            </button>
          </div>
        )}
      </div>
    </dialog>
  )
}

async function api(action) {
  const response = await fetch(
    action ? '/api/action' : '/api/state',
    action
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action) }
      : {},
  )
  return response.json()
}
function App() {
  const [state, setState] = useState(null)
  const [error, setError] = useState('')
  const [path, setPath] = useState(location.pathname)
  const [busy, setBusy] = useState(false)
  const [modal, open] = useState(null)
  const [filter, setFilter] = useState('All')
  useEffect(() => {
    api()
      .then(setState)
      .catch(() => setError('Unable to load the sandbox.'))
    const pop = () => {
      setPath(location.pathname)
      open(null)
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
  function go(url) {
    history.pushState(null, '', url)
    setPath(url)
    window.scrollTo(0, 0)
  }
  async function act(action) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const [result] = await Promise.all([
        api({ ...action, version: state.version }),
        new Promise((resolve) => setTimeout(resolve, action.type === 'approve' ? 480 : 160)),
      ])
      if (result.error) setError(result.error)
      if (result.state || !result.error) setState(result.state || result)
      setFilter('All')
      if (action.type === 'approve' || action.type === 'reset' || (state.receipt && !result.receipt)) {
        requestAnimationFrame(() => {
          if (innerWidth <= 910 && action.type !== 'reset')
            document.querySelector('.candidates,.receipt')?.scrollIntoView({ block: 'start' })
          else window.scrollTo(0, 0)
        })
      }
    } catch {
      setError('Connection lost. Reload to check the latest booking status.')
    } finally {
      open(null)
      setBusy(false)
    }
  }
  if (!state)
    return (
      <div className="loading">
        {error || 'Connecting to labs…'}{' '}
        {error && <button onClick={() => location.reload()}>Reload</button>}
      </div>
    )
  const props = { state, go, open, act, filter, setFilter }
  return (
    <>
      <Header {...{ path, go, open }} />
      <main className="wrap" aria-busy={busy} inert={busy}>
        {error && (
          <div role="alert" className="notice row">
            {error}
            <button className="plain" onClick={() => setError('')}>
              <X size={16} />
            </button>
          </div>
        )}
        {path.startsWith('/facilities') ? (
          <Facilities {...{ path, state, go }} />
        ) : path === '/activity' ? (
          <>
            <div className="page-heading">
              <h1>Activity log</h1>
              <p>Searches, rule checks, approvals and booking events for EXP-2048.</p>
            </div>
            <Timeline events={state.events} go={go} all />
          </>
        ) : (
          <>
            <div className="page-heading row">
              <div>
                <h1>Recovery console</h1>
                <p>Your instrument failed. Your experiment doesn't have to.</p>
              </div>
              <button className="plain connected" onClick={() => go('/facilities')}>
                <i />3 labs connected
              </button>
            </div>
            <div className="layout">
              <div className="left">
                <Experiment {...props} />
                <Candidates {...props} />
              </div>
              <aside>
                <Simulator {...props} />
                <Timeline events={state.events} go={go} />
              </aside>
            </div>
          </>
        )}
      </main>
      <footer className="wrap">
        <span>
          <FlaskConical size={15} />
          Sandbox demo · Simulated data only
        </span>
        <span>Open Agentic Web Challenge</span>
      </footer>
      {modal && <Dialog {...{ modal, state, busy, act }} close={() => !busy && open(null)} />}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
