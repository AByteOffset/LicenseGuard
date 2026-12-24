# Power Automate deployment

This guide builds flows in the designer; no tenant-bound solution package or premium connector is required for the baseline. All action names below are intentional: rename actions **before** pasting expressions. Paste expressions in the **Expression** tab without surrounding `@{...}`. Designer-generated internal names must match the underscore names used here.

## 1. Prerequisites and deployment gate

- Microsoft 365 commercial tenant with Defender for Cloud Apps entitlement, app connection/audit collection, Power Automate rights for the selected standard connectors, and Office Scripts enabled for the connection identity. Verify your actual subscriptions and DLP policies; Standard does not mean unlicensed/free.
- A restricted workbook location, a licensed automation account, an authorized sender mailbox, fixed internal security/operations recipients, and a backup owner.
- Read [security](../SECURITY.md), [research](research.md), and [input contract](input-contract.md). Do not use Global Administrator as a runtime identity.
- Upload `workbook/LicenseGuard.xlsx`, retain table names `History` and `Catalog`, and save the entire generated script as `LicenseGuard` in Excel Automate. Test Save/Run in the Office Scripts editor. Leave the empty History row alone; the adapter removes it.
- Run a **disposable copy** with `command=process`, the `alert` and `records` portions of `samples/assignment.json` as JSON strings, `finalAttempt=true`, `coverage=complete`. Expect one assignment notice. Run `drain` to verify persistence. Discard the test workbook; use the clean template for deployment.

