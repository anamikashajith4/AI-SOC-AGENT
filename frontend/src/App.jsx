import { useEffect, useReducer, useState } from 'react'
import './App.css'

/* ===== CONFIG ===== */
const WS_URL = 'ws://127.0.0.1:8000/ws/logs'   // your FastAPI websocket
const BUCKET_MS = 10000                          // chart interval: 10 seconds
const MAX_ALERTS = 80

/* ===== tiny helpers ===== */
const store = {
  get(k) { try { return localStorage.getItem(k) } catch { return null } },
  set(k, v) { try { localStorage.setItem(k, v) } catch { /* ignore */ } },
}
const session = {
  get(k) { try { return sessionStorage.getItem(k) } catch { return null } },
  set(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v) } catch { /* ignore */ } },
}
const getAdmins = () => { try { return JSON.parse(store.get('soc_admins') || '[]') } catch { return [] } }
const hash = async (s) => {
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')
  } catch { return btoa(s) }
}

/* ===== turn the Isolation Forest score into severity / confidence =====
   Measured on your simulator: attacks score below -0.15, normal traffic mostly above 0.05 */
const severityOf = (score) =>
  score <= -0.22 ? 'critical' : score <= -0.15 ? 'high' : score <= -0.05 ? 'medium' : 'low'
const confidenceOf = (score) => Math.max(50, Math.min(99, Math.round(50 + Math.abs(score) * 180)))
const prefixOf = (ip) => ip.split('.').slice(0, 2).join('.') + '.x.x'
const ACTIONS = { critical: 'Isolated source', high: 'Blocked source IP' }

/* ===== state for the live feed ===== */
const initialFeed = {
  paused: false, nextId: 1, nextInc: 101,
  stats: { processed: 0, flagged: 0, critical: 0, caught: 0, missed: 0, actions: 0 },
  buckets: Array(12).fill(0), bySrc: {}, alerts: [], incidents: [], agentLog: [], lastInc: {},
}

function feedReducer(state, action) {
  switch (action.type) {
    case 'LOG': {
      const log = action.log
      const stats = { ...state.stats, processed: state.stats.processed + 1 }
      if (log.is_attack_injected) { if (log.ai_flagged) stats.caught++; else stats.missed++ }
      if (!log.ai_flagged) return { ...state, stats }

      const sev = severityOf(log.anomaly_score)
      stats.flagged++
      if (sev === 'critical') stats.critical++
      const msg = `${log.protocol_type}/${log.service} flag=${log.flag} · out ${log.src_bytes}B · in ${log.dst_bytes}B`
        + (log.num_failed_logins > 0 ? ` · ${log.num_failed_logins} failed logins` : '')
      const alert = {
        id: state.nextId, time: log.timestamp, sev, src: log.src_ip, service: log.service,
        score: log.anomaly_score, sim: log.attack_type, msg,
      }
      const buckets = [...state.buckets]; buckets[11]++
      const pre = prefixOf(log.src_ip)
      const bySrc = { ...state.bySrc, [pre]: (state.bySrc[pre] || 0) + 1 }
      let { incidents, agentLog, lastInc, nextInc } = state

      if (sev === 'critical' || sev === 'high') {
        stats.actions++
        agentLog = [{
          id: alert.id, time: log.timestamp, sev,
          txt: `${ACTIONS[sev]} ${log.src_ip} — anomalous ${log.service} traffic`,
          conf: confidenceOf(log.anomaly_score),
        }, ...agentLog].slice(0, 30)
        const t = Date.parse(log.timestamp)
        if (!lastInc[pre] || t - lastInc[pre] > 15000) {   // one incident per source network per 15s
          incidents = [{
            id: 'INC-' + nextInc, t: `Suspicious ${log.service} activity from ${pre}`, sev, s: 'Open',
            pre, src: log.src_ip, service: log.service, proto: log.protocol_type, flag: log.flag,
            score: log.anomaly_score, conf: confidenceOf(log.anomaly_score), time: log.timestamp,
            failed: log.num_failed_logins, out: log.src_bytes, inn: log.dst_bytes, serr: log.serror_rate,
            count: 1, res: '', note: '', resolvedAt: null,
          }, ...incidents].slice(0, 15)
          lastInc = { ...lastInc, [pre]: t }
          nextInc++
        } else {                                            // same burst: add to the existing incident
          const idx = incidents.findIndex(i => i.pre === pre && i.s !== 'Resolved')
          if (idx >= 0) incidents = incidents.map((i, k) => k === idx ? { ...i, count: i.count + 1 } : i)
        }
      }
      return {
        ...state, stats, buckets, bySrc, incidents, agentLog, lastInc, nextInc,
        nextId: state.nextId + 1,
        alerts: state.paused ? state.alerts : [alert, ...state.alerts].slice(0, MAX_ALERTS),
      }
    }
    case 'TICK': return { ...state, buckets: [...state.buckets.slice(1), 0] }
    case 'PAUSE': return { ...state, paused: !state.paused }
    case 'CLEAR': return { ...state, alerts: [] }
    case 'RESOLVE': return { ...state, incidents: state.incidents.map(i => i.id === action.id ? { ...i, s: 'Resolved', res: action.res, note: action.note, resolvedAt: action.at } : i) }
    default: return state
  }
}

