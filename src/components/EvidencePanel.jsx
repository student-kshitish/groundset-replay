import { evidenceDocs } from '../data/case.js'
import { inr } from '../engine/pipeline.js'

// Left panel: the three evidence documents and the fields extracted from each,
// every field carrying a source tag. claimed_amount is an editable input — the
// single tamper control that re-runs the whole pipeline live.

function displayValue(f) {
  if (f.type === 'currency') return inr(f.value)
  return String(f.value)
}

function FieldRow({ field, selected, inLineage, onSelect, onEdit, tampered }) {
  const base =
    'w-full text-left rounded-md border px-3 py-2 transition-colors duration-150 cursor-pointer'
  const state = selected
    ? 'border-accent bg-paper-2 ring-1 ring-accent'
    : inLineage
      ? 'border-line-strong bg-paper-2'
      : 'border-line bg-paper-2/40 hover:bg-paper-2'

  return (
    <div className={`${base} ${state}`} onClick={() => onSelect(field.id)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-medium text-ink">{field.label}</span>
        <span className="text-[11px] font-mono text-ink-faint">
          {field.source} · {field.sourceRef}
        </span>
      </div>

      {field.editable ? (
        <div className="mt-1.5" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2">
            <span className="font-mono text-ink-soft">₹</span>
            <input
              type="number"
              aria-label="Claimed amount (editable tamper control)"
              value={field.value}
              onChange={(e) => onEdit(Number(e.target.value))}
              className="w-full font-mono text-[15px] text-ink bg-white border border-line-strong rounded px-2 py-1 focus:border-accent"
            />
          </div>
          <div className="mt-1 flex items-center gap-2 text-[11px]">
            <span className="uppercase tracking-wide text-ink-faint">
              Editable · tamper control
            </span>
            {tampered && (
              <span className="font-mono text-fail">edited</span>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-1 font-mono text-[15px] text-ink">
          {displayValue(field)}
        </div>
      )}
    </div>
  )
}

export default function EvidencePanel({
  fields,
  selectedId,
  lineage,
  onSelect,
  onEditClaimed,
  tampered,
}) {
  const fieldsByDoc = (docId) => fields.filter((f) => f.source === docId)

  return (
    <section
      id="evidence"
      className="flex flex-col rounded-lg border border-line bg-paper-2/60"
    >
      <PanelHeader n="01" title="Evidence" sub="Documents & extracted fields" />
      <div className="flex-1 overflow-auto p-3 space-y-3">
        {evidenceDocs.map((doc) => {
          const docSelected = selectedId === doc.id
          const docInLineage = lineage.has(doc.id)
          return (
            <div key={doc.id} className="space-y-2">
              <button
                type="button"
                onClick={() => onSelect(doc.id)}
                className={`w-full text-left rounded-md border px-3 py-2 transition-colors ${
                  docSelected
                    ? 'border-accent bg-white ring-1 ring-accent'
                    : docInLineage
                      ? 'border-line-strong bg-white'
                      : 'border-line bg-white hover:border-line-strong'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-ink">
                    <span className="font-mono text-accent">{doc.id}</span>{' '}
                    {doc.label}
                  </span>
                  <span className="text-[11px] text-ink-faint">{doc.kind}</span>
                </div>
              </button>
              <div className="space-y-1.5 pl-2 border-l border-line">
                {fieldsByDoc(doc.id).map((f) => (
                  <FieldRow
                    key={f.id}
                    field={f}
                    selected={selectedId === f.id}
                    inLineage={lineage.has(f.id)}
                    onSelect={onSelect}
                    onEdit={onEditClaimed}
                    tampered={tampered && f.editable}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function PanelHeader({ n, title, sub }) {
  return (
    <header className="flex items-baseline justify-between border-b border-line px-4 py-2.5">
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-[11px] text-ink-faint">{n}</span>
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
      </div>
      <span className="text-[11px] text-ink-faint">{sub}</span>
    </header>
  )
}
