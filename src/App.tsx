import { useMemo } from 'react'
import './App.css'
import dayjs from 'dayjs'
import { create } from 'zustand'

type Node = { id: string; label: string; tempC: number; pressurePsi: number; flowLpm: number }

type Store = {
  t: number
  nodes: Node[]
  tick: () => void
}

function clamp(n: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, n)) }
function jitter(n: number, amt: number) { return n + (Math.random() * 2 - 1) * amt }

const useStore = create<Store>((set, get) => ({
  t: Date.now(),
  nodes: [
    { id: 'cdu', label: 'CDU', tempC: 26.5, pressurePsi: 42, flowLpm: 240 },
    { id: 'manifold', label: 'Manifold', tempC: 27.2, pressurePsi: 38, flowLpm: 210 },
    { id: 'row', label: 'Row Supply', tempC: 28.1, pressurePsi: 34, flowLpm: 190 },
    { id: 'rack', label: 'Rack Loop', tempC: 31.6, pressurePsi: 28, flowLpm: 120 },
    { id: 'node', label: 'GPU Node', tempC: 38.4, pressurePsi: 22, flowLpm: 28 },
    { id: 'return', label: 'Return', tempC: 33.0, pressurePsi: 18, flowLpm: 180 },
  ],
  tick: () => {
    const { nodes } = get()
    const hot = Math.random() < 0.02
    const next = nodes.map((n, i) => {
      const heat = hot && n.id === 'node' ? 8 : 0
      const t = clamp(jitter(n.tempC, 0.35) + (i * 0.12) + heat * 0.15, 20, 65)
      const p = clamp(jitter(n.pressurePsi, 0.9) - (i * 0.8), 10, 55)
      const f = clamp(jitter(n.flowLpm, 3.2) - (hot ? 2 : 0), 10, 260)
      return { ...n, tempC: t, pressurePsi: p, flowLpm: f }
    })
    set({ nodes: next, t: Date.now() })
  }
}))

function ColorTemp(t: number) {
  if (t >= 45) return '#fb7185'
  if (t >= 36) return '#fbbf24'
  return '#38bdf8'
}

export default function App() {
  const nodes = useStore(s => s.nodes)
  const t = useStore(s => s.t)
  const tick = useStore(s => s.tick)

  // Simple auto tick
  useMemo(() => {
    const h = window.setInterval(tick, 1000)
    return () => window.clearInterval(h)
  }, [tick])

  const edges = [
    ['cdu', 'manifold'],
    ['manifold', 'row'],
    ['row', 'rack'],
    ['rack', 'node'],
    ['node', 'return'],
    ['return', 'cdu'],
  ] as const

  const pos: Record<string, { x: number; y: number }> = {
    cdu: { x: 90, y: 120 },
    manifold: { x: 290, y: 70 },
    row: { x: 520, y: 90 },
    rack: { x: 690, y: 200 },
    node: { x: 540, y: 320 },
    return: { x: 270, y: 330 },
  }

  // (reserved) map by id when adding interactive selection

  return (
    <div className="page">
      <header className="topbar">
        <div>
          <div className="title">Liquid Cooling Loop Visualizer</div>
          <div className="subtitle">Demo: pressures, temps, flow + threshold highlighting</div>
        </div>
        <div className="right">
          <div className="pill">Updated: <b>{dayjs(t).format('HH:mm:ss')}</b></div>
          <button className="btn" onClick={tick}>Step</button>
        </div>
      </header>

      <main className="wrap">
        <section className="panel">
          <svg viewBox="0 0 820 430" width="100%" height="100%">
            <defs>
              <marker id="arrow" markerWidth="10" markerHeight="10" refX="10" refY="5" orient="auto">
                <path d="M0,0 L10,5 L0,10 Z" fill="#9fb0d0" />
              </marker>
            </defs>

            {edges.map(([a, b]) => (
              <line
                key={`${a}-${b}`}
                x1={pos[a].x}
                y1={pos[a].y}
                x2={pos[b].x}
                y2={pos[b].y}
                stroke="#223055"
                strokeWidth={10}
                markerEnd="url(#arrow)"
              />
            ))}

            {nodes.map(n => {
              const p = pos[n.id]
              const c = ColorTemp(n.tempC)
              return (
                <g key={n.id} transform={`translate(${p.x},${p.y})`}>
                  <circle r={38} fill="#0b1220" stroke={c} strokeWidth={4} />
                  <text y={-50} textAnchor="middle" fill="#e6eefc" fontSize={14} fontWeight={700}>{n.label}</text>
                  <text y={4} textAnchor="middle" fill="#e6eefc" fontSize={14}>{n.tempC.toFixed(1)}°C</text>
                  <text y={22} textAnchor="middle" fill="#9fb0d0" fontSize={12}>{n.pressurePsi.toFixed(0)} psi • {n.flowLpm.toFixed(0)} lpm</text>
                </g>
              )
            })}
          </svg>

          <div className="note">
            Portfolio demo with synthetic signals. In production: alarms, diffs, per-rack loops, and maintenance annotations.
          </div>
        </section>

        <section className="panel">
          <div className="panelTitle">Readouts</div>
          <table className="table">
            <thead><tr><th>Stage</th><th>Temp</th><th>Pressure</th><th>Flow</th><th>Status</th></tr></thead>
            <tbody>
              {nodes.map(n => {
                const status = n.tempC >= 45 ? 'ALERT' : n.tempC >= 36 ? 'WARN' : 'OK'
                return (
                  <tr key={n.id}>
                    <td>{n.label}</td>
                    <td>{n.tempC.toFixed(1)}°C</td>
                    <td>{n.pressurePsi.toFixed(0)} psi</td>
                    <td>{n.flowLpm.toFixed(0)} lpm</td>
                    <td><span className={`badge ${status.toLowerCase()}`}>{status}</span></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  )
}
