// Bottom ledger: the ordered steps of the last run — one extraction row per
// field, one evaluation row per rule, then the routing decision. This is the
// replayable trace: reading top to bottom reconstructs exactly how the
// decision was reached.

const KIND_LABEL = {
  extract: 'EXTRACT',
  rule: 'RULE',
  decision: 'DECIDE',
}

export default function AuditLog({ trace, hash, onSelect }) {
  return (
    <section id="audit" className="rounded-lg border border-line bg-paper-2/60">
      <div className="flex items-baseline justify-between border-b border-line px-4 py-2.5">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] text-ink-faint">05</span>
          <h2 className="text-[15px] font-semibold text-ink">Audit log</h2>
        </div>
        <span className="font-mono text-[11px] text-ink-faint">
          trace {hash} · {trace.length} steps
        </span>
      </div>

      <ol className="divide-y divide-line">
        {trace.map((step) => {
          const ref = step.ref
          const isRule = step.kind === 'rule'
          return (
            <li
              key={step.seq}
              onClick={() => onSelect(ref)}
              className="grid grid-cols-[38px_74px_1fr] items-center gap-2 px-4 py-1.5 cursor-pointer hover:bg-white/70"
            >
              <span className="font-mono text-[11px] text-ink-faint">
                {String(step.seq).padStart(2, '0')}
              </span>
              <span
                className={`justify-self-start rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                  step.kind === 'decision'
                    ? 'bg-[#e7ebf1] text-accent'
                    : 'bg-white border border-line text-ink-soft'
                }`}
              >
                {KIND_LABEL[step.kind]}
              </span>
              <span
                className={`font-mono text-[12px] truncate ${
                  isRule
                    ? step.passed
                      ? 'text-pass'
                      : 'text-fail'
                    : 'text-ink-soft'
                }`}
                title={step.detail}
              >
                {step.detail}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
