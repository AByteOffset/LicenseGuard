# Troubleshooting and recovery

Start here when an alert is missing, duplicated, or fails. Do not rebuild the flow or change the Office Script for a single license type.

## 1. Find the affected run

1. Open [Power Automate](https://make.powerautomate.com/) in the correct environment.
2. Select **My flows → LicenseGuard - License Change Notification**.
3. In **Run history**, open the run associated with the native Defender alert.
4. Expand the relevant action and inspect **Inputs** and **Outputs**. A green check means the action succeeded, not that an email necessarily went out. A skipped email can be the expected result of duplicate suppression.
5. Keep run IDs, times, recipients, raw audit data and workbook evidence in restricted internal notes. Do not publish them in GitHub issues.

## 2. Identify the symptom

| Symptom | Start with |
| --- | --- |
| No flow run | [Check native mail and the trigger](#3-no-flow-run) |
| Flow runs several times but sends one email | [Check duplicate suppression](#4-multiple-runs-or-empty-result) |
| Match Count is 0 or script returns a Review error | [Check matching evidence](#5-review-errors-and-missing-audit-data) |
| Product appears as a GUID | [Update the catalog](../catalog/README.md) |
| Excel or connection action fails | [Check connections and workbook](#6-connection-or-workbook-failures) |
| Script returns HTML but email fails | [Recover a failed delivery](#7-recover-a-failed-email) |

## 3. No flow run

1. In Defender, check **Cloud Apps → Activity log** for the corresponding license activity.
2. Verify the [activity policy](defender-policy.md) is enabled, its filters match, and its alert limit has not been reached.
3. Check whether native mail arrived in the automation mailbox's Inbox. Confirm the actual sender and subject.
4. In Power Automate, verify the flow is on, the Outlook connection works, and the trigger's **From**, **Subject Filter** and **Folder** match that native email.
5. Restore any failed connection or routing configuration, then test with an approved individual license change. Reconcile missed alerts against retained source evidence; turning a flow back on does not guarantee replay.

## 4. Multiple runs or empty result

Microsoft Defender can emit several native alerts for one license change. One email trigger can therefore produce several runs. The desired result is one confirmed notification when the evidence describes the same change and the duplicate history rules apply.

1. Compare the relevant runs' **Matching License Event**, **Match Count**, **Run script** result and **Condition**.
2. If Run script succeeded and returned an empty string, the condition should be False and the confirmed send action should be skipped.
3. Check the worksheet history for the event or equivalent delta. The script also returns empty for unchanged entitlements; an empty result does not prove an earlier notification was delivered.
4. If two confirmed notifications were sent, compare the source event/group IDs, user/actor, property representation, delta and activity times. Check that concurrency is one and the flow is the only workbook writer. Independent later changes should still notify; see [limitations](limitations.md).

Do not delete history to make the runs look consistent.

## 5. Review errors and missing audit data

| Error | Check | Recovery |
| --- | --- | --- |
| `Review: no matching event` | Match Count, source ingestion delay, extracted UPN/actor/time, actor-scoped activities and 100-record retrieval limit | Wait for audit ingestion and recheck the source. Resubmit only when the evidence is expected to be retrievable. Zero matches is not no change. |
| `Review: ambiguous activity` / multiple independent records | Target, actor, timestamps, operation, status, ID and correlation values | Preserve the original evidence and isolate a verified transaction for investigation. Never arbitrarily take the first record. |
| Fragment error | `additionalDetails` group ID, sequence number, count and all bytes | Locate all successful parts and retry together when available; never fill missing bytes or guess order. |
| Assignment/detail error | `AssignedLicense` / `LicenseAssignmentDetail` structures, old/new arrays, indirect references, failed entries | Preserve evidence, investigate the meaning of the source fields, and do not infer an empty entitlement state from missing or malformed data. |
| Other script error | Exact failed action and input shape | Compare with the [input contract](input-contract.md). Use the review-required path even if the message does not begin with `Review:`. |

For zero matches, inspect **Extract User UPN**, **Actor Object ID** and **Alert Activity Time** first. Compare them with an authentic native email and the Defender source. The timestamp must represent UTC activity time to the second, not mail receipt time. Inspect the query's actual `data` array and the filter output. The one-minute delay is not an ingestion guarantee. Do not add a count-equals-one gate or silence review errors.

## 6. Connection or workbook failures

- Verify that the Defender API connection is valid and that the token has not expired or been revoked. Rotate using the approved credential procedure; never put a token in a Compose.
- Verify the Outlook and Office 365 Users connections, including the affected user's profile availability.
- In Run script, confirm the workbook path, selected script, permissions, and both text parameters. Confirm Office Scripts are enabled and the file is not being edited by another flow or administrator.
- After repairing a connection, check whether any history was already written before resubmitting. A failed action does not prove that no side effect occurred.

## 7. Recover a failed email

The original script **writes the duplicate key before Outlook sends**. Resubmitting a run can suppress the very email you are recovering.

### Preferred recovery: resend the original result

1. Open the failed run and verify that Run script returned nonempty HTML.
2. Check **Sent Items** of the sending mailbox and the recipient outcome. A timeout or failed status can have an uncertain delivery outcome; do not resend if the message was already delivered.
3. If authorized and confirmed not delivered, recover the saved confirmed email Body from the original send action, or the saved HTML fragment from Run script. Send it to the approved security mailbox using the styled wrapper if needed. Do not forward raw audit inputs or exception data.
4. Record the recovery and confirm delivery. Leave the matching history row in place.

### Alternative: reconcile a single history row

Use only when the preferred recovery is impractical and an approved replay is necessary.

1. Turn off the flow and wait for running instances to finish; reconcile any queued runs. Back up the restricted workbook.
2. Open `RecentAlerts` in Excel and identify the exact row by event/group key, user/actor identity, event timestamp and change signature. The first cell is `event:<audit or group ID>`; see [workbook columns](../workbook/README.md).
3. Remove only that row, shifting the data up. Do not add a header, delete other history, or clear the sheet.
4. Ensure there is no parallel writer. Resume the flow and resubmit the original run if source evidence remains available. Confirm the result and restore monitoring. If there is uncertainty about which row to delete, stop and investigate rather than risk corrupting suppression history.

A review notification is not a confirmed-change email. Use the [maintenance guide](maintenance.md) for any planned pause and reconcile all activity during the interval.
