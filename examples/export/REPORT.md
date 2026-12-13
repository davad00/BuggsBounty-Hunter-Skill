# Local activity export contains seven of eight entries

<!-- status-snapshot: research=local_reproduced; evidence_level=local_integration; impact_confidence=low -->

## Summary
The export contained seven entries while the screen listed all eight. This is a single fictional local example.

## Scope
Activity export 3.2, reconciliation record 12. The sample contains synthetic data only.

## Root Cause
The export and screen counts differ. The record includes no processing logs, so the point of failure is unknown.

## Steps to Reproduce
1. Read the input and export counts in the supplied record.
2. Compare both counts with the screen view in the same record.

## Impact
The exported count was lower by one. There is no evidence of lost source data or a security impact.

## Severity
Workshop scoring convention: `CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:N/I:N/A:N` (0.0).
Local user operation, low complexity, no other user or scope change. No confidentiality, integrity or availability impact demonstrated.

## Proof
<!-- bb-proof -->

## Variants Checked
Only the export and screen counts for this sample were compared.

## Not Verified
The exact cause, frequency and behavior outside this sample are unknown.
