import { useState } from 'react'
import { motion } from 'framer-motion'
import { PanelHeader } from './EvidencePanel.jsx'
import { buildRecord, verifyRecord } from '../engine/pipeline.js'

// Right panel: the routed outcome, the trace hash, and the replay controls.
// The banner proves determinism: replaying the same inputs yields an identical
// hash, and the count of identical runs is shown explicitly.

const STATUS_STYLE = {
  approve: { chip: 'bg-pass-bg text-pass', bar: 'bg-pass', label: 'AUTO-APPROVE' },
  decline: { chip: 'bg-fail-bg text-fail', bar: 'bg-fail', label: 'DECLINE' },
  review: { chip: 'bg-[#e7ebf1] text-accent', bar: 'bg-accent', label: 'ROUTE TO HUMAN' },
}

export default function DecisionPanel({
  decision,
  hash,
  inputs,
  onSelect,
  selectedId,
  runCount,
  identicalRuns,
  pendingChange,
  reproducesOriginal,
  onReplay,
}) {
  const s = STATUS_STYLE[decision.status] ?? STATUS_STYLE.review
  const selected = selectedId === 'decision'

  // Result of verifying a user-supplied record file. Purely client-side:
  // { status: 'verified' | 'altered' | 'error', recomputed?, embedded? }
  const [verifyResult, setVerifyResult] = useState(null)

  // Serialise the current run to a downloadable JSON decision record.
  const onDownloadRecord = () => {
    const record = buildRecord(inputs)
    const blob = new Blob([JSON.stringify(record, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `decision-record-${record.caseId}-${record.hash}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  // Read a record file, recompute its hash with the same engine, and report
  // whether the embedded hash still holds.
  const onVerifyFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // let the same file be re-selected later
    if (!file) return
    try {
      const record = JSON.parse(await file.text())
      const { ok, recomputed, embedded } = verifyRecord(record)
      setVerifyResult({
        status: ok ? 'verified' : 'altered',
        recomputed,
        embedded,
      })
    } catch {
      setVerifyResult({ status: 'error' })
    }
  }

  return (
    <section
      id="decision"
      className="flex flex-col rounded-lg border border-line bg-paper-2/60"
    >
      <PanelHeader n="03" title="Decision" sub="Routed outcome & trace" />
      <div className="flex-1 overflow-auto p-3 space-y-3">
        <button
          type="button"
          onClick={() => onSelect('decision')}
          className={`relative w-full text-left rounded-md border bg-white px-3 py-3 overflow-hidden ${
            selected ? 'ring-1 ring-accent border-accent' : 'border-line'
          }`}
        >
          <span className={`absolute left-0 top-0 h-full w-1 ${s.bar}`} />
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex rounded px-2 py-0.5 text-[11px] font-semibold font-mono tracking-wide ${s.chip}`}
            >
              {s.label}
            </span>
          </div>
          <motion.p
            key={decision.outcome}
            initial={{ opacity: 0.4, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="mt-2 text-[16px] font-semibold leading-snug text-ink"
          >
            {decision.outcome}
          </motion.p>
          <p className="mt-1 text-[12px] text-ink-soft">{decision.reason}</p>
        </button>

        {/* Trace hash */}
        <div className="rounded-md border border-line bg-white px-3 py-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wide text-ink-faint">
              Trace hash · FNV-1a
            </span>
            <span className="text-[11px] font-mono text-ink-faint">
              run #{runCount}
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-[18px] tracking-wide text-ink">
              {hash}
            </span>
            {reproducesOriginal && (
              <span className="font-mono text-[11px] text-pass">
                = original
              </span>
            )}
          </div>

          {/* Determinism banner / pending-change note */}
          <div className="mt-2 min-h-[20px]">
            {pendingChange ? (
              <span className="text-[12px] text-fail">
                Hash changed — press Replay to record this run.
              </span>
            ) : identicalRuns >= 2 ? (
              <motion.span
                key={identicalRuns}
                initial={{ opacity: 0.5 }}
                animate={{ opacity: 1 }}
                className="inline-flex items-center gap-1.5 text-[12px] text-pass"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-pass" />
                Trace hash identical across {identicalRuns} runs.
              </motion.span>
            ) : (
              <span className="text-[12px] text-ink-faint">
                Press Replay — the hash should not move.
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onReplay}
          className="w-full rounded-md border border-accent bg-accent px-3 py-2 text-[13px] font-semibold text-white hover:bg-[#1c3a5c] transition-colors"
        >
          Replay pipeline
        </button>

        {/* Portable record: download + offline verification, all client-side. */}
        <div className="rounded-md border border-line bg-white px-3 py-2.5 space-y-2.5">
          <button
            type="button"
            onClick={onDownloadRecord}
            className="w-full rounded-md border border-line bg-paper-2 px-3 py-2 text-[13px] font-semibold text-ink hover:bg-paper transition-colors"
          >
            Download decision record
          </button>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wide text-ink-faint">
                Verify a record
              </span>
              <span className="text-[11px] font-mono text-ink-faint">
                rule set 3.2
              </span>
            </div>
            <label className="mt-1.5 block cursor-pointer rounded-md border border-dashed border-line px-3 py-2 text-[12px] text-ink-soft hover:border-accent hover:text-ink transition-colors">
              Choose record JSON…
              <input
                type="file"
                accept="application/json,.json"
                onChange={onVerifyFile}
                className="hidden"
              />
            </label>

            {verifyResult && (
              <div className="mt-2">
                {verifyResult.status === 'verified' ? (
                  <div className="rounded-md bg-pass-bg px-3 py-2">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-pass">
                      <span className="h-1.5 w-1.5 rounded-full bg-pass" />
                      VERIFIED
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-pass">
                      hash {verifyResult.recomputed} matches
                    </div>
                  </div>
                ) : verifyResult.status === 'altered' ? (
                  <div className="rounded-md bg-fail-bg px-3 py-2">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-fail">
                      <span className="h-1.5 w-1.5 rounded-full bg-fail" />
                      RECORD ALTERED
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-fail">
                      recomputed {verifyResult.recomputed} ≠ embedded{' '}
                      {verifyResult.embedded}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-md bg-fail-bg px-3 py-2 text-[12px] font-semibold text-fail">
                    Could not read record — not a valid decision record.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-ink-faint">
          The pipeline is a pure function of the evidence. Same inputs → same
          rule results → same decision → same hash, every run.
        </p>
      </div>
    </section>
  )
}
