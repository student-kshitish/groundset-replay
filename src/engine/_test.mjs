// Ad-hoc console test for the pure pipeline. Run: node src/engine/_test.mjs
import { runPipeline, buildRecord, verifyRecord } from './pipeline.js'
import { defaultInputs } from '../data/case.js'

function show(title, inputs) {
  const { ruleResults, decision, hash } = runPipeline(inputs)
  console.log('\n=== ' + title + ' ===')
  console.log('claimed_amount:', inputs.claimed_amount)
  console.log(
    'rules:',
    ruleResults.map((r) => `${r.id}:${r.passed ? 'PASS' : 'FAIL'}`).join('  '),
  )
  console.log('decision:', decision.outcome)
  console.log('hash:', hash)
  return hash
}

// 1. Baseline (untampered)
const h1 = show('Baseline 412000', { ...defaultInputs })

// 2. Determinism — same input twice, hashes must match
const h1b = show('Baseline 412000 (replay)', { ...defaultInputs })
console.log('\nDeterminism (h1 === h1b):', h1 === h1b)

// 3. Tamper 610000 → R3 FAIL → senior adjuster, hash changes
const h2 = show('Tamper 610000', { ...defaultInputs, claimed_amount: 610000 })
console.log('Tamper changed hash (h1 !== h2):', h1 !== h2)

// 4. Restore 412000 → identical original hash
const h3 = show('Restore 412000', { ...defaultInputs, claimed_amount: 412000 })
console.log('Restore reproduces original (h1 === h3):', h1 === h3)

// 5. Senior-adjuster path: 505000 fails ONLY R3 (above 500000 limit) while
//    staying within repair_estimate*1.10 (468200*1.1 = 515020), so R2 passes.
{
  const inputs = { ...defaultInputs, claimed_amount: 505000 }
  show('Senior-adjuster 505000', inputs)
  const { ruleResults, decision } = runPipeline(inputs)
  const onlyR3 = ruleResults.every((r) =>
    r.id === 'R3' ? !r.passed : r.passed,
  )
  console.log('Only R3 failed:', onlyR3)
  console.log(
    'Decision is senior adjuster:',
    decision.outcome === 'Route to senior adjuster (above auto-approval limit)',
  )
}

// 6. R2 fraud path: claim wildly above estimate*1.1 but under 500000 limit?
//    Lower repair_estimate so claim exceeds consistency but stays <=500000.
show('Fraud path (est 300000)', {
  ...defaultInputs,
  claimed_amount: 400000,
  repair_estimate: 300000,
})

// 7. R1 decline: policy expired before incident
show('Decline path (expired)', {
  ...defaultInputs,
  policy_expiry: '2026-01-01',
})

// 8. Downloaded record verifies — its embedded hash recomputes identically
//    through the same engine, and equals the live pipeline hash.
{
  console.log('\n=== Decision record round-trip ===')
  const record = buildRecord({ ...defaultInputs })
  const live = runPipeline({ ...defaultInputs }).hash
  const v = verifyRecord(record)
  console.log('record hash:', record.hash, '  ruleSetVersion:', record.ruleSetVersion)
  console.log('Embedded hash == live pipeline hash:', record.hash === live)
  console.log('verifyRecord recomputes identically:', v.recomputed === record.hash)
  console.log('VERIFIED (ok):', v.ok === true)
}

// 9. Mutated record fails verification — flip a hash-relevant field and the
//    recomputed digest no longer matches the embedded hash.
{
  console.log('\n=== Mutated record detection ===')

  // 9a. Tamper the inputs.
  const a = buildRecord({ ...defaultInputs })
  a.inputs = { ...a.inputs, claimed_amount: a.inputs.claimed_amount + 1 }
  const va = verifyRecord(a)
  console.log('Mutated inputs → ALTERED:', va.ok === false)

  // 9b. Tamper a rule outcome (flip R3 pass/fail).
  const b = buildRecord({ ...defaultInputs })
  b.ruleResults = b.ruleResults.map((r) =>
    r.id === 'R3' ? { ...r, passed: !r.passed } : r,
  )
  const vb = verifyRecord(b)
  console.log('Mutated ruleResults → ALTERED:', vb.ok === false)

  // 9c. Tamper the routed outcome text.
  const c = buildRecord({ ...defaultInputs })
  c.decision = { ...c.decision, outcome: c.decision.outcome + ' (edited)' }
  const vc = verifyRecord(c)
  console.log('Mutated decision → ALTERED:', vc.ok === false)

  // 9d. Tamper a rule citation.
  const d = buildRecord({ ...defaultInputs })
  d.ruleResults = d.ruleResults.map((r) =>
    r.id === 'R3' ? { ...r, citation: 'Claims Manual §9.9' } : r,
  )
  const vd = verifyRecord(d)
  console.log('Mutated citation → ALTERED:', vd.ok === false)

  // 9e. Tamper a field's source ref.
  const e = buildRecord({ ...defaultInputs })
  e.fields = e.fields.map((f) =>
    f.id === 'claimed_amount' ? { ...f, sourceRef: 'field 99' } : f,
  )
  const ve = verifyRecord(e)
  console.log('Mutated source ref → ALTERED:', ve.ok === false)
}