/* ===== plain-English explanation of an incident (built from the log's own values) ===== */
function explain(i) {
  const scan = ['S0', 'REJ', 'RSTR'].includes(i.flag)
  const big = i.out > 50000 || i.inn > 50000
  const why = []
  if (i.failed > 0) why.push(`${i.failed} failed login attempts in a single event — typical of someone guessing passwords.`)
  if (scan) why.push(`Connection status "${i.flag}" means connection attempts were rejected or never completed — typical of port scanning.`)
  if (big) why.push(`Very large data transfer (${i.out.toLocaleString()} bytes out, ${i.inn.toLocaleString()} bytes in) compared with normal traffic — possible data theft or traffic flood.`)
  if (i.serr >= 0.5) why.push(`High connection error rate (${Math.round(i.serr * 100)}%).`)
  if (!why.length) why.push('The combination of values is statistically unusual compared with normal traffic, but no clear attack pattern matched. This may be a false alarm.')
  let kind = 'Unusual traffic (possible false alarm)'
  let action = 'Check whether this host and service are expected. If the activity is legitimate, resolve it as a false positive.'
  if (i.failed > 0) { kind = 'Possible brute-force attack'; action = 'Block the source, check whether any login succeeded, and reset passwords for the targeted accounts.' }
  else if (big) { kind = 'Possible traffic spike / data exfiltration'; action = 'Inspect what data was transferred, and throttle or block the connection if it is not expected.' }
  else if (scan) { kind = 'Possible port scan'; action = 'Block the source IP at the firewall and review other connections from the same network.' }
  return { kind, why, action }
}

/* ===== small components ===== */
const Logo = ({ filled }) => (
  <svg viewBox="0 0 64 64" fill="none">
    <path d="M32 4 10 13v16c0 14 9 25 22 31 13-6 22-17 22-31V13L32 4Z"
      fill={filled ? 'var(--accent)' : 'none'} opacity={filled ? 0.15 : 1}
      stroke="var(--accent)" strokeWidth={filled ? 3 : 4} />
    {filled && <path d="m22 32 7 7 14-15" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
  </svg>
)
const Pill = ({ sev }) => <span className={'pill ' + sev}>{sev}</span>
const clock = (iso) => new Date(iso).toLocaleTimeString([], { hour12: false })

function Intro({ onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 2600); return () => clearTimeout(t) }, [onDone])
  return (
    <div id="intro" onClick={onDone}>
      <Logo filled />
      <h1>AI SOC Agent</h1><p>Autonomous security monitoring</p>
      <div className="bar"><i></i></div>
    </div>
  )
}

