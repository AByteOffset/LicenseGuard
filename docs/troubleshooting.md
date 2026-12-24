# Troubleshooting and recovery

## Start with evidence

Record the flow run ID, Defender alert ID, UTC interval, script version, and failing action. Inspect connection health and workbook state using authorized access. Do not paste tenant audit data or credentials into GitHub issues. Use [synthetic reproductions](../CONTRIBUTING.md).

| Symptom | Likely cause | Action |
| --- | --- | --- |
| No Defender alert | Policy not active, capped/disabled, missing app telemetry, unobserved operation | Inspect activity log and native policy health; reconcile source audits |
| Trigger never runs | Native mail missing, sender/subject/folder filter mismatch, mailbox connection wrong | Check native email delivery and V3 trigger settings; do not use the direct Defender integration |
| Only review notices | Native field extraction failed, unsupported audit shape, incomplete retrieval | Check exact field markers and connector paths first; resubmit after correction/ingestion; manual export is recovery only |
| No correlated records | Actor/target representation mismatch, missing link, delay or time outside window | Compare GUID vs UPN and source event UTC; never broaden to time-only matching |
| Ambiguous/conflicting fragments | Several transactions or incompatible snapshots | Investigate independently; provide exact record links and distinct verified transaction identities |
| Service-plan coverage incomplete | Disabled-plan lists absent or unsupported provisioning data | Retrieve the source details; do not substitute empty arrays |
| Missing/conflicting sequence part | additionalDetails id/seq/b/c group incomplete or inconsistent | Requery after ingestion; pass all parts in one batch, never concatenate different groups |
| LicenseAssignmentDetail-only review | Detail may describe partial SKU membership | Use AssignedLicense evidence for membership; do not infer removal from an omitted detail SKU |
| Unknown SKU | Catalog missing/duplicated GUID | Resolve from Microsoft reference and update Catalog after pausing writers |
| Input exceeds budget | Large/bulk query or union of unrelated activity pages | Export a scoped set; split at transaction boundaries and reconcile every batch |
| Run script 429/timeout | Burst/day quota, locks, payload, high volume | Stop retries, inspect possible partial writes; space calls and reduce data |
| Workbook missing/schema changed | Wrong file, table rename, manual edits | Restore expected tables from a verified backup; preserve delivery history |
| Capacity/payload budget reached | Undelivered queue or too much retained sent mail | Follow capacity recovery below; never silently delete pending rows |
| Send succeeded, ack failed | Excel/flow failure after Outlook accepted the message | Reconcile possible delivery before drain; replay can duplicate mail |
| Flow succeeds but no received email | Quarantine, delivery rules, mailbox failure | Check message trace/quarantine through authorized mail operations; send success is not receipt |
| JSON/editor error | Unsupported source format or Office Scripts host restriction | Route the failure to review; reproduce with synthetic data and update parser/tests before accepting automatic monitoring |
| Duplicate mail | Send timeout/replay, history expiry/reset, several workbook writers, unstable source identity | Fix root cause and reconcile; do not deduplicate merely by user/SKU state |

## Recover pending notifications

1. Stop Monitor and wait for active runs to terminate. Disable any other writer. Save an access-controlled workbook backup and record the pause interval.
2. Inspect History `Status=pending` and the corresponding run logs. For an uncertain send outcome, check authorized mail trace/recipient evidence. Do not assume a timeout means no send occurred.
3. If an earlier send is confirmed, use `ack` with that row's **exact** key. Record the confirmation in the incident/change log. Otherwise choose to resend through the Manual flow's `drain` path, accepting a possible duplicate.
4. Verify the resulting statuses and recipient outcome. Drain returns up to 20 pending notices per call; the deployment loop continues until empty.
5. Restart Monitor and reconcile the entire pause interval from native alerts/audit records. Do not assume paused-flow triggers are durable or replayed automatically.

## Recover capacity

The first reached bound wins: 100 pending, 1,000 total history rows, or 750,000 characters in serialized state. A notification is limited to 28,000 serialized characters and its key to 20,000. These application budgets leave headroom under host cell/payload limits. Capacity failure means the new analysis did not successfully enqueue; retain the original alert/run for replay.

Drain or explicitly reconcile pending rows first. Seven-day-old sent rows are removed on process/drain. If you must clear newer **sent** entries, export them to the approved restricted store, record the shortened duplicate-suppression window, and remove only those confirmed sent rows while all writers are stopped. Replay within the removed interval can now notify again. Do not increase bounds blindly: a larger workbook can exceed connector transfer or execution limits. For sustained volume beyond the design, use an appropriately engineered queue/storage architecture outside this release.

## Corruption or partial writes

Excel does not provide a transaction for this script. A failed append may have written some rows. The next run validates status, timestamps, JSON payload identity and key uniqueness; corruption stops execution. Compare the last known good backup, pending row payloads, flow outcomes and original alerts. Restore a consistent copy and replay only the reconciled interval. Restoring an old backup can re-send messages; installing a clean template discards all duplicate suppression. Never edit a key to make a corrupt row pass validation.

Keep the old file inaccessible to flows after recovery, update the single flow's file identifier if needed, and verify with one synthetic test on a disposable copy. Retain evidence according to the approved retention policy, including backups and exported payloads.

## Quiet-day housekeeping

No recurring job is installed. Sent-row expiry runs only on `process` or `drain`. If no alerts arrive for several days, the operational owner must pause Monitor, run Manual `drain`, and resume it to enforce workbook cleanup. This is also an opportunity to check connection health. Pending data can live longer than seven days and requires explicit operator disposition. SharePoint/OneDrive version history, retention holds and mail copies have separate retention policies.
