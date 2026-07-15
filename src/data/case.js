// case.js — the single hardcoded motor-insurance claim.
// Evidence documents and the fields extracted from them. Each field records
// its value AND its provenance: which document, and which field/line within it.
// Nothing here is fetched or random; this is the fixed input to the pipeline.

// Stable identifier for this claim; stamped into every exported decision record.
export const caseId = 'MTR-2026-0428'

export const evidenceDocs = [
  {
    id: 'E1',
    label: 'Claim form',
    kind: 'Policyholder submission',
    detail: 'Signed first-notice-of-loss form filed by the policyholder.',
  },
  {
    id: 'E2',
    label: 'Garage repair estimate',
    kind: 'Third-party document',
    detail: 'Itemised repair quotation issued by the approved garage.',
  },
  {
    id: 'E3',
    label: 'Policy record',
    kind: 'System of record',
    detail: 'Insurer policy master record at time of incident.',
  },
]

// Extracted fields. `value` is the default (untampered) reading.
// `source` names the document; `sourceRef` is the human-readable locator.
// `editable` marks the one field the demo lets an auditor tamper with.
export const extractedFields = [
  {
    id: 'claimed_amount',
    label: 'Claimed amount',
    value: 412000,
    type: 'currency',
    source: 'E1',
    sourceRef: 'field 7',
    editable: true,
    about: 'The amount of money the policyholder is asking the insurer to pay.',
  },
  {
    id: 'incident_date',
    label: 'Incident date',
    value: '2026-06-28',
    type: 'date',
    source: 'E1',
    sourceRef: 'field 3',
    editable: false,
    about: 'The date on which the insured loss is reported to have occurred.',
  },
  {
    id: 'repair_estimate',
    label: 'Repair estimate',
    value: 468200,
    type: 'currency',
    source: 'E2',
    sourceRef: 'line total',
    editable: false,
    about: 'The garage’s total quoted cost to repair the vehicle.',
  },
  {
    id: 'policy_status',
    label: 'Policy status',
    value: 'Active',
    type: 'text',
    source: 'E3',
    sourceRef: 'status flag',
    editable: false,
    about: 'Whether the policy was in force at the time of the incident.',
  },
  {
    id: 'policy_expiry',
    label: 'Policy expiry',
    value: '2027-02-15',
    type: 'date',
    source: 'E3',
    sourceRef: 'expiry date',
    editable: false,
    about: 'The date the policy coverage lapses.',
  },
  {
    id: 'prior_claims_24m',
    label: 'Prior claims (24m)',
    value: 1,
    type: 'number',
    source: 'E3',
    sourceRef: 'claims history',
    editable: false,
    about: 'Count of claims filed by this policyholder in the last 24 months.',
  },
]

// Convenience: the default input vector, keyed by field id.
export const defaultInputs = Object.fromEntries(
  extractedFields.map((f) => [f.id, f.value]),
)
