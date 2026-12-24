# Troubleshooting and recovery

Keep the flow serial. Inspect the native email, flow run, `Match Count`, selected Defender activities and workbook state using approved access. Do not paste real payloads into issues or this repository.

| Symptom | Check | Recovery |
| --- | --- | --- |
| No flow run | Native policy alert, mailbox delivery, Outlook V3 filters and connection | Restore the trigger/connection; reconcile missed alerts from retained mail and audit evidence |
| `Review: no matching event` | Ingestion delay, activity query, actor identity, timestamp and filter output | Wait for audit ingestion; rerun with the complete verified matched set. Do not treat zero matches as no change |
| `Review: ambiguous activity` | Mixed users, actors, times, operations, statuses or correlation values | Select only records for one audited transaction; preserve all fragments for it |
| Fragment error | `additionalDetails` `id`, `seq`, `c`, `b` and complete part count | Retrieve all successful parts and retry together; never fill missing bytes or reorder without sequence metadata |
| Assignment/detail error | `AssignedLicense` / `LicenseAssignmentDetail` old/new arrays, indirect references, failed entries | Preserve original evidence and send review-required notice; do not infer an empty license state from malformed data |
| Empty HTML | Same event/delta was reserved earlier, or snapshots are unchanged | Inspect `RecentAlerts` and the original run. Empty output does not prove mail was delivered |
| Send failed after nonempty script result | History was already reserved | First inspect Sent Items and recipient outcome. If not delivered, resend the **saved HTML result from that run**. Alternatively pause the flow, back up the workbook, remove only the exact matching `RecentAlerts` row, then resubmit that alert; resume after verification |
| Connection or workbook failure | Flow run error, access, file lock, Office Scripts availability | Restore the connection/access and investigate workbook versions before rerunning; use fixed review-required notice |

The script returns `''` on a duplicate or unchanged event. A thrown error must be handled by the flow's review-required path, including errors that do not start with `Review:`. A failure after an email action can have an uncertain delivery outcome. Inspect Outlook before sending again; there is no acknowledgement protocol or exactly-once guarantee.

`RecentAlerts` has no header. Each row has five cells; the first is `event:<audit or fragment group ID>`. Never delete multiple rows just to make an alert replay. After 500 history records, the oldest row is removed automatically; a sufficiently old duplicate can notify again. Backups, flow history and mail have separate retention.
