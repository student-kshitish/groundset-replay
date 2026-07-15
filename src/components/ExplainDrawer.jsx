import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { evidenceDocs, extractedFields } from '../data/case.js'
import { ruleById } from '../engine/rules.js'
import { parentsOf, childrenOf, nodeById } from '../engine/graph.js'
import { inr } from '../engine/pipeline.js'

// Slide-in drawer that explains the selected node in plain English:
// what it is, where it came from, what consumes it, why it passed/failed.
// Content is composed from the same graph the SVG uses, so the two never drift.

const docById = Object.fromEntries(evidenceDocs.map((d) => [d.id, d]))
const fieldMetaById = Object.fromEntries(extractedFields.map((f) => [f.id, f]))

function fmtField(f) {
  return f.type === 'currency' ? inr(f.value) : String(f.value)
}

function nodeTitle(id) {
  return nodeById[id]?.title ?? id
}

// Build the structured explanation for any node id.
function explain({ id, fields, ruleResults, decision }) {
  const fieldLive = Object.fromEntries(fields.map((f) => [f.id, f]))
  const ruleLive = Object.fromEntries(ruleResults.map((r) => [r.id, r]))
  const node = nodeById[id]
  if (!node) return null

  const parents = parentsOf(id).map(nodeTitle)
  const children = childrenOf(id).map(nodeTitle)

  if (node.type === 'evidence') {
    const doc = docById[id]
    return {
      kind: 'Evidence document',
      title: `${doc.id} · ${doc.label}`,
      what: doc.detail,
      origin: `${doc.kind}. This is a source-of-truth document; nothing derives it.`,
      consumes: children,
      consumesLabel: 'Fields extracted from this document',
    }
  }

  if (node.type === 'field') {
    const meta = fieldMetaById[id]
    const live = fieldLive[id]
    const doc = docById[meta.source]
    return {
      kind: 'Extracted field',
      title: meta.label,
      valueLine: `${meta.label} = ${fmtField(live)}`,
      what: meta.about,
      origin: `Extracted from ${doc.id} (${doc.label}), ${meta.sourceRef}.${
        meta.editable ? ' This is the editable tamper control.' : ''
      }`,
      consumes: children,
      consumesLabel: 'Rules that read this field',
    }
  }

  if (node.type === 'rule') {
    const rule = ruleById[id]
    const live = ruleLive[id]
    return {
      kind: 'Decision rule',
      title: `${rule.id} · ${rule.label}`,
      passed: live.passed,
      predicate: live.text,
      what: `A deterministic check applied to the claim. Cited to ${rule.citation}.`,
      origin: null,
      consumesFrom: parents,
      consumesFromLabel: 'Reads these fields',
      why: live.passed
        ? 'The predicate held for the current values, so this rule passed.'
        : 'The predicate did not hold for the current values, so this rule failed and pushed the claim toward human review.',
      consumes: children,
      consumesLabel: 'Feeds into',
    }
  }

  if (node.type === 'guarantee') {
    return {
      kind: 'Guarantee',
      title: node.title,
      what: node.blurb,
      origin: null,
      consumesFrom: parents,
      consumesFromLabel:
        id === 'ethical' ? 'Produced by' : 'Proven by',
      consumes: children,
      consumesLabel: 'Contributes to',
    }
  }

  // decision
  const fired = decision.firedRules

  // Counterfactual: auto-approval is defined as EVERY rule passing, so the
  // exact set of conditions that would flip this decision to auto-approve is
  // precisely the passing condition of each currently-failing rule. Derived
  // mechanically from rules.js metadata — no free text.
  const counterfactuals = ruleResults
    .filter((r) => !r.passed)
    .map((r) => ({ id: r.id, condition: ruleById[r.id].condition }))

  return {
    kind: 'Routed decision',
    title: decision.outcome,
    status: decision.status,
    what: decision.reason,
    origin: null,
    firedRules: fired,
    counterfactuals,
    consumesFrom: parents,
    consumesFromLabel: 'Considers all rules',
  }
}

