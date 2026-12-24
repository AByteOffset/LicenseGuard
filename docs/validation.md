# Validation and evidence boundary

## Previously observed production behavior

The operator reports that the **original** Office Script and flow detected individual Microsoft 365 Business Premium assignment and removal, detected a Teams Premium assignment, and suppressed duplicate notifications. These observations were supplied for this refactoring request; this repository does not include production payloads or independent tenant access. Do not generalize them to every license SKU, service plan or audit format.

GitHub Actions for the prior v0.2.0 repository commit `345a63c` [completed successfully](https://github.com/AByteOffset/LicenseGuard/actions/runs/51676677259). That result is historical; the refactoring branch needs its own CI run and tenant acceptance.

## Locally tested on this branch

`npm run check` tests the copied script through a workbook double and checks its TypeScript 4.0.3 syntax. The tests cover assignment, removal, replacement, disabled-plan modification, `LicenseAssignmentDetail` object/text forms, HTML escaping, unchanged and duplicate suppression, later independent changes, cross-representation suppression, sequence reconstruction, incomplete/ambiguous/malformed evidence, reservation timing and the 500-row cap. The source hash test guards against accidental edits to the supplied implementation. `python3 tools/verify_workbook.py` checks that the committed workbook has one blank sheet and no tables, formulas, macros or external links. These checks are synthetic, not an Office Scripts host or Power Automate run.

## Tenant acceptance before deployment

Record restricted evidence for each case: run ID, alert/audit IDs, UTC time, observed payload shape, expected versus actual result, reviewer and disposition. Keep real values outside Git.

| Case | Required observed result |
| --- | --- |
| Native alert | `Change user license.` policy sends to the automation mailbox; V3 fires once per received test mail |
| Field mapping | Affected UPN, performing actor object ID and activity timestamp are independently confirmed in the source; profile step does not swap actor and target |
| Standard activity action | Connection works under least privilege; returned `rawDataJson` matches the original script contract |
| Filter and Match Count | Matching successful records retain every fragment; unrelated, failed and out-of-window records are excluded; zero matches reach review |
| Workbook | Original script saves/runs in Excel for the web, creates `RecentAlerts`, writes five values and caps at 500 rows |
| Assignment and removal | Business Premium and another approved SKU report correct direction and actor |
| Replacement and plan change | Correct before/after SKU and disabled-plan differences; verify partial `LicenseAssignmentDetail` semantics |
| Fragmentation | Complete parts resolve; delayed/missing/conflicting parts generate review |
| Duplicate and later event | Replay of one event returns empty; legitimate later change still notifies |
| Delivery failure | History reservation and saved-HTML recovery are practiced; uncertain sends are reconciled |
| Bulk and retention | Planned maintenance, alert limits and 500-row rollover are understood |
| Security | Recipient, workbook and flow permissions, connector credentials, anti-spoofing and mail/audit retention are approved |

The original verified Power Automate expressions for most mapping/filter/condition steps were not supplied. [Deployment](deployment.md) marks those gaps. Do not claim a complete copy-and-paste tenant flow until they are filled with the existing tested values and this matrix passes.