function Auth({ onLogin }) {
  const [mode, setMode] = useState(getAdmins().length ? 'in' : 'up')
  const [u, setU] = useState(''); const [p, setP] = useState(''); const [c, setC] = useState('')
  const [err, setErr] = useState('')

  const submit = async () => {
    const user = u.trim(), list = getAdmins()
    if (!user || !p) return setErr('Enter username and password.')
    const h = await hash(p)
    if (mode === 'in') {
      if (!list.find(a => a.u === user && a.h === h)) return setErr('Invalid username or password.')
    } else {
      if (p.length < 6) return setErr('Password must be at least 6 characters.')
      if (p !== c) return setErr('Passwords do not match.')
      if (list.find(a => a.u === user)) return setErr('Username already exists.')
      store.set('soc_admins', JSON.stringify([...list, { u: user, h }]))
    }
    onLogin(user)
  }
  const switchMode = (m) => { setMode(m); setErr('') }

  return (
    <div id="auth">
      <div className="card">
        <div className="brand" style={{ padding: 0 }}><Logo />AI SOC Agent</div>
        <div className="tabs">
          <button className={mode === 'in' ? 'on' : ''} onClick={() => switchMode('in')}>Sign in</button>
          <button className={mode === 'up' ? 'on' : ''} onClick={() => switchMode('up')}>Create admin</button>
        </div>
        <label>Username</label>
        <input value={u} onChange={e => setU(e.target.value)} autoComplete="username" />
        <label>Password</label>
        <input type="password" value={p} onChange={e => setP(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} autoComplete="current-password" />
        {mode === 'up' && (<><label>Confirm password</label>
          <input type="password" value={c} onChange={e => setC(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} autoComplete="new-password" /></>)}
        <div className="err">{err}</div>
        <button className="btn full" onClick={submit}>{mode === 'in' ? 'Sign in' : 'Create admin'}</button>
        <div className="note">Demo auth: accounts are stored only in this browser. Connect to your backend for real authentication.</div>
      </div>
    </div>
  )
}

/* ===== views ===== */
function Overview({ feed, conn }) {
  const { stats, buckets, bySrc, incidents } = feed
  const max = Math.max(4, ...buckets)
  const attacks = stats.caught + stats.missed
  const cards = [
    ['Logs processed', stats.processed], ['AI flagged', stats.flagged], ['Critical', stats.critical],
    ['Open incidents', incidents.filter(i => i.s !== 'Resolved').length], ['Agent actions', stats.actions],
    ['Attacks caught', attacks ? `${stats.caught}/${attacks}` : '—'],
  ]
  return (
    <section>
      <div className="top"><h2>Overview</h2><LiveTag conn={conn} /></div>
      <div className="grid">{cards.map(([label, v]) => <div className="card stat" key={label}><b>{v}</b><span>{label}</span></div>)}</div>
      <div className="two">
        <div className="card"><b>Flagged logs per 10s</b> <small style={{ color: 'var(--muted)' }}>(last 2 minutes)</small>
          <svg viewBox="0 0 400 170" width="100%" style={{ marginTop: 10 }}>
            {[0, 0.5, 1].map(f => {
              const y = 130 - f * 110
              return (<g key={f}>
                <line x1="30" x2="395" y1={y} y2={y} stroke="var(--line)" strokeWidth="1" />
                <text x="24" y={y + 4} textAnchor="end" fontSize="10" fill="var(--muted)">{Math.round(f * max)}</text>
              </g>)
            })}
            {buckets.map((v, i) => {
              const h = Math.max(v / max * 110, 2)
              const x = 36 + i * 30
              return (<g key={i}>
                <rect x={x} y={130 - h} width="20" height={h} rx="4" fill="var(--accent)" opacity={v === 0 ? 0.25 : i === 11 ? 1 : 0.7} />
                {v > 0 && <text x={x + 10} y={130 - h - 4} textAnchor="middle" fontSize="10" fill="var(--text)">{v}</text>}
              </g>)
            })}
            <text x="46" y="150" textAnchor="middle" fontSize="10" fill="var(--muted)">-2 min</text>
            <text x="212" y="150" textAnchor="middle" fontSize="10" fill="var(--muted)">-1 min</text>
            <text x="376" y="150" textAnchor="middle" fontSize="10" fill="var(--muted)">now</text>
          </svg></div>
        <div className="card"><b>Top source networks</b>
          <div className="rows" style={{ marginTop: 8 }}>
            {Object.entries(bySrc).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
            {!Object.keys(bySrc).length && <div className="empty">No flagged traffic yet</div>}
          </div></div>
      </div>
    </section>
  )
}

function LiveTag({ conn, paused }) {
  const label = paused ? 'Paused' : conn === 'live' ? 'Streaming' : conn === 'connecting' ? 'Connecting…' : 'Backend offline'
  const cls = paused ? 'paused' : conn === 'live' ? '' : conn === 'connecting' ? 'paused' : 'off'
  return <span className={'live ' + cls}><i></i><span>{label}</span></span>
}

function Alerts({ feed, dispatch, conn }) {
  const [sev, setSev] = useState('all')
  const rows = feed.alerts.filter(a => sev === 'all' || a.sev === sev)
  return (
    <section>
      <div className="top"><h2>Live Alerts</h2>
        <div className="tools">
          <LiveTag conn={conn} paused={feed.paused} />
          <select value={sev} onChange={e => setSev(e.target.value)}>
            <option value="all">All severities</option>
            <option>critical</option><option>high</option><option>medium</option><option>low</option>
          </select>
          <button onClick={() => dispatch({ type: 'PAUSE' })}>{feed.paused ? 'Resume' : 'Pause'}</button>
          <button onClick={() => dispatch({ type: 'CLEAR' })}>Clear</button>
        </div></div>
      <div className="card"><div id="logs">
        {rows.map(a => (
          <div className="log" key={a.id}>
            <small>{clock(a.time)}</small>
            <span><Pill sev={a.sev} /></span>
            <span><b className="src">[{a.src}]</b> {a.msg}{' '}
              <span className="sim">score {a.score}{a.sim ? ` · sim: ${a.sim}` : ' · sim: normal (false positive)'}</span></span>
          </div>))}
        {!rows.length && <div className="empty">No alerts yet — waiting for the AI agent to flag something…</div>}
      </div></div>
    </section>
  )
}

const RESOLUTIONS = ['Threat handled (blocked / contained)', 'False positive (normal activity)', 'Accepted risk (no action needed)']

function IncidentModal({ inc, onClose, onResolve }) {
  const [res, setRes] = useState(RESOLUTIONS[0])
  const [note, setNote] = useState('')
  const e = explain(inc)
  const open = inc.s !== 'Resolved'
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="card modal" onClick={ev => ev.stopPropagation()}>
        <div className="top" style={{ marginBottom: 8 }}><h2 style={{ fontSize: 18 }}>{inc.id} — {e.kind}</h2><Pill sev={inc.sev} /></div>
        <div className="rows">
          <div><span>Source</span><b>{inc.src}</b></div>
          <div><span>Service / protocol</span><b>{inc.service} / {inc.proto}</b></div>
          <div><span>First seen</span><b>{clock(inc.time)}</b></div>
          <div><span>Related alerts</span><b>{inc.count}</b></div>
          <div><span>AI anomaly score</span><b>{inc.score}</b></div>
          <div><span>AI confidence</span><b>{inc.conf}%</b></div>
        </div>
        <h4>Why the AI flagged it</h4>
        <ul>{e.why.map((w, k) => <li key={k}>{w}</li>)}</ul>
        <h4>Recommended action</h4>
        <p style={{ margin: 0 }}>{e.action}</p>
        {open ? (<>
          <label>Resolution</label>
          <select className="full-select" value={res} onChange={ev => setRes(ev.target.value)}>
            {RESOLUTIONS.map(r => <option key={r}>{r}</option>)}
          </select>
          <label>Note (optional)</label>
          <input value={note} onChange={ev => setNote(ev.target.value)} placeholder="What did you check or do?" />
          <div className="actions">
            <button className="btn ghost" onClick={onClose}>Cancel</button>
            <button className="btn" onClick={() => onResolve(res, note)}>Confirm resolve</button>
          </div>
        </>) : (<>
          <h4>Resolution</h4>
          <p style={{ margin: 0 }}>{inc.res}{inc.note ? ` — ${inc.note}` : ''}{inc.resolvedAt ? ` (${clock(inc.resolvedAt)})` : ''}</p>
          <div className="actions"><button className="btn ghost" onClick={onClose}>Close</button></div>
        </>)}
      </div>
    </div>
  )
}

function Incidents({ feed, dispatch }) {
  const [sel, setSel] = useState(null)
  const inc = feed.incidents.find(i => i.id === sel)
  return (
    <section>
      <div className="top"><h2>Incidents</h2></div>
      <div className="card wrap"><table>
        <thead><tr><th>ID</th><th>Title</th><th>Severity</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {feed.incidents.map(i => (
            <tr key={i.id}><td>{i.id}</td><td>{i.t}</td><td><Pill sev={i.sev} /></td><td>{i.s}</td>
              <td><button className="btn ghost" onClick={() => setSel(i.id)}>{i.s === 'Resolved' ? 'View' : 'Review'}</button></td></tr>))}
          {!feed.incidents.length && <tr><td colSpan="5" className="empty">No incidents yet</td></tr>}
        </tbody></table></div>
      {inc && <IncidentModal key={inc.id} inc={inc} onClose={() => setSel(null)}
        onResolve={(res, note) => { dispatch({ type: 'RESOLVE', id: inc.id, res, note, at: new Date().toISOString() }); setSel(null) }} />}
    </section>
  )
}

function Analyst({ feed }) {
  return (
    <section>
      <div className="top"><h2>AI Analyst</h2></div>
      <div className="card"><div className="feed">
        {feed.agentLog.map(a => (
          <div key={a.id}>
            <small style={{ color: 'var(--muted)' }}>{clock(a.time)}</small> <Pill sev={a.sev} />
            <div>{a.txt}</div>
            <small style={{ color: 'var(--muted)' }}>Confidence {a.conf}%</small>
            <div className="conf"><i style={{ width: a.conf + '%' }}></i></div>
          </div>))}
        {!feed.agentLog.length && <div style={{ color: 'var(--muted)' }}>Waiting for the agent to act…</div>}
      </div></div>
    </section>
  )
}

function Admins({ user }) {
  const [list, setList] = useState(getAdmins())
  const [nu, setNu] = useState(''); const [np, setNp] = useState(''); const [err, setErr] = useState('')
  const add = async () => {
    const name = nu.trim()
    if (!name || np.length < 6) return setErr('Username and a 6+ character password required.')
    if (list.find(a => a.u === name)) return setErr('Username already exists.')
    const next = [...list, { u: name, h: await hash(np) }]
    store.set('soc_admins', JSON.stringify(next)); setList(next); setNu(''); setNp(''); setErr('')
  }
  return (
    <section>
      <div className="top"><h2>Admins</h2></div>
      <div className="two">
        <div className="card"><b>Administrators</b>
          <div className="rows" style={{ marginTop: 8 }}>
            {list.map(a => <div key={a.u}><span>{a.u}</span>{a.u === user && <small style={{ color: 'var(--muted)' }}>you</small>}</div>)}
          </div></div>
        <div className="card"><b>Add admin</b>
          <label>Username</label><input value={nu} onChange={e => setNu(e.target.value)} />
          <label>Password</label><input type="password" value={np} onChange={e => setNp(e.target.value)} />
          <div className="err">{err}</div><button className="btn full" onClick={add}>Create admin</button></div>
      </div>
    </section>
  )
}

/* ===== dashboard: owns the WebSocket connection ===== */
const NAV = [['overview', 'Overview'], ['alerts', 'Live Alerts'], ['incidents', 'Incidents'], ['agent', 'AI Analyst'], ['admins', 'Admins']]

function Dashboard({ user, onLogout }) {
  const [view, setView] = useState('overview')
  const [feed, dispatch] = useReducer(feedReducer, initialFeed)
  const [conn, setConn] = useState('connecting')

  useEffect(() => {              // WebSocket with auto-reconnect
    let ws, retry, closed = false
    const connect = () => {
      setConn('connecting')
      ws = new WebSocket(WS_URL)
      ws.onopen = () => setConn('live')
      ws.onmessage = (e) => dispatch({ type: 'LOG', log: JSON.parse(e.data) })
      ws.onclose = () => { if (!closed) { setConn('offline'); retry = setTimeout(connect, 3000) } }
      ws.onerror = () => ws.close()
    }
    connect()
    return () => { closed = true; clearTimeout(retry); ws && ws.close() }
  }, [])

  useEffect(() => { const t = setInterval(() => dispatch({ type: 'TICK' }), BUCKET_MS); return () => clearInterval(t) }, [])

  return (
    <div id="app">
      <aside>
        <div className="brand"><Logo />SOC Agent</div>
        {NAV.map(([v, label]) => <button key={v} className={'nav' + (view === v ? ' on' : '')} onClick={() => setView(v)}>{label}</button>)}
        <div className="sp"></div>
        <button className="nav out" onClick={onLogout}>⎋ Log out</button>
      </aside>
      <main>
        {view === 'overview' && <Overview feed={feed} conn={conn} />}
        {view === 'alerts' && <Alerts feed={feed} dispatch={dispatch} conn={conn} />}
        {view === 'incidents' && <Incidents feed={feed} dispatch={dispatch} />}
        {view === 'agent' && <Analyst feed={feed} />}
        {view === 'admins' && <Admins user={user} />}
      </main>
    </div>
  )
}

/* ===== root ===== */
export default function App() {
  const [introDone, setIntroDone] = useState(false)
  const [user, setUser] = useState(session.get('soc_user'))
  const login = (u) => { session.set('soc_user', u); setUser(u) }
  const logout = () => { session.set('soc_user', null); setUser(null) }
  return (
    <>
      {!introDone && <Intro onDone={() => setIntroDone(true)} />}
      {introDone && (user ? <Dashboard user={user} onLogout={logout} /> : <Auth onLogin={login} />)}
    </>
  )
}