For authentication, use the credential type requested by the supported connector dialog. The Defender connector reference still documents an API key, while newer API documentation recommends OAuth. If your tenant cannot establish this connection, stop automatic alert intake and use the manual flow with authorized exports; do not disable tenant security controls. See [research discrepancy](research.md#authentication-documentation-discrepancy).

## 2. Build automatic alert intake

Create an automated cloud flow, `LicenseGuard - Monitor`. Select Defender for Cloud Apps **When an alert is generated**. In trigger Settings enable concurrency control with degree **1**. Filter to the LicenseGuard policy by associating only that policy with the flow; for additional protection use this trigger condition after replacing the placeholder locally:

```text
@equals(triggerBody()?['ProviderPolicyId'],'REPLACE_WITH_YOUR_POLICY_ID')
```

This is a trigger condition, so the leading `@` is required here. Never commit the real policy ID. Do not use a broad tenant-wide alert trigger without this scope.

Initialize these variables at the top level:

| Name | Type | Initial value |
| --- | --- | --- |
| `Records` | Array | expression `json('[]')` |
| `Attempt` | Integer | `0` |
| `Batch` | Object | expression `json('{}')` |

Add five Compose actions with these exact names. The **safe baseline** values are empty strings for the first four, and `json('[]')` for the fifth:

| Compose action | Meaning |
| --- | --- |
| `ActorQueryId` | Verified performing administrator's Entra object ID used for activity retrieval |
| `ActorEvidenceId` | Same actor, represented exactly as the audit records use it (UPN or object ID) |
| `TargetEvidenceId` | Verified affected user identity as the records use it |
| `AuditCorrelationId` | Actual audit transaction ID, when independently established |
| `AuditEventIds` | Array of actual audit record IDs explicitly linked to this alert |

With empty values the flow still works: it emits a review notification with the Defender alert ID, without inventing an actor or delta. Configure automatic enrichment only after completing section 3.

Add Compose `Alert` with:

```text
setProperty(setProperty(setProperty(setProperty(setProperty(triggerBody(),'actor',outputs('ActorEvidenceId')),'target',outputs('TargetEvidenceId')),'correlationId',outputs('AuditCorrelationId')),'eventIds',outputs('AuditEventIds')),'time',formatDateTime(triggerBody()?['StartTimeUtc'],'yyyy-MM-ddTHH:mm:ss.fffZ'))
```

This copies the supported Defender trigger envelope and adds only your verified identity/link bindings. Invalid/missing event time must fail visibly, not fall back to `utcNow()`.

Create Scope `Process_and_deliver` for sections 4–6. Keep all workbook actions within this one serialized flow. Configure Excel **Run script** actions with the same Location, Document Library, File identifier, and saved Script. Changing script parameters can require removing/re-adding a Run script action to refresh its fields.

## 3. Certify the evidence binding before automatic enrichment

The public connector schema describes account entities but not a universal actor/target role selector. There is intentionally no fabricated `triggerBody()?['AdministratorId']` expression.

1. In a test tenant, perform an authorized test change and inspect that policy's alert and underlying audit records. Keep captures outside Git. Match record ID, operation, event time, actor and target in the portal.
2. Inspect `Entities` and any activity references. Determine whether a particular account entity is the actor, target, or merely related. Repeat with another administrator and another target, a self-change, an app-initiated change, and multiple entities. Do not select `first(Entities)` blindly.
3. One possible **tenant-validated** binding is a policy that always emits exactly one account entity and whose account is proven to be the performing administrator. Add Filter array `Actor_accounts`, From `coalesce(triggerBody()?['Entities'],json('[]'))`, advanced condition:

   ```text
   @and(equals(item()?['Type'],'account'),not(empty(item()?['AadUserId'])))
   ```

   In a Condition require `equals(length(body('Actor_accounts')),1)` before evaluating `first(...)`. In that branch, the query ID expression is `first(body('Actor_accounts'))?['AadUserId']`. This identifies a candidate account, **not proof of its role**. Only use it for `ActorQueryId` after the above validation. The other branch must retain blank values and route to review. To implement branches, replace the corresponding Compose with a top-level String variable initialized to empty, set it in the verified branch, and replace `outputs('ActorQueryId')` below with `variables('ActorQueryId')`.
4. Set the actor and target **evidence identities** from verified source fields or an approved mapping maintained outside this repository. For a Graph binding, the actor evidence ID can equal the query GUID. A UAL binding may require its UPN instead. `CompromisedEntity` is not a safe default target. Do not infer identity from a display name.
5. Inspect a **Get Defender for Cloud Apps activities** response. If its `data` array contains a supported shape in [input contract](input-contract.md), use it unchanged. If not, implement an explicit normalization mapping and a synthetic regression fixture first. A plain summary with no old/new properties is insufficient. The `rawEventData` wrapper is supported only if your actual data contains it.
6. If reliable automatic binding is unavailable, keep the baseline and use section 8 for manual enrichment. An administrator can deploy this mode independently without guessing undocumented fields.

Only set `AuditCorrelationId` or `AuditEventIds` from a proven audit link. Never map Defender `CorrelationKey` to the audit correlation ID. If no strong link exists, the processor requires actor + target + event time and labels the match heuristic.

## 4. Bounded retrieval of delayed records

Inside the scope add a Condition:

```text
not(empty(outputs('ActorQueryId')))
```

In the Yes branch add a **Do until** with exit condition `greaterOrEquals(variables('Attempt'),3)`, Count `3`, Timeout `PT40M`. Inside it, in order:

1. **Delay**: unit Minute; count expression:

   ```text
   if(equals(variables('Attempt'),0),2,if(equals(variables('Attempt'),1),5,15))
   ```

2. Defender **Get Defender for Cloud Apps activities**, rename `Get_activities`. Microsoft Entra ID User ID = `outputs('ActorQueryId')`; Limit = `100`.
3. Compose `Combined_records`:

   ```text
   union(variables('Records'),coalesce(body('Get_activities')?['data'],json('[]')))
   ```

4. Set variable `Records` to `outputs('Combined_records')`. The intermediate Compose avoids a self-reference restriction on Set variable.
5. Increment variable `Attempt` by `1`.

The No branch does nothing; the empty evidence set reaches the processor. In the Yes branch this samples at approximately +2, +7, and +22 minutes after flow execution begins. This deliberately adds latency and, with concurrency 1, limits throughput; use only for low volume. Backlogs require manual reconciliation, not increasing concurrency. The connector action does not expose a complete paginated audit search. Repeating a query is not proof of completeness. Set `coverage=limited` for this route, even when fewer than 100 items return.

The union keeps distinct fragments across retrievals but cannot recover missing older pages. If it exceeds 100 records or the payload limit, processing fails visibly. Do not use `take(...,100)` to hide overflow; retrieve a scoped export and follow recovery. Failed retrievals go to the failure scope in section 7. Optionally reduce delay after successful tenant measurements, and record the resulting blind window.

## 5. Process and parse

After the Condition, add Excel Online (Business) **Run script**, name `Process`. Parameters:

| Field | Value / expression |
| --- | --- |
| `command` | literal `process` |
| `alertJson` | `string(outputs('Alert'))` |
| `recordsJson` | `string(variables('Records'))` |
| `finalAttempt` | boolean `true` |
| `coverage` | literal `limited` (or `unknown` for the baseline) |
| `ackJson` | literal `[]` |
| `nowIso` | `utcNow()` |

Set variable `Batch` to:

```text
json(body('Process')?['result'])
```

`retry` and `issues` are diagnostic outputs, not proof of delivery. This flow has already exhausted its bounded retrieval attempts, so it sends the resulting manual-review notice alongside any confirmed deltas. Do not repeat forever until `retry=false` because limited source coverage intentionally remains an issue.

## 6. Sequential send, acknowledgement, and drain

Add a **Do until** with exit condition `equals(variables('Batch')?['pending'],0)`, Count `10`, Timeout `PT30M`. Its body may execute once even when the initial queue is empty; the empty Apply to each is harmless.

1. **Apply to each**, name `For_each_notification`, input:

   ```text
   variables('Batch')?['notifications']
   ```

   Disable loop concurrency (sequential execution).
2. Within that loop, Office 365 Outlook **Send an email (V2)**, name `Send_notification`. Use a fixed authorized security mailbox/distribution list in **To**, never an address taken from audit data. Subject and HTML Body:

   ```text
   items('For_each_notification')?['subject']
   ```

   ```text
   items('For_each_notification')?['html']
   ```

   Insert the Body expression using the email editor's HTML/code view. Do not HTML-escape it again, append raw audit text, or use notification actor/target fields as recipients. For shared mailbox sending, use the corresponding shared-mailbox V2 action and approved Send As rights.
3. Still inside the loop, add **Delay**, 5 Seconds, then Run script `Acknowledge`. Configure its default run-after to require the send chain to succeed. Parameters: `command=ack`, `ackJson` below, `nowIso=utcNow()`, all other parameters at defaults:

   ```text
   string(createArray(items('For_each_notification')?['key']))
   ```

4. Outside Apply to each but inside Do until, Delay 5 Seconds, then Run script `Drain`: `command=drain`, `nowIso=utcNow()`, remaining defaults. Set `Batch` to:

   ```text
   json(body('Drain')?['result'])
   ```

New pending rows are durable before sending. Replayed `process` or `drain` returns pending rows again. Exact returned keys are opaque strings: never rebuild, trim or hash them in the flow. `ack` is idempotent for already-sent retained keys, and rejects unknown keys.

Use retry policy **None** for the send action and script mutations in this initial deployment. On uncertain send outcome, follow recovery instead of silently multiplying sends. Explicit retries still cannot ensure exactly-once mail. Five-second spacing reduces script bursts but does not eliminate service throttling. Budget approximately one Process, one Ack per notice, and one Drain per batch; other flows using the same account share platform limits.

## 7. Operational failure path

Add Scope `Failure` after `Process_and_deliver`. Configure run after **has failed** and **has timed out** only. Send a separate fixed-recipient operations email: subject `[LicenseGuard] Flow failure — investigation required`, body containing a fixed message and the expression `workflow()?['run']?['name']` as the run ID. Avoid including raw failed-action inputs or credentials. Follow it with **Terminate**, status Failed.

Move `Alert` construction and identity mapping into the monitored scope where designer dependencies permit, or add an equivalent failure branch for those earlier actions; malformed alert time must also reach operations. Turn on native flow failure notifications and review run history daily: if the Outlook connection itself fails, a failure email through that same connection is not an independent health signal. Defender's own policy alert/email remains available as a separate detection source.

Use secure inputs/outputs on trigger/action data that contains identities or evidence where available, including Process, Set Batch, send and ack. Restrict run-history access. Secure output on one action does not automatically protect every downstream action.

## 8. Manual enrichment and recovery flow

Create an instant cloud flow `LicenseGuard - Manual` with **Manually trigger a flow** and three Text inputs, in this order: `AlertJson`, `RecordsJson`, `Coverage`. Add a Choice/Text `Command` input only if needed; a separate recovery copy can hardcode `drain`.

**Stop Monitor, wait for all active runs to finish, and close Excel editing before running Manual.** Concurrency 1 on two flows does not serialize them against each other.

Use trigger dynamic-content tokens to place the three input values into Compose actions named `Manual_alert`, `Manual_records`, `Manual_coverage`. This avoids assuming generated input keys such as `text_1`, which vary by designer. Use Run script `Process` with `command=process`, `alertJson=outputs('Manual_alert')`, `recordsJson=outputs('Manual_records')`, `coverage=outputs('Manual_coverage')`, `finalAttempt=true`, `nowIso=utcNow()`. Copy the exact parse, send/ack/drain and failure blocks from sections 5–7.

In the Defender/Purview/Entra portal, obtain authorized underlying records for the alert, including related Update user and license-property events. Preserve IDs and UTC event times. Supply the supported raw JSON array, or convert **only verified fields** to `licenseguard/v1`. CSV exports are not directly accepted: read each `AuditData` JSON value and form the array shown in `samples/ual-wrapper.json`. Do not convert absent snapshots into `[]`. Keep evidence in your approved restricted incident store, outside this repository.

Set `Coverage` to `complete` only if you checked the relevant query scope, all result pages, and the required old/new records. Otherwise use `unknown` and accept a review notice. A prior review notification does not suppress later confirmed deltas. For more than 100 records, preserve complete transactions in separate batches; never split one transaction across independent process calls expecting the script to cache raw fragments.

For pending-mail recovery, hardcode `command=drain` with other inputs defaulted and reuse the delivery loop. Check possible previous delivery before resending. Restart Monitor only after the manual flow finishes and the workbook is consistent. Document the pause interval and reconcile alerts received during it.

## 9. Optional wider audit retrieval

If the standard connector cannot supply the evidence needed, a separately authorized premium HTTP/custom-connector integration may call the Defender activity API, or another approved audit source. This release deliberately includes no API secret, Azure host, or unsupported HTTP workaround. A future adapter must implement documented pagination/continuation, throttling, bounded windows, actual audit linking, and the same input contract. Never claim the standard action's 100 returned items constitute complete audit coverage. See [API filtering](https://learn.microsoft.com/en-us/defender-cloud-apps/api-activities) and [scan pagination](https://learn.microsoft.com/en-us/defender-cloud-apps/api-activities-investigate-script).

## 10. Go-live

Complete [validation](validation.md), verify delivery and review queues with the actual recipients, confirm one-writer ownership, record the catalog version and connection renewal procedure, then activate the policy. Keep native Defender alerting enabled. Review the first week of operation daily; any untested payload shape remains a manual-review case.
