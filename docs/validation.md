# Validation and evidence boundary

## Previously observed production behavior

The operator reports that the **original** Office Script and flow detected individual Microsoft 365 Business Premium assignment and removal, detected a Teams Premium assignment, and suppressed duplicate notifications. These observations were shared by the original operator; this repository does not include production payloads or independent tenant access. Do not generalize them to every license SKU, service plan or audit format.

GitHub Actions for the prior v0.2.0 repository commit `345a63c` [completed successfully](https://github.com/AByteOffset/LicenseGuard/actions/runs/51676677259). That result is historical. The restored original-processor branch passed both [push CI](https://github.com/AByteOffset/LicenseGuard/actions/runs/51684504783) and [pull-request CI](https://github.com/AByteOffset/LicenseGuard/actions/runs/51684509552), with 21 synthetic tests. Tenant acceptance remains necessary.

## Automated synthetic checks

`npm run check` tests the copied script through a workbook double and checks its TypeScript 4.0.3 syntax. The tests cover assignment, removal, replacement, disabled-plan modification, `LicenseAssignmentDetail` object/text forms, HTML escaping, unchanged and duplicate suppression, later independent changes, cross-representation suppression, sequence reconstruction, incomplete/ambiguous/malformed evidence, reservation timing and the 500-row cap. The source hash test guards against accidental edits to the supplied implementation. Additional local tests check the recorded flow expressions and simulate the reconstructed timestamp expression against synthetic native-email examples, including CRLF and wrapped UTC. `python3 tools/verify_workbook.py` checks that the committed workbook has one blank sheet and no tables, formulas, macros or external links. These checks are synthetic simulations, not an Office Scripts host or Power Automate run.

## Tenant acceptance before deployment

Use an isolated test mailbox or approved test scope, an authorized test user, a disposable workbook for synthetic cases, and your designated security recipient. Do not use bulk changes to test the flow. First follow the [copy-paste synthetic examples](../samples/README.md), then the live test in [deployment step 18](deployment.md#18-save-test-and-verify).

Use the following acceptance matrix as a checklist. Mark each case Pass, Fail or Not tested in your internal change record; an untested result does not establish coverage.

Record restricted evidence for each case: run ID, alert/audit IDs, UTC time, observed payload shape, expected versus actual result, reviewer and disposition. Keep real values outside Git.

| Case | Required observed result |
| --- | --- |
| Native alert | `Change user license.` policy sends to the automation mailbox; V3 fires once per received test mail with the recorded sender and subject; split-on and serial settings work as expected |
| Field mapping | Affected UPN, performing actor object ID and activity timestamp are independently confirmed in the source; profile step does not swap actor and target |
| Standard activity action | Connection works under least privilege; returned `rawDataJson` matches the original script contract |
| Filter and Match Count | Matching successful records retain every fragment; unrelated, failed and different-time records are excluded; count is diagnostic only; zero matches reach review |
| Workbook | Original script saves/runs in Excel for the web, creates `RecentAlerts`, writes five values and caps at 500 rows |
| Assignment and removal | Business Premium and another approved SKU report correct direction and actor |
| Replacement and plan change | Correct before/after SKU and disabled-plan differences; verify partial `LicenseAssignmentDetail` semantics |
| Fragmentation | Complete parts resolve; delayed/missing/conflicting parts generate review |
| Duplicate and later event | Replay of one event returns empty; legitimate later change still notifies |
| Delivery failure | History reservation and saved-HTML recovery are practiced; uncertain sends are reconciled |
| Bulk and retention | Planned maintenance, alert limits and 500-row rollover are understood |
| Security | Recipient, workbook and flow permissions, connector credentials, anti-spoofing and mail/audit retention are approved |

### Decide whether to enable routine monitoring

- [ ] Native alert and verified underlying audit record match the affected user, actor, product, change direction and time.
- [ ] Confirmed HTML renders correctly in Outlook; repeated evidence sends no additional confirmed notification within the tested history rules.
- [ ] Missing or unresolved evidence reaches review, and an uncertain delivery has a documented recovery process.
- [ ] Workbook, mail, credentials, retention and failure handling are approved; bulk maintenance has an owner.
- [ ] Any unverified source shape or unsupported licensing scenario has a documented manual review or coverage decision.

The [deployment guide](deployment.md) contains the configuration and expressions recorded from the original flow. The `Alert_Activity_Time` expression is reconstructed, and exact run-after settings were not supplied. All tenant-dependent fields, especially the native email markers, actor identity, `rawDataJson` shape and timestamp match, require live validation. Local tests do not establish complete license audit coverage or exactly-once delivery.
