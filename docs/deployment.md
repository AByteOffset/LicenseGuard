# Power Automate deployment: original license-change flow

This guide uses configuration **recorded in the original working flow's notes**. It is not independently verified by this repository. The `Alert_Activity_Time` expression is **reconstructed** because its original expression was unavailable. Validate all native-email and connector bindings in a real tenant before production use; follow the [acceptance matrix](validation.md). The flow uses one [Office Script](../office-scripts/LicenseGuard.ts) and a [blank workbook](../workbook/LicenseGuard.xlsx). The script creates `RecentAlerts` automatically.

## Defender policy and Outlook trigger

Create a Defender for Cloud Apps activity policy for `Change user license.` using the [policy guide](defender-policy.md). Send native alerts to the automation mailbox. Add Outlook **When a new email arrives (V3)** with these **recorded** settings:

| Setting | Value |
| --- | --- |
| Folder | Inbox |
| Sender | `no-reply@cloudappsecurity.com` |
| Subject | `Defender for Cloud Apps: New policy match detected` |
| Importance | Any |
| Split on | Enabled |
| Concurrency control | Enabled |
| Degree of parallelism | 1 |
| Maximum waiting runs | 10 |

Verify the sender and subject on an authentic native alert in the tenant. A shared-mailbox trigger is a different action and needs separate validation. Keep only one simultaneous run against the workbook.

## Extract the alert fields

Add **Content Conversion — HTML to text** named `Affected_User`. Set its input to the Outlook trigger **Body**. Add Compose `Extract_User_UPN` with this **recorded** expression:

```text
trim(first(split(last(split(body('Affected_User'),'Change user license: for user')),'App:')))
```

Add **Get user profile (V2)** with **User** set to this **recorded** expression:

```text
outputs('Extract_User_UPN')
```

Add Compose `Actor_Object_ID` with this **recorded** expression:

```text
if(contains(toLower(triggerOutputs()?['body/body']),'id%3a'),first(split(last(split(toLower(triggerOutputs()?['body/body']),'id%3a')),'%2csaas')),first(split(last(split(toLower(triggerOutputs()?['body/body']),'id:')),',saas')))
```

Confirm in a restricted tenant test that the extracted GUID is the **performing administrator's Entra object ID**, rather than the affected user's or application's ID. The profile step resolves the affected user; it does not identify the actor. These expressions depend on native message wording and marker order.

## Retrieve and correlate audit activities

Add **Delay** for **1 minute**. Add the standard Microsoft Defender for Cloud Apps **Get activities** action, named `Get_Defender_for_Cloud_Apps_activities`. Set actor identity to this **recorded** expression and retrieval limit to **100**:

```text
outputs('Actor_Object_ID')
```

Its **recorded** response array path is `body('Get_Defender_for_Cloud_Apps_activities')?['data']`. Verify the exact action fields and returned `rawDataJson` in the tenant. The minute is an ingestion allowance, not a guarantee.

Add Compose `Alert_Activity_Time`. The following is **reconstructed, not recorded**, and requires real-tenant verification. It extracts text between `Activity time:` and `Alert ID:`, normalizes CR/LF and surrounding whitespace, and expects output such as `Wed, 23 Dec 2026 19:52:37 UTC`:

```text
trim(replace(replace(replace(first(split(last(split(body('Affected_User'),'Activity time:')),'Alert ID:')),decodeUriComponent('%0D'),''),decodeUriComponent('%0A'),' '),'  ',' '))
```

The [synthetic native-email examples](../samples/native-alerts/README.md) exercise this expression locally. Verify marker text, wrapping, locale, timezone and seconds against a real native alert. Use **activity time**, never email receipt time.

Add **Filter array** named `Matching_License_Event`. Set **From** to this **recorded** expression:

```text
body('Get_Defender_for_Cloud_Apps_activities')?['data']
```

Set **advanced mode** to the following **recorded** expression:

