// Shared vocabulary for finding.yaml, evidence manifests and submission records.
// Change a value here and every checker follows. Documentation: references/state-model.md.
export const ENUMS = {
  research: ['lead', 'source_confirmed', 'local_reproduced', 'live_verified', 'dormant', 'local_only', 'killed'],
  evidence_level: ['source', 'mocked', 'local_integration', 'production_component', 'end_to_end'],
  report: ['draft', 'evidence_complete', 'lint_clean', 'package_verified', 'human_verified'],
  submission: [
    'unsubmitted', 'approved', 'sent', 'acknowledged', 'accepted',
    'duplicate', 'invalid', 'closed', 'fixed', 'awarded',
  ],
  impact_confidence: ['low', 'medium', 'high'],
  environment: ['production', 'staging', 'local', 'synthetic', 'fixture'],
  disposition: ['none', 'needs_info', 'duplicate', 'accepted', 'informative', 'wont_fix', 'fixed', 'awarded'],
  explanation: ['pending', 'agent_answered', 'human_verified', 'not_required'],
  tristate: ['unknown', 'yes', 'no'],
  data: ['synthetic', 'real'],
  result_class: ['pass', 'product_fail', 'env_fail'],
  ledger_status: ['active', 'cleaned', 'residual'],
  classification: ['observed', 'inferred', 'unverified', 'contradicted'],
  review_status: ['pending', 'supported', 'returned'],
  modes: ['REVIEW', 'TRIAGE', 'REPORT', 'VERIFY_FIX', 'PACKAGE'],
};

// Ordered ladders. A claimed state must not be higher than what the checks support.
export const REPORT_LADDER = ['draft', 'evidence_complete', 'lint_clean', 'package_verified', 'human_verified'];
export const RESEARCH_PRODUCTION_OK = ['production_component', 'end_to_end'];

export const REPORT_HEADINGS = [
  'Summary', 'Scope', 'Root Cause', 'Steps to Reproduce', 'Impact',
  'Severity', 'Proof', 'Variants Checked', 'Not Verified',
];

// Output that means the model or client failed, not that the target behaved a certain way.
export const MODEL_ERROR_PATTERNS = [
  /^\/H:/m,
  /The selected model cannot continue/,
  /couldn't process this request/,
];

export const FINDING_ID = /^BB-[A-Za-z0-9][A-Za-z0-9-]*$/;
