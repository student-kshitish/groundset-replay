// graph.js — the provenance DAG, derived once from the case + rules.
//
// Five columns:
//   evidence(3) → fields(6) → rules(4) → decision(1) → guarantees(5)
// Edges are derivations / attestations:
//   evidence  → field       (field.source)
//   field     → rule        (rule.consumes)
//   rule      → decision
//   evidence  → Traceable
//   rule      → Reasoned
//   decision  → Explainable, decision → Judgeable
//   {Traceable, Reasoned, Explainable, Judgeable} → Ethical
// Ethical has NO direct edge from the pipeline — it is produced only by the
// four guarantees to its left.
//
// This module is the single source of truth for both the SVG graph and the
// ExplainDrawer's lineage ("where it came from / what consumes it").

import { evidenceDocs, extractedFields } from '../data/case.js'
import { rules } from './rules.js'

const DECISION_ID = 'decision'

// The five guarantees. Each carries the plain-English blurb the drawer shows.
export const guarantees = [
  {
    id: 'traceable',
    title: 'Traceable',
    blurb:
      'Every value and step is recorded. The evidence documents produce an ordered, hashable trace, so you can reconstruct exactly how this decision was reached.',
  },
  {
    id: 'reasoned',
    title: 'Reasoned',
    blurb:
      'The outcome follows from explicit rules, not a black box. Each rule is a readable predicate with a manual citation.',
  },
  {
    id: 'explainable',
    title: 'Explainable',
    blurb:
      'The decision unfolds into plain-English lineage — what it consumed and why it routed the way it did — for any node in the graph.',
  },
  {
    id: 'judgeable',
    title: 'Judgeable',
    blurb:
      'The routed outcome is presented for human sign-off. Every failure routes to a person rather than inventing an answer.',
  },
  {
    id: 'ethical',
    title: 'Ethical',
    blurb:
      'Ethics here is not a policy statement — it is produced by the four properties to its left. Remove any one and it collapses.',
  },
]

const GUARANTEE_IDS = guarantees.map((g) => g.id)

// --- Nodes -----------------------------------------------------------------
export const nodes = [
  ...evidenceDocs.map((d) => ({
    id: d.id,
    type: 'evidence',
    col: 0,
    title: d.label,
    sub: d.id,
  })),
  ...extractedFields.map((f) => ({
    id: f.id,
    type: 'field',
    col: 1,
    title: f.label,
    sub: `${f.source} · ${f.sourceRef}`,
  })),
  ...rules.map((r) => ({
    id: r.id,
    type: 'rule',
    col: 2,
    title: `${r.id} ${r.label}`,
    sub: r.citation,
  })),
  { id: DECISION_ID, type: 'decision', col: 3, title: 'Decision', sub: 'Routed outcome' },
  ...guarantees.map((g) => ({
    id: g.id,
    type: 'guarantee',
    col: 4,
    title: g.title,
    blurb: g.blurb,
  })),
]

export const nodeById = Object.fromEntries(nodes.map((n) => [n.id, n]))

// --- Edges -----------------------------------------------------------------
export const edges = [
  // evidence → field
  ...extractedFields.map((f) => ({ from: f.source, to: f.id })),
  // field → rule
  ...rules.flatMap((r) => r.consumes.map((fieldId) => ({ from: fieldId, to: r.id }))),
  // rule → decision
  ...rules.map((r) => ({ from: r.id, to: DECISION_ID })),
  // pipeline → guarantees (attestations)
  ...evidenceDocs.map((d) => ({ from: d.id, to: 'traceable' })),
  ...rules.map((r) => ({ from: r.id, to: 'reasoned' })),
  { from: DECISION_ID, to: 'explainable' },
  { from: DECISION_ID, to: 'judgeable' },
  // the four guarantees → Ethical (Ethical is produced, never asserted)
  { from: 'traceable', to: 'ethical' },
  { from: 'reasoned', to: 'ethical' },
  { from: 'explainable', to: 'ethical' },
  { from: 'judgeable', to: 'ethical' },
]

export { GUARANTEE_IDS }

// --- Adjacency -------------------------------------------------------------
const childMap = new Map(nodes.map((n) => [n.id, []]))
const parentMap = new Map(nodes.map((n) => [n.id, []]))
for (const e of edges) {
  childMap.get(e.from).push(e.to)
  parentMap.get(e.to).push(e.from)
}

export const childrenOf = (id) => childMap.get(id) ?? []
export const parentsOf = (id) => parentMap.get(id) ?? []

// Walk a direction (childMap or parentMap) collecting all reachable ids.
function walk(id, map) {
  const seen = new Set()
  const stack = [...(map.get(id) ?? [])]
  while (stack.length) {
    const cur = stack.pop()
    if (seen.has(cur)) continue
    seen.add(cur)
    for (const next of map.get(cur) ?? []) stack.push(next)
  }
  return seen
}

// Full lineage of a node: itself + all ancestors + all descendants.
export function lineageOf(id) {
  if (!id) return new Set()
  const set = new Set([id])
  for (const a of walk(id, parentMap)) set.add(a)
  for (const d of walk(id, childMap)) set.add(d)
  return set
}

// Edges whose endpoints are both inside the lineage set (for highlighting).
export function edgesWithin(lineageSet) {
  const key = (e) => `${e.from}->${e.to}`
  return new Set(
    edges.filter((e) => lineageSet.has(e.from) && lineageSet.has(e.to)).map(key),
  )
}

export const edgeKey = (e) => `${e.from}->${e.to}`
export { DECISION_ID }