function Section({ label, children }) {
  return (
    <div className="border-t border-line pt-3">
      <div className="text-[11px] uppercase tracking-wide text-ink-faint">
        {label}
      </div>
      <div className="mt-1 text-[13px] leading-relaxed text-ink">{children}</div>
    </div>
  )
}

function Chips({ items }) {
  if (!items || items.length === 0)
    return <span className="text-ink-faint">—</span>
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((t) => (
        <span
          key={t}
          className="rounded border border-line bg-white px-1.5 py-0.5 font-mono text-[11px] text-ink-soft"
        >
          {t}
        </span>
      ))}
    </div>
  )
}

export default function ExplainDrawer({
  selectedId,
  fields,
  ruleResults,
  decision,
  onClose,
}) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const data = selectedId
    ? explain({ id: selectedId, fields, ruleResults, decision })
    : null

  return (
    <AnimatePresence>
      {data && (
        <motion.aside
          key="drawer"
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'tween', duration: 0.24, ease: 'easeOut' }}
          className="fixed right-0 top-0 z-30 h-full w-[360px] max-w-[90vw] border-l border-line-strong bg-paper-2 shadow-[0_0_40px_rgba(16,32,58,0.14)] overflow-auto"
          role="dialog"
          aria-label="Node explanation"
        >
          <div className="sticky top-0 flex items-center justify-between border-b border-line bg-paper-2 px-4 py-3">
            <span className="text-[11px] uppercase tracking-wide text-ink-faint">
              {data.kind}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-line px-2 py-0.5 text-[12px] text-ink-soft hover:bg-white"
              aria-label="Close explanation"
            >
              Esc ✕
            </button>
          </div>

          <div className="px-4 py-3 space-y-3">
            <div>
              <h3 className="text-[16px] font-semibold leading-snug text-ink">
                {data.title}
              </h3>
              {data.valueLine && (
                <p className="mt-1 font-mono text-[13px] text-ink-soft">
                  {data.valueLine}
                </p>
              )}
              {typeof data.passed === 'boolean' && (
                <span
                  className={`mt-2 inline-flex rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    data.passed ? 'bg-pass-bg text-pass' : 'bg-fail-bg text-fail'
                  }`}
                >
                  {data.passed ? 'PASS' : 'FAIL'}
                </span>
              )}
            </div>

            <Section label="What it is">{data.what}</Section>

            {data.predicate && (
              <Section label="Predicate">
                <span className="font-mono text-[12px] text-ink-soft">
                  {data.predicate}
                </span>
              </Section>
            )}

            {data.origin && <Section label="Where it came from">{data.origin}</Section>}

            {data.consumesFrom && (
              <Section label={data.consumesFromLabel}>
                <Chips items={data.consumesFrom} />
              </Section>
            )}

            {data.why && <Section label="Why this result">{data.why}</Section>}

            {data.firedRules && (
              <Section label="Rules that fired">
                {data.firedRules.length ? (
                  <Chips items={data.firedRules} />
                ) : (
                  <span className="text-ink-soft">
                    None failed — the claim cleared every rule.
                  </span>
                )}
              </Section>
            )}

            {data.counterfactuals && data.counterfactuals.length > 0 && (
              <Section label="Counterfactual">
                {data.counterfactuals.length === 1 ? (
                  <span>
                    Would auto-approve if{' '}
                    <span className="font-mono text-[12px] text-ink-soft">
                      {data.counterfactuals[0].condition}
                    </span>{' '}
                    ({data.counterfactuals[0].id}).
                  </span>
                ) : (
                  <>
                    <span>Would auto-approve if all held:</span>
                    <ul className="mt-1 space-y-1">
                      {data.counterfactuals.map((c) => (
                        <li key={c.id} className="flex gap-1.5">
                          <span className="text-ink-faint">•</span>
                          <span>
                            <span className="font-mono text-[12px] text-ink-soft">
                              {c.condition}
                            </span>{' '}
                            ({c.id})
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </Section>
            )}

            {data.consumes && (
              <Section label={data.consumesLabel}>
                <Chips items={data.consumes} />
              </Section>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
