# Power Automate deployment — native alert email

**Primary path:** Defender policy → native alert email → automation mailbox → **When a new email arrives (V3)** → extract target UPN, activity UTC time and actor Entra object ID → ingestion delay → standard Defender activity retrieval → matching successful audit records → Office Script with workbook catalog → confirmed-change or review-required HTML notification.

Manual enrichment is recovery only. No direct Defender trigger, additional hosting, premium connector, directory lookup or new dependency is required. The workbook already supplies the SKU catalog; do not add a redundant List rows action.

## 1. Setup and compatibility

Use a licensed automation **user mailbox** for V3, a restricted workbook location, fixed internal recipients, and the standard Outlook, Defender and Excel connections. V3 monitors its connection's user mailbox; a shared mailbox requires the separate shared-mailbox V2 trigger and is an optional variant. Confirm entitlements, DLP, and Office Scripts availability.

Upload `workbook/LicenseGuard.xlsx`, retain `Catalog` and `History`, paste the complete generated `office-scripts/LicenseGuard.ts` into Excel Automate and save as `LicenseGuard`. For a dry run, use a **copy** of the workbook and `samples/mailbox-assignment.json`: run the script with `command=process`, `alertJson` set to the JSON text of the fixture's `alert` object, `recordsJson` set to the JSON text of its `records` array, `finalAttempt=true`, `coverage=bounded`, `ackJson=[]`, and `nowIso=2026-12-01T12:06:00.000Z`. The expected pending notice is a license assignment; inspect the disposable workbook's History row. These two JSON parameters are strings, not file paths. Preserve production History during upgrades.

Complete the [compatibility checklist](compatibility-checklist.md) against an authorized test alert and actual connector response from your tenant. If you already have validated extraction selectors, use them. The example labels below are **synthetic mapping fixtures**, not universal native Defender labels. Configure the actual binding once; do not leave identities blank as a normal deployment mode.

## 2. Defender policy and trigger

Follow [policy setup](defender-policy.md): single-activity **Change user license.**, native alert email to the automation mailbox. Do not associate the direct Defender Power Automate trigger with the same policy.

First capture a native email from one authorized test change and inspect a standard Defender activity retrieval in a test flow. Record the actual sender, subject, affected-user field, activity timestamp, actor object ID, response array path and record wrapper in your restricted deployment notes. Confirm each identity against the Defender audit view; do not commit the real payload. Then create `LicenseGuard - Monitor`, Outlook **When a new email arrives (V3)**. Folder: automation mailbox Inbox receiving alerts directly. From: verified native sender from your accepted test alert. Subject Filter: unique policy text verified in the actual subject. Only with Attachments: No. Include Attachments: No. Trigger concurrency: enabled, degree **1**.

Sender/subject filters scope the flow; they do not authenticate messages. Use existing Exchange anti-spoofing controls and restrict delivery of purported native alerts to this channel. Do not accept forwarded/replied copies as native evidence. Moving old messages to a watched folder is not reliable replay; resubmit the flow or use recovery.

Initialize Object variable `Batch` to `json('{}')`. Put subsequent actions inside Scope `Process_and_deliver` so extraction/retrieval errors reach section 7. Rename actions before inserting expressions. Expression-tab values have no `@{...}` wrapper; advanced Filter array syntax below includes its required `@`.

## 3. Extract the alert fields

Retain existing validated HTML selectors if available. For a text-label binding, use standard Content Conversion **Html to text**, name `Alert_text`, Content = V3 **Body** token, normally `triggerBody()?['body']`. This connector is Preview; validate availability and conversion behavior. Never parse truncated `bodyPreview`.

Use one Compose, `Alert_fields`, with object properties below, entering expression values through the designer:

| Property | Value |
| --- | --- |
| `schema` | literal `licenseguard/mail-v1` |
| `id` | `coalesce(triggerBody()?['internetMessageId'],triggerBody()?['id'])` |
| `target` | first expression below |
| `actor` | second expression below |
| `time` | third expression below |

These selectors match `samples/native-alert-email.txt`; substitute the exact markers/boundaries from your verified native alert:

```text
if(equals(length(split(body('Alert_text'),'Affected user UPN: ')),2),toLower(trim(first(split(last(split(body('Alert_text'),'Affected user UPN: ')),decodeUriComponent('%0A'))))),'')
```

```text
if(equals(length(split(body('Alert_text'),'Actor object ID: ')),2),toLower(trim(first(split(last(split(body('Alert_text'),'Actor object ID: ')),decodeUriComponent('%0A'))))),'')
```

