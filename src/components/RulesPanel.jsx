import { motion } from 'framer-motion'
import { PanelHeader } from './EvidencePanel.jsx'

// Middle panel: the four rules. Each shows its predicate as readable text, a
// live PASS/FAIL badge, the values it consumed, and a manual citation. Motion
// is used only on the badge, and only when a result actually flips.

function PassFail({ passed }) {
  return (
    <motion.span
      // key on the result so the badge re-mounts (and pulses) only on a flip.
      key={passed ? 'pass' : 'fail'}
      initial={{ opacity: 0.35, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold tracking-wide font-mono ${
        passed
          ? 'bg-pass-bg text-pass'
          : 'bg-fail-bg text-fail'
      }`}
    >
      {passed ? 'PASS' : 'FAIL'}
    </motion.span>
  )
}

export default function RulesPanel({ ruleResults, selectedId, lineage, onSelect }) {
  return (
    <section
      id="rules"
      className="flex flex-col rounded-lg border border-line bg-paper-2/60"
    >
      <PanelHeader n="02" title="Rules" sub="Deterministic predicates" />
      <div className="flex-1 overflow-auto p-3 space-y-2.5">
        {ruleResults.map((r) => {
          const selected = selectedId === r.id
          const inLineage = lineage.has(r.id)
          const edge = r.passed ? 'border-pass/40' : 'border-fail/40'
          return (
            <motion.button
              type="button"
              key={r.id}
              onClick={() => onSelect(r.id)}
              animate={{
                backgroundColor: r.passed
                  ? 'rgba(228,241,233,0.5)'
                  : 'rgba(246,227,225,0.5)',
              }}
              transition={{ duration: 0.25 }}
              className={`w-full text-left rounded-md border px-3 py-2.5 ${
                selected
                  ? 'ring-1 ring-accent border-accent'
                  : inLineage
                    ? 'border-line-strong'
                    : edge
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-ink">
                  <span className="font-mono text-accent">{r.id}</span> {r.label}
                </span>
                <PassFail passed={r.passed} />
              </div>

              <p className="mt-1.5 font-mono text-[12px] leading-relaxed text-ink-soft">
                {r.text}
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                {r.consumes.map((c) => (
                  <span
                    key={c}
                    className="font-mono text-[11px] text-ink-faint"
                  >
                    {c}=
                    <span className="text-ink">
                      {String(r.consumedValues[c])}
                    </span>
                  </span>
                ))}
                <span className="ml-auto text-[11px] italic text-ink-faint">
                  {r.citation}
                </span>
              </div>
            </motion.button>
          )
        })}
      </div>
    </section>
  )
}
