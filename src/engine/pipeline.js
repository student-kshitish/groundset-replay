// pipeline.js — the single-pass, pure decision pipeline.
//
//   evidence → fields → rules → decision
//
// runPipeline(inputs) is a PURE FUNCTION: given the same inputs it always
// returns the same {fields, ruleResults, decision, trace, hash}. There are no
// loops over the data (one map for extraction, one for rules), no retries, no
// I/O, no clock, no randomness. The DAG is traversed exactly once.

import { extractedFields, defaultInputs, caseId } from '../data/case.js'
import { rules } from './rules.js'
import { fnv1a } from './hash.js'

// Version of the rule set stamped into every exported decision record.
export const RULE_SET_VERSION = '3.2'

// Currency formatter used in human-readable trace/decision text.
const inr = (n) =>
  '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })

// The ONE place the trace hash is defined. Both the live pipeline and the
// offline record-verifier route through this, so "recompute with the same
// engine" is literal: identical bytes in, identical digest out. The digest
// SEALS the whole record: the inputs, each field's value and provenance
// (source + sourceRef), each rule's pass/fail and citation, the routed
// outcome, and the rule-set version. Tampering with any of these — including
// a citation or a field's source ref — moves the digest.
export function recomputeHash({ inputs, fields, ruleResults, decision, ruleSetVersion }) {
  return fnv1a({
    inputs,
    fields: fields.map((f) => ({
      id: f.id,
      value: f.value,
      source: f.source,
      sourceRef: f.sourceRef,
    })),
    ruleResults: ruleResults.map((r) => ({
      id: r.id,
      passed: r.passed,
      citation: r.citation,
    })),
    decision: decision.outcome,
    ruleSetVersion,
  })
}

export function runPipeline(inputs = defaultInputs) {
  // 1. FIELDS — bind live values onto the extracted-field descriptors.
  //    (Extraction is modelled as already done; here we snapshot the values
  //    that flow downstream, preserving each field's provenance.)
  const fields = extractedFields.map((f) => ({
    ...f,
    value: inputs[f.id],
  }))

  // 2. RULES — evaluate each predicate once against the live inputs.
  const ruleResults = rules.map((r) => {
    const passed = r.evaluate(inputs)
    const consumedValues = Object.fromEntries(
      r.consumes.map((id) => [id, inputs[id]]),
    )
    return {
      id: r.id,
      label: r.label,
      citation: r.citation,
      consumes: r.consumes,
      consumedValues,
      text: r.text(inputs),
      passed,
    }
  })

  const result = Object.fromEntries(ruleResults.map((r) => [r.id, r.passed]))

  // 3. DECISION — deterministic routing. Every failure ROUTES TO A HUMAN;
  //    the pipeline never invents an approval it cannot justify.
  const decision = decide(result, inputs)

  // 4. TRACE — ordered audit log of everything that happened this run.
  const trace = buildTrace(fields, ruleResults, decision)

  // 5. HASH — digest over inputs + rule outcomes + decision. Independent of
  //    field ordering and free of any nondeterministic input.
  const hash = recomputeHash({
    inputs,
    fields,
    ruleResults,
    decision,
    ruleSetVersion: RULE_SET_VERSION,
  })

  return { fields, ruleResults, decision, trace, hash }
}

// buildRecord — assemble the portable, self-contained decision record that the
// UI offers for download. It carries everything needed to independently replay
// the verdict: the inputs, the fields with their source refs, the rule results
// with their citations, the routed decision, the embedded hash, and the rule
// set version. Pure: same inputs → byte-identical record.
export function buildRecord(inputs = defaultInputs) {
  const { fields, ruleResults, decision, hash } = runPipeline(inputs)
  return {
    caseId,
    inputs,
    fields,
    ruleResults,
    decision,
    hash,
    ruleSetVersion: RULE_SET_VERSION,
  }
}

// verifyRecord — recompute the hash from a record's OWN stated contents and
// compare it to the embedded hash. Any tampering with the inputs, a rule's
// pass/fail, or the routed outcome moves the recomputed digest and trips
// `ok: false`. Malformed records fail closed rather than throwing.
export function verifyRecord(record) {
  if (
    !record ||
    typeof record !== 'object' ||
    !Array.isArray(record.fields) ||
    !Array.isArray(record.ruleResults) ||
    !record.inputs ||
    !record.decision
  ) {
    return { ok: false, recomputed: null, embedded: record?.hash ?? null }
  }
  const recomputed = recomputeHash(record)
  return { ok: recomputed === record.hash, recomputed, embedded: record.hash }
}

function decide(result, inputs) {
  const firstFail = (...ids) => ids.filter((id) => !result[id])

  if (!result.R1) {
    return {
      outcome: 'Recommend decline — route to human review',
      route: 'human-review',
      status: 'decline',
      firedRules: ['R1'],
      reason:
        'Coverage rule R1 failed: the policy was not active or the incident fell outside the coverage window.',
    }
  }
  if (!result.R2 || !result.R4) {
    return {
      outcome: 'Route to fraud review queue',
      route: 'fraud-review',
      status: 'review',
      firedRules: firstFail('R2', 'R4'),
      reason:
        'A consistency or history rule failed, which is a fraud signal — the claim is queued for a fraud analyst.',
    }
  }
  if (!result.R3) {
    return {
      outcome: 'Route to senior adjuster (above auto-approval limit)',
      route: 'senior-adjuster',
      status: 'review',
      firedRules: ['R3'],
      reason:
        'All integrity checks passed but the amount exceeds the auto-approval limit, so a senior adjuster must sign off.',
    }
  }
  return {
    outcome: `Auto-approve — reserve ${inr(inputs.claimed_amount)}`,
    route: 'auto-approve',
    status: 'approve',
    firedRules: [],
    reason:
      'Every rule passed and the amount is within the auto-approval limit, so the claim is approved automatically.',
  }
}

function buildTrace(fields, ruleResults, decision) {
  const steps = []
  let n = 1

  // Extraction steps — one per field, citing its source document/ref.
  for (const f of fields) {
    steps.push({
      seq: n++,
      kind: 'extract',
      ref: f.id,
      label: `Extract ${f.label}`,
      detail: `${f.label} = ${formatValue(f)}  ⟵  ${f.source}, ${f.sourceRef}`,
    })
  }

  // Rule-evaluation steps.
  for (const r of ruleResults) {
    steps.push({
      seq: n++,
      kind: 'rule',
      ref: r.id,
      label: `Evaluate ${r.id} ${r.label}`,
      detail: `${r.text}  →  ${r.passed ? 'PASS' : 'FAIL'}   [${r.citation}]`,
      passed: r.passed,
    })
  }

  // Decision step.
  steps.push({
    seq: n++,
    kind: 'decision',
    ref: 'decision',
    label: 'Route decision',
    detail: decision.outcome,
  })

  return steps
}

function formatValue(f) {
  if (f.type === 'currency') return inr(f.value)
  return String(f.value)
}

export { inr }