```text
if(equals(length(split(body('Alert_text'),'Activity time (UTC): ')),2),trim(first(split(last(split(body('Alert_text'),'Activity time (UTC): ')),decodeUriComponent('%0A')))),'')
```

Require each marker exactly once. Conversion can wrap lines, uppercase headings and append `[mailto:...]` to links. A split label/value or decorated UPN needs a verified selector for that structure; do not delete arbitrary text until it resembles an identity. Time must be UTC ISO, such as `2026-12-01T12:00:00.000Z`. For a known local format use `convertTimeZone` with the verified source zone and `yyyy-MM-ddTHH:mm:ss.fffZ` output. Never append `Z` to an unknown timezone or substitute receipt time.

Add Condition `Fields_present`:

```text
and(not(empty(outputs('Alert_fields')?['id'])),contains(outputs('Alert_fields')?['target'],'@'),equals(length(outputs('Alert_fields')?['actor']),36),not(empty(outputs('Alert_fields')?['time'])))
```

No: send the fixed review message in section 7. Yes: continue. The script additionally validates GUID actor, UPN and UTC time; this guard is not the full validator. `id` is the native message reference, not an audit transaction ID. Never populate audit `correlationId` from the mailbox ID or Defender alert grouping key. Notifications display the message ID as the alert reference, allowing retrieval of the original native alert.

## 4. Delay, retrieve and correlate candidates

In Yes add Delay: 5 Minutes. Then standard Defender for Cloud Apps **Get Defender for Cloud Apps activities**, name `Get_activities`: Microsoft Entra ID User ID = `outputs('Alert_fields')?['actor']`, Limit = `100`.

Five minutes is an adjustable default, not an ingestion SLA. The primary path uses one delay and one query. Add polling only if tenant measurements justify it. Missing evidence generates review and can be resolved through later resubmission.

Add Filter array `Matching_records`, From:

```text
coalesce(body('Get_activities')?['data'],json('[]'))
```

Use your verified connector field paths. The exact example below assumes **object-valued `rawEventData` containing Graph-style fields**, including one target with a UPN. This is a supported synthetic test profile, not a universal documented Defender payload:

```text
@if(equals(length(coalesce(item()?['rawEventData']?['targetResources'],json('[]'))),1),and(contains(createArray('success','succeeded'),toLower(coalesce(item()?['rawEventData']?['result'],''))),contains(createArray('change user license','change user license.','update user','update user.','set license properties','set license properties.'),toLower(coalesce(item()?['rawEventData']?['activityDisplayName'],''))),equals(toLower(coalesce(item()?['rawEventData']?['initiatedBy']?['user']?['id'],'')),outputs('Alert_fields')?['actor']),equals(toLower(coalesce(item()?['rawEventData']?['targetResources']?[0]?['userPrincipalName'],'')),outputs('Alert_fields')?['target']),greaterOrEquals(ticks(coalesce(item()?['rawEventData']?['activityDateTime'],'1900-01-01T00:00:00Z')),ticks(addMinutes(outputs('Alert_fields')?['time'],-10))),lessOrEquals(ticks(coalesce(item()?['rawEventData']?['activityDateTime'],'1900-01-01T00:00:00Z')),ticks(addMinutes(outputs('Alert_fields')?['time'],10)))),false)
```

This retains successful license changes and related user-update/license-property records for the same actor and target within ±10 minutes. **Do not filter for the presence of AssignedLicense or ModifiedProperties:** sequence events may have only `additionalDetails`. Keep all matching candidates, not just the first. The script rechecks correlation and detects ambiguity after reconstruction.

For direct Graph records remove the `rawEventData` segment. For UAL use `ResultStatus`, `Operation`, `CreationTime`, `ObjectId`, and a **proven actor-object-ID field**. `UserId` is often a UPN and cannot be compared to the email GUID as the same identifier. If the GUID is absent, that binding is unresolved until explicitly mapped. Do not assume the query actor proves each record's initiator. A JSON-string wrapper may need a Select/json conversion only when your actual binding requires it; do not add one for supported object responses. Unsupported/malformed metadata must reach review.

Check the original retrieval size before filtering; the standard action does not expose complete paginated audit search.

## 5. Process records and catalog

Run Excel Online (Business) **Run script**, name `Process`, on the existing workbook/script:

| Parameter | Value |
| --- | --- |
| `command` | literal `process` |
| `alertJson` | `string(outputs('Alert_fields'))` |
| `recordsJson` | `string(body('Matching_records'))` |
| `finalAttempt` | boolean `true` |
| `coverage` | expression below |
| `ackJson` | literal `[]` |
| `nowIso` | `utcNow()` |

