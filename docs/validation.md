# Validation and acceptance

## Locally verified

On 2026-12-24, all **87 tests** passed with Node 24 and TypeScript 4.0.3. Coverage includes classification, service-plan direction, explicit/heuristic correlation, ambiguous transactions, compatible/conflicting fragments, missing/malformed evidence, UAL/Graph adapters, HTML escaping, canonical duplicate keys, legitimate later transactions, expiry, capacity limits, pending replay, acknowledgements, and simulated workbook failures. New cases cover mailbox identity validation, LicenseAssignmentDetail, complete/reordered/missing/conflicting additionalDetails sequences, delayed resolution and the documented extraction/filter expressions.

Expression tests use a small local evaluator for the documented function subset and synthetic fixtures. They check syntax and intended mappings, not the Power Automate runtime, designer behavior or native email format. Complete the [schema compatibility checklist](compatibility-checklist.md) in a real tenant.

The committed XLSX was visually reviewed on all three sheets and structurally verified using Python standard-library ZIP/XML inspection. Checks verify table names/headers, starter catalog content, and absence of formulas, macros and external workbook links. The template contains no live audit data. Generated artifacts are deterministic and checked for drift in CI.

Type checks use a small local declaration for the Excel methods actually called. This checks signatures and TypeScript 4.0.3 syntax, **not** the complete Office Scripts host/linter or Microsoft service behavior. The workbook test double is not a real Excel session. HTML examples were generated from the actual renderer; Outlook client rendering requires tenant acceptance.

Run locally:

```sh
npm ci --ignore-scripts
npm run check
python tools/verify_workbook.py
```

Review `docs/security-review.md` for the release security assessment. A GitHub Actions definition is included, but no hosted CI result is claimed.

## Tenant acceptance checklist

Use authorized test accounts in a nonproduction tenant. Store real test evidence in your restricted internal system, not this repository. Record pass/fail, UTC time, run/alert/audit IDs, script commit, workbook version, observed payload shape, and reviewer for each case.

| Case | Required observed outcome |
| --- | --- |
| Script editor | Generated script saves without compiler errors; parameter fields appear in Run script |
| Workbook | Correct tables remain intact after process, drain, ack and cleanup |
| Native mail intake | Policy email reaches automation mailbox; V3 fires once per received message; actual selectors yield target UPN, activity UTC time and actor object ID |
| Standard activity query | Actor GUID parameter and observed response binding work; saturation causes review; no manual export is needed on the normal path |
| Assignment | Correct target, recorded actor, SKU and assigned delta |
| Removal | Explicit old SKU to empty array; removed delta |
| Replacement | Old and new products visible in one replacement notice |
| Service-plan-only | Disabled-to-enabled and enabled-to-disabled directions correct |
| Related Update user | Details recovered from the related audit evidence, not only license signal |
| Multiple records | Every explicitly linked transaction processed; unrelated records not attributed |
| Delayed fragments | Incomplete result after the ingestion delay generates review; later resubmission with all parts resolves the change |
| Sequence metadata | Actual id/seq/b/c semantics and payload match the supported profile; missing/conflicting parts cannot confirm a change |
| LicenseAssignmentDetail | Actual property format is supported; partial assignment paths cannot falsely imply SKU removal |
| Missing source | Review notice includes the alert ID; no invented actor or empty-state inference |
| Malformed record | Valid siblings still processed; malformed item reported |
| Identity mapping | Different actors/targets, self-change, multiple entities and app identity do not misattribute |
| Ambiguity | Same actor/target and nearby independent transactions produce review without a strong link |
| Duplicate replay | Replaying a retained sent transaction creates no additional queued delta |
| Subsequent change | Independent later assignment/removal/replacement still notifies |
| Send failure | Pending row remains; native operational failure is visible |
| Ack failure | Pending may replay; possible prior delivery is reconciled before resend |
| Capacity | Overflow stops processing visibly and original alert remains recoverable |
| Concurrency | Exactly one writer; manual recovery cannot overlap automatic runs |
| Retention | Expired sent rows removed on drain; pending preserved; versions/mail retention understood |
| Policy gaps | Alert limits, missing operations, source delay and maintenance pauses reconciled |
| Email | Outlook web/desktop layouts readable, IDs intact, hostile strings rendered as text |
| DLP and access | Approved connectors usable; unauthorized user cannot access workbook/flow history |
| Credential renewal | Connection rotation/owner absence recovered with documented procedure |

Go-live requires an operational owner to accept the remaining coverage and delivery limitations. A binding failure must generate review and be corrected before automatic entitlement-delta monitoring is accepted. Manual enrichment is recovery only. Do not mark this checklist complete based only on local tests.
