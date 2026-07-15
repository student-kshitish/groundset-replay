import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { nodes, edges, edgeKey, edgesWithin, nodeById } from '../engine/graph.js'
import { inr } from '../engine/pipeline.js'

// The page centerpiece: a fixed-layout SVG DAG in five columns —
//   evidence(3) → fields(6) → rules(4) → decision(1) → guarantees(5)
// Edges are derivations (and, in the last column, attestations). Clicking any
// node highlights its full lineage and opens the ExplainDrawer; the guarantees
// let you ask "what proves this?" — clicking Ethical lights the whole graph.
//
// Everything derives from graph.js, so the SVG and the drawer can't drift.

const VB_W = 1300
const VB_H = 420
const TOP = 40 // headroom for column headers
const BOT = 16
const PAD = 8 // slack around each node so hover-lift/shadow isn't clipped

// Column geometry: box size + centre x. Ethical overrides its own size below.
const GEO = {
  evidence: { w: 128, h: 54, cx: 86 },
  field: { w: 152, h: 48, cx: 332 },
  rule: { w: 152, h: 52, cx: 610 },
  decision: { w: 182, h: 78, cx: 880 },
  guarantee: { w: 134, h: 44, cx: 1196 },
}

// Edge colours — restrained, never neon.
const C = {
  gray: '#aeb4bd',
  accent: '#24466e',
  passRest: '#83b79c',
  failRest: '#d6a09b',
  passLit: '#2f8f5b',
  failLit: '#c0392b',
}

function layout() {
  const cols = { evidence: [], field: [], rule: [], decision: [], guarantee: [] }
  for (const n of nodes) cols[n.type].push(n)
  const usable = VB_H - TOP - BOT
  const pos = {}
  for (const type of Object.keys(cols)) {
    const list = cols[type]
    list.forEach((n, i) => {
      const g = GEO[type]
      const w = n.id === 'ethical' ? 152 : g.w
      const h = n.id === 'ethical' ? 54 : g.h
      const cy = TOP + (usable * (i + 1)) / (list.length + 1)
      pos[n.id] = {
        cx: g.cx,
        cy,
        w,
        h,
        x: g.cx - w / 2,
        y: cy - h / 2,
        left: g.cx - w / 2,
        right: g.cx + w / 2,
      }
    })
  }
  return pos
}

const POS = layout()

function edgePath(e) {
  const a = POS[e.from]
  const b = POS[e.to]
  const sx = a.right
  const sy = a.cy
  const tx = b.left
  const ty = b.cy
  const dx = Math.max(28, (tx - sx) / 2)
  return `M ${sx} ${sy} C ${sx + dx} ${sy}, ${tx - dx} ${ty}, ${tx} ${ty}`
}

const COLUMNS = [
  ['Evidence', 'evidence'],
  ['Fields', 'field'],
  ['Rules', 'rule'],
  ['Decision', 'decision'],
  ['Guarantees', 'guarantee'],
]

