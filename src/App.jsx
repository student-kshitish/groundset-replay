import { useMemo, useState } from 'react'
import { defaultInputs } from './data/case.js'
import { runPipeline } from './engine/pipeline.js'
import { lineageOf } from './engine/graph.js'
import EvidencePanel from './components/EvidencePanel.jsx'
import RulesPanel from './components/RulesPanel.jsx'
import DecisionPanel from './components/DecisionPanel.jsx'
import ProvenanceGraph from './components/ProvenanceGraph.jsx'
import ExplainDrawer from './components/ExplainDrawer.jsx'
import AuditLog from './components/AuditLog.jsx'

// The original, untampered hash — the fixed point the demo returns to.
const INITIAL_HASH = runPipeline(defaultInputs).hash

export default function App() {
  const [claimedAmount, setClaimedAmount] = useState(defaultInputs.claimed_amount)
  const [touched, setTouched] = useState(false)
  const [selectedId, setSelectedId] = useState(null)

  // Run-record state: proves determinism across explicit replays.
  const [runCount, setRunCount] = useState(1)
  const [committedHash, setCommittedHash] = useState(INITIAL_HASH)
  const [identicalRuns, setIdenticalRuns] = useState(1)

  const inputs = useMemo(
    () => ({ ...defaultInputs, claimed_amount: claimedAmount }),
    [claimedAmount],
  )

  // The pure pipeline — recomputed live on every input change.
  const result = useMemo(() => runPipeline(inputs), [inputs])
  const { fields, ruleResults, decision, trace, hash } = result

  const lineage = useMemo(() => lineageOf(selectedId), [selectedId])

  const tampered = claimedAmount !== defaultInputs.claimed_amount
  const pendingChange = hash !== committedHash
  const reproducesOriginal = touched && hash === INITIAL_HASH

  const onEditClaimed = (v) => {
    setClaimedAmount(Number.isFinite(v) ? v : 0)
    setTouched(true)
  }

  const onReplay = () => {
    setRunCount((c) => c + 1)
    if (hash === committedHash) {
      setIdenticalRuns((n) => n + 1)
    } else {
      setCommittedHash(hash)
      setIdenticalRuns(1)
    }
  }

  const select = (id) => setSelectedId(id)

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-line-strong bg-paper/95 backdrop-blur-[2px]">
        <div className="mx-auto max-w-[1680px] px-6 py-3 flex items-end justify-between">
          <div>
            <h1 className="text-[19px] font-semibold tracking-tight text-ink">
              GroundSet
              <span className="text-ink-faint font-normal"> — Decision Replay</span>
            </h1>
            <p className="text-[12px] text-ink-soft">Every decision, replayable.</p>
          </div>
          <div className="text-right">
            <div className="font-mono text-[11px] text-ink-faint">
              bpoptima · enterprise decision audit
            </div>
            <div className="font-mono text-[11px] text-ink-soft">
              case MTR-2026-0428 · single-pass DAG
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1680px] px-6 py-5 space-y-5">
        {/* Three panels */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:h-[430px]">
          <EvidencePanel
            fields={fields}
            selectedId={selectedId}
            lineage={lineage}
            onSelect={select}
            onEditClaimed={onEditClaimed}
            tampered={tampered}
          />
          <RulesPanel
            ruleResults={ruleResults}
            selectedId={selectedId}
            lineage={lineage}
            onSelect={select}
          />
          <DecisionPanel
            decision={decision}
            hash={hash}
            inputs={inputs}
            onSelect={select}
            selectedId={selectedId}
            runCount={runCount}
            identicalRuns={identicalRuns}
            pendingChange={pendingChange}
            reproducesOriginal={reproducesOriginal}
            onReplay={onReplay}
          />
        </div>

        {/* Provenance graph */}
        <ProvenanceGraph
          fields={fields}
          ruleResults={ruleResults}
          decision={decision}
          selectedId={selectedId}
          lineage={lineage}
          onSelect={select}
        />

        {/* Audit log */}
        <AuditLog trace={trace} hash={hash} onSelect={select} />
      </main>

      {/* Footer */}
      <footer className="border-t border-line-strong bg-paper-2/60">
        <div className="mx-auto max-w-[1680px] px-6 py-4 flex flex-wrap items-center gap-x-6 gap-y-2">
          <span className="text-[12px] text-ink-soft">
            The five guarantees are earned in the graph above, not asserted here.
          </span>
          <span className="ml-auto font-mono text-[11px] text-ink-faint">
            pure fn · no network · no clock · no randomness
          </span>
        </div>
      </footer>

      {/* Explanation drawer */}
      <ExplainDrawer
        selectedId={selectedId}
        fields={fields}
        ruleResults={ruleResults}
        decision={decision}
        onClose={() => setSelectedId(null)}
      />
    </div>
  )
}