```text
if(or(greaterOrEquals(length(coalesce(body('Get_activities')?['data'],json('[]'))),100),equals(body('Get_activities')?['hasNext'],true)),'limited','bounded')
```

`bounded` means a validated bounded candidate query, **not complete tenant coverage**. A saturated/continuing response is `limited` and produces review. Use `unknown` or the failure branch for an unrecognized schema; never force `complete` to suppress warnings.

The adapter reads the workbook Catalog and passes it with the records to the pure processor. The script reconstructs complete sequences, compares license states, suppresses retained duplicate keys, and persists escaped notifications. Unresolved evidence produces review; a known delta can accompany review when other evidence is incomplete.

Set `Batch` to `json(body('Process')?['result'])`. Run script returns a JSON string.

## 6. Send, acknowledge and drain

Retain the existing durable delivery loop. Do until: `equals(variables('Batch')?['pending'],0)`, Count `10`, Timeout `PT30M`:

1. Apply to each `For_each_notification`: `variables('Batch')?['notifications']`, concurrency disabled.
2. Inside: Outlook **Send an email (V2)**, `Send_notification`, fixed internal recipient, Subject = `items('For_each_notification')?['subject']`, HTML Body = `items('For_each_notification')?['html']`. Insert Body in code/HTML view. Do not double-escape or append raw data.
3. After successful send: Delay 5 Seconds, Run script `Acknowledge`, `command=ack`, `ackJson=string(createArray(items('For_each_notification')?['key']))`, `nowIso=utcNow()`, other parameters defaulted. Run-after requires send success.
4. Outside Apply to each, inside Do until: Delay 5 Seconds, Run script `Drain`, `command=drain`, `nowIso=utcNow()`, other defaults. Set Batch = `json(body('Drain')?['result'])`.

At most 20 pending notices return per call. Storage/acknowledgement is for recovery, not another audit-query stage. Use retry policy None for send and script mutations, reconciling uncertain outcomes explicitly. Send and ack are not transactional; replay can duplicate mail. Use one writer per workbook, including manual recovery. Do not increase concurrency to drain a backlog.

## 7. Review-required and failure handling

Validly parsed but unresolved alerts use the script's escaped review HTML. Missing extracted fields use a fixed internal message in the No branch:

```html
<h2>LicenseGuard — review required</h2>
<p>The native alert could not be resolved automatically. Inspect the original alert in the automation mailbox and its flow run. No license change has been confirmed by this run.</p>
```

Include `workflow()?['run']?['name']` as a trusted run reference. Do not echo the full native body or unescaped extracted fields. Add Scope `Review_failure`, run after `Process_and_deliver` **failed or timed out**, to send the same review message and Terminate Failed. This covers invalid dates, connector errors and script failures. If failure followed a send, investigate possible delivery before retrying. Early failure messages are not workbook-deduplicated and resubmission may repeat them.

Keep native flow failure notifications and owner review: a failed Outlook connection cannot reliably send its own failure email. Restrict mailbox, flow history and workbook access. Enable secure inputs/outputs for identity/evidence-bearing actions where available.

## 8. Manual enrichment and recovery flow

**Recovery only.** First correct extraction/connection problems or allow more ingestion time, then resubmit the original flow run. Retained audit keys suppress already-sent deltas; a prior review does not suppress later resolved evidence. Never replace event time with receipt time.

If automatic retrieval still cannot resolve evidence, use an instant flow with Text inputs `AlertJson`, `RecordsJson`, `Coverage`. Put their dynamic-content tokens in Compose `Manual_alert`, `Manual_records`, `Manual_coverage` (do not assume generated input keys). Run the same script: `command=process`, `alertJson=outputs('Manual_alert')`, `recordsJson=outputs('Manual_records')`, `coverage=outputs('Manual_coverage')`, `finalAttempt=true`, `nowIso=utcNow()`, and reuse the delivery block.

Pause Monitor and wait for active runs before manual recovery/editing. Supply authorized exports in a [supported format](input-contract.md), retaining all sequence parts in one batch. Use `complete` only for an independently reconciled export, otherwise `unknown`. Preserve source IDs/timestamps; missing states never become `[]`. See [troubleshooting](troubleshooting.md) for uncertain sends and pending `drain` recovery. Resume Monitor after recovery and reconcile the pause interval from native mail/audit records.

No HTTP integration, Azure service or premium connector is required. Complete [schema compatibility](compatibility-checklist.md) and [tenant acceptance](validation.md) before relying on the flow. Local tests do not certify native email labels, live connector schemas or delivery.
