// rules.js — the four decision rules as PURE predicates plus metadata.
//
// Each rule declares:
//   id, label, citation        — identity + where the rule comes from
//   consumes                    — field ids the rule reads (for lineage)
//   condition                   — the passing condition as static text, WITHOUT
//                                 live values, used to derive counterfactuals
//   text(inputs)                — the predicate rendered as readable text,
//                                 with the live values substituted in
//   evaluate(inputs) -> boolean — the predicate itself, deterministic
//
// No rule mutates its input. Same inputs → same result, always.

// Dates are ISO 'YYYY-MM-DD' strings; lexical compare == chronological compare.
const onOrBefore = (a, b) => a <= b

export const rules = [
  {
    id: 'R1',
    label: 'Coverage',
    citation: 'Claims Manual §4.1',
    consumes: ['policy_status', 'incident_date', 'policy_expiry'],
    condition: 'policy_status == "Active" AND incident_date ≤ policy_expiry',
    text: (i) =>
      `policy_status == "Active" AND incident_date (${i.incident_date}) <= policy_expiry (${i.policy_expiry})`,
    evaluate: (i) =>
      i.policy_status === 'Active' &&
      onOrBefore(i.incident_date, i.policy_expiry),
  },
  {
    id: 'R2',
    label: 'Consistency',
    citation: 'Claims Manual §4.2',
    consumes: ['claimed_amount', 'repair_estimate'],
    condition: 'claimed_amount ≤ repair_estimate × 1.10',
    text: (i) =>
      `claimed_amount (${i.claimed_amount}) <= repair_estimate (${i.repair_estimate}) × 1.10 (${Math.round(i.repair_estimate * 1.1)})`,
    evaluate: (i) => i.claimed_amount <= i.repair_estimate * 1.1,
  },
  {
    id: 'R3',
    label: 'Approval limit',
    citation: 'Claims Manual §4.5',
    consumes: ['claimed_amount'],
    condition: 'claimed_amount ≤ 500000',
    text: (i) => `claimed_amount (${i.claimed_amount}) <= 500000`,
    evaluate: (i) => i.claimed_amount <= 500000,
  },
  {
    id: 'R4',
    label: 'History',
    citation: 'Claims Manual §4.7',
    consumes: ['prior_claims_24m'],
    condition: 'prior_claims_24m ≤ 2',
    text: (i) => `prior_claims_24m (${i.prior_claims_24m}) <= 2`,
    evaluate: (i) => i.prior_claims_24m <= 2,
  },
]

export const ruleById = Object.fromEntries(rules.map((r) => [r.id, r]))