```text
@and(
  equals(toLower(coalesce(item()?['rawDataJson']?['ObjectId'],'')),toLower(outputs('Extract_User_UPN'))),
  equals(item()?['rawDataJson']?['Operation'],'Change user license.'),
  equals(item()?['rawDataJson']?['ResultStatus'],'Success'),
  equals(concat(formatDateTime(coalesce(item()?['rawDataJson']?['CreationTime'],'1900-01-01T00:00:00Z'),'ddd, dd MMM yyyy HH:mm:ss','en-US'),' UTC'),outputs('Alert_Activity_Time'))
)
```

Preserve **all** matching records for `additionalDetails` fragment reconstruction. Do not restrict processing to exactly one record. The filter's `ObjectId`, operation, success status and exact activity-time assumptions must be checked against actual tenant data and the [input contract](input-contract.md).

Add Compose `Match_Count` with this **recorded** expression, for diagnostics only:

```text
length(body('Matching_License_Event'))
```

There is no count-equals-one gate. Zero matches reach the script, which raises a review error.

## Run the script and notify

Add Compose `SKU_Catalog` containing the JSON object from [sku-catalog.json](../catalog/sku-catalog.json). Keys are lowercase SKU GUIDs; follow the [catalog maintenance guide](../catalog/README.md).

Upload the blank workbook to restricted OneDrive for Business or SharePoint. Paste the complete original [Office Script](../office-scripts/LicenseGuard.ts) into Excel for the web. Add Excel Online (Business) **Run script** named `Run_script`, select that workbook and script, then set its parameters to the right-hand expressions below. These expressions were **recorded**:

```text
matched = string(body('Matching_License_Event'))
catalog = string(outputs('SKU_Catalog'))
```

`matched` must serialize an array of `{rawDataJson: Raw}` objects. The script returns HTML, `''` for unchanged or duplicate evidence, or a `Review:` error for unresolved evidence.

Add **Condition** with this **recorded** expression on the left, **is equal to**, Boolean **true** on the right:

```text
not(empty(body('Run_script')?['result']))
```

**True:** add Outlook **Send an email (V2)**. Set **To** to your authorized security mailbox and **Subject** to `LicenseGuard — User License Change Notification`. In **Body**, select the expression editor and paste the complete [confirmed-notification expression](../templates/confirmed-notification-expression.txt). It wraps `body('Run_script')?['result']` in the genericized version of the original styled email; do not escape the script's already-escaped HTML again. Alternatively use the [HTML wrapper](../templates/confirmed-notification.html) in HTML/code view, replacing `LICENSEGUARD_SCRIPT_RESULT` with the dynamic **result** token from `Run_script`. Do not send the literal placeholder. The Defender link opens the general portal, not a fabricated activity-specific URL. The branded wrapper is reconstructed from the tested layout; confirm rendering in your mail client. **False:** no action. An empty result is suppression only after `Run_script` succeeds.

Configure a **separate review-required email** with **Configure run after** set for `Run_script` **has failed**, **is skipped**, and **has timed out**. Verify in a test run that an earlier extraction or retrieval failure also reaches this review email; if the action chain skips `Run_script`, the skipped status should trigger it. Use a fixed [review template](../templates/README.md), restricted recipients and run/alert identifiers; keep raw audit data out of the email. Exact original run-after settings were not supplied, so this failure mapping requires tenant validation. Never treat a script error as empty output or send a confirmed notice from the alert alone.

For a local script dry run, use only the `matched` array and `catalog` object from [assignment.json](../samples/assignment.json) on a **disposable** workbook copy. The script reserves history before Outlook delivery. If sending fails, a simple rerun may return `''`; follow [recovery](troubleshooting.md). Local tests do not certify Power Automate, native message formatting or audit coverage. Service references: [Outlook connector](https://learn.microsoft.com/en-us/connectors/office365/), [Defender connector](https://learn.microsoft.com/en-us/connectors/cloudappsecurity/), [Office Scripts flow integration](https://learn.microsoft.com/en-us/office/dev/scripts/develop/power-automate-integration).