export default function ProvenanceGraph({
  fields,
  ruleResults,
  decision,
  selectedId,
  lineage,
  onSelect,
}) {
  const reduce = useReducedMotion()
  const [hovered, setHovered] = useState(null)

  const active = lineage.size > 0
  const litEdges = edgesWithin(lineage)
  const fieldVal = Object.fromEntries(fields.map((f) => [f.id, f]))
  const rulePass = Object.fromEntries(ruleResults.map((r) => [r.id, r.passed]))

  const nodeOpacity = (id) => {
    if (active) return lineage.has(id) ? 1 : 0.3
    if (hovered) return id === hovered ? 1 : 0.4
    return 1
  }

  function edgeStyle(e, lit) {
    const intoRule = nodeById[e.to]?.type === 'rule'
    const pass = rulePass[e.to]
    let stroke = C.gray
    if (intoRule) stroke = lit ? (pass ? C.passLit : C.failLit) : pass ? C.passRest : C.failRest
    else if (lit) stroke = C.accent
    const opacity = active ? (lit ? 1 : 0.12) : intoRule ? 0.6 : 0.42
    const width = lit ? 2 : 1.3
    return { stroke, opacity, width }
  }

  // Draw lit edges last so they sit above the dimmed ones.
  const ordered = [...edges].sort(
    (a, b) => (litEdges.has(edgeKey(a)) ? 1 : 0) - (litEdges.has(edgeKey(b)) ? 1 : 0),
  )

  return (
    <section id="graph" className="rounded-lg border border-line bg-paper-2/60">
      <div className="flex items-baseline justify-between border-b border-line px-4 py-2.5">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] text-ink-faint">04</span>
          <h2 className="text-[15px] font-semibold text-ink">
            Provenance & guarantees
          </h2>
        </div>
        <span className="text-[11px] text-ink-faint">
          {active
            ? 'Lineage highlighted — click empty space to clear'
            : 'Click any node to trace what proves it'}
        </span>
      </div>

      <div className="px-2 pt-2 pb-1">
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="w-full h-auto"
          role="img"
          aria-label="Provenance directed acyclic graph, ending in five guarantees"
          onClick={() => onSelect(null)}
        >
          {/* Column headers + hairline rules */}
          {COLUMNS.map(([label, type]) => {
            const cx = GEO[type].cx
            const hw = GEO[type].w / 2 + 12
            return (
              <g key={type}>
                <line
                  x1={cx - hw}
                  y1={26}
                  x2={cx + hw}
                  y2={26}
                  stroke="#c7ccd4"
                  strokeWidth={1}
                />
                <text
                  x={cx}
                  y={20}
                  textAnchor="middle"
                  className="fill-ink-faint"
                  style={{ fontSize: 10, letterSpacing: 1.2, fontWeight: 600 }}
                >
                  {label.toUpperCase()}
                </text>
              </g>
            )
          })}

          {/* Edges */}
          <g>
            {ordered.map((e) => {
              const key = edgeKey(e)
              const lit = active && litEdges.has(key)
              const st = edgeStyle(e, lit)
              const d = edgePath(e)
              if (lit && !reduce) {
                return (
                  <motion.path
                    key={`${key}-${selectedId}`}
                    d={d}
                    fill="none"
                    stroke={st.stroke}
                    strokeWidth={st.width}
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: st.opacity }}
                    transition={{ duration: 0.5, ease: 'easeInOut' }}
                  />
                )
              }
              return (
                <path
                  key={key}
                  d={d}
                  fill="none"
                  stroke={st.stroke}
                  strokeWidth={st.width}
                  strokeLinecap="round"
                  opacity={st.opacity}
                  style={{ transition: 'opacity .25s, stroke .25s, stroke-width .25s' }}
                />
              )
            })}
          </g>

          {/* Nodes */}
          {nodes.map((n) => {
            const p = POS[n.id]
            return (
              <foreignObject
                key={n.id}
                x={p.x - PAD}
                y={p.y - PAD}
                width={p.w + PAD * 2}
                height={p.h + PAD * 2}
                style={{ overflow: 'visible' }}
              >
                <div className="flex h-full w-full items-center justify-center">
                  <motion.div
                    style={{ width: p.w, height: p.h }}
                    animate={{ opacity: nodeOpacity(n.id) }}
                    transition={{ duration: 0.25 }}
                    whileHover={reduce ? undefined : { y: -3 }}
                    onHoverStart={() => setHovered(n.id)}
                    onHoverEnd={() => setHovered((h) => (h === n.id ? null : h))}
                    onClick={(ev) => {
                      ev.stopPropagation()
                      onSelect(n.id)
                    }}
                    className="cursor-pointer"
                  >
                    <NodeCard
                      node={n}
                      selected={selectedId === n.id}
                      inLineage={active && lineage.has(n.id)}
                      fieldVal={fieldVal[n.id]}
                      rulePass={rulePass[n.id]}
                      decision={decision}
                    />
                  </motion.div>
                </div>
              </foreignObject>
            )
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2 text-[11px] text-ink-faint">
        <LegendSwatch color={C.gray} label="derivation" />
        <LegendSwatch color={C.passLit} label="feeds a passing rule" />
        <LegendSwatch color={C.failLit} label="feeds a failing rule" />
        <LegendSwatch color={C.accent} label="selected lineage" />
        <span className="ml-auto">
          Guarantees are attested by the pipeline. Ethical is produced only by
          the four to its left — remove one and it collapses.
        </span>
      </div>
    </section>
  )
}

function LegendSwatch({ color, label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block h-0.5 w-5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Node shapes, one per type.
function NodeCard({ node, selected, inLineage, fieldVal, rulePass, decision }) {
  const ring = selected
    ? 'ring-2 ring-accent'
    : inLineage
      ? 'ring-1 ring-accent/40'
      : ''
  const lift = 'shadow-[0_1px_2px_rgba(16,32,58,0.06)]'

  if (node.type === 'evidence') {
    return (
      <div
        className={`relative h-full w-full rounded-md border border-line-strong bg-white px-2.5 py-1.5 flex flex-col justify-center ${lift} ${ring}`}
      >
        {/* folded-corner glyph */}
        <span
          className="absolute right-0 top-0"
          style={{
            width: 0,
            height: 0,
            borderLeft: '11px solid transparent',
            borderTop: '11px solid #dfe2e7',
          }}
        />
        <span
          className="absolute"
          style={{ right: 0, top: 0, width: 11, height: 1, background: '#c7ccd4' }}
        />
        <span className="font-mono text-[10px] text-accent">{node.id}</span>
        <span className="text-[11px] leading-tight text-ink">{node.title}</span>
      </div>
    )
  }

  if (node.type === 'field') {
    const val =
      fieldVal &&
      (fieldVal.type === 'currency' ? inr(fieldVal.value) : String(fieldVal.value))
    return (
      <div
        className={`h-full w-full rounded-full border border-line-strong bg-white px-3 flex flex-col justify-center ${lift} ${ring}`}
      >
        <span className="text-[9px] uppercase tracking-wide leading-none text-ink-faint">
          {node.title}
        </span>
        <span className="font-mono text-[13px] leading-tight text-ink truncate">
          {val}
        </span>
      </div>
    )
  }

  if (node.type === 'rule') {
    const pass = rulePass
    return (
      <div
        className={`h-full w-full rounded-md border px-2.5 py-1.5 flex flex-col justify-center ${lift} ${ring} ${
          pass ? 'border-pass/50 bg-pass-bg' : 'border-fail/50 bg-fail-bg'
        }`}
        style={{ transition: 'background-color .25s, border-color .25s' }}
      >
        <div className="flex items-center gap-1.5">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ background: pass ? '#2f8f5b' : '#c0392b' }}
          />
          <span className="text-[11px] font-semibold leading-tight text-ink">
            {node.title}
          </span>
        </div>
        <span
          className={`mt-0.5 pl-3.5 font-mono text-[10px] font-semibold ${
            pass ? 'text-pass' : 'text-fail'
          }`}
        >
          {pass ? 'PASS' : 'FAIL'}
        </span>
      </div>
    )
  }

  if (node.type === 'decision') {
    const status = decision.status
    const tone =
      status === 'approve'
        ? 'border-pass/60 bg-pass-bg'
        : status === 'decline'
          ? 'border-fail/60 bg-fail-bg'
          : 'border-accent/50 bg-[#e7ebf1]'
    return (
      <div
        className={`h-full w-full rounded-lg border-2 px-3 py-2 flex flex-col justify-center ${lift} ${tone} ${ring}`}
        style={{ transition: 'background-color .25s, border-color .25s' }}
      >
        <span className="text-[9px] font-semibold uppercase tracking-wider text-ink-soft">
          Decision
        </span>
        <span className="mt-0.5 text-[12px] font-semibold leading-snug text-ink line-clamp-2">
          {decision.outcome}
        </span>
      </div>
    )
  }

  // guarantee — outlined chip; Ethical is emphasised.
  const isEthical = node.id === 'ethical'
  return (
    <div
      className={`h-full w-full rounded-full flex items-center justify-center px-2 ${lift} ${ring} ${
        isEthical
          ? 'border-2 border-accent/70 bg-white'
          : 'border border-line-strong bg-paper-2'
      }`}
    >
      <span
        className={`uppercase tracking-[0.12em] ${
          isEthical
            ? 'text-[12px] font-bold text-accent'
            : 'text-[11px] font-semibold text-ink'
        }`}
      >
        {node.title}
      </span>
    </div>
  )
}
