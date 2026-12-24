# Power Automate deployment: original validated flow

This guide follows the operator's existing sequence. It uses **one Office Script call** and a dedicated [blank workbook](../workbook/LicenseGuard.xlsx). The script creates `RecentAlerts` automatically. Keep trigger concurrency at **one simultaneous run**; do not run a second writer against the same workbook.

The supplied original script documents two exact Run script expressions. It does **not** include the verified expressions for email extraction, profile lookup, actor object ID, activity timestamp, matching filter, Match Count or nonempty-result check. Those fields are marked **Original expression required** below. Obtain them from the existing flow/export and verify them against a sanitized test; do not paste a guessed replacement. The [input contract](input-contract.md) states what the filter must pass to the script.

| Step | Action and required configuration | Expression/configuration source |
| --- | --- | --- |
| 1 | Defender activity policy detects one `Change user license.` event | [Policy guide](defender-policy.md); verify tenant filters and alert limit |
| 2 | Defender sends its native alert to the dedicated automation mailbox | Verify native sender, subject, recipient and anti-spoofing controls |
| 3 | Outlook **When a new email arrives (V3)** watches that mailbox; concurrency = **1** | Verify folder and filters against the original flow; a shared mailbox uses a different trigger |
| 4 | Convert the full alert body to text | **Original expression required** for body input and the tenant's conversion action |
| 5 | Extract the affected user's UPN | **Original expression required**; validate against a native alert, including forwarded/duplicate labels |
| 6 | Retrieve the user profile | **Original expression required** for the profile input and the connector/action choice |
| 7 | Extract the performing actor's Entra object ID | **Original expression required**. Prove the GUID is the performer, not the affected user, tenant or application |
| 8 | Delay for audit ingestion | Preserve the working flow's delay value; document measured latency |
| 9 | Standard Defender for Cloud Apps **Get activities** | **Original expression required** for user-ID input, limit and returned array path |
| 10 | Extract the alert's **activity** timestamp | **Original expression required**; never substitute email receipt time |
| 11 | Filter the retrieved records to matching, successful license audit events; name the result `Matching_License_Event` | **Original filter expression required**. Preserve all sequence parts and the `{rawDataJson: Raw}` wrapper |
| 12 | Calculate `Match Count` for diagnostics | **Original expression required**; zero matches must reach review through the script/error path |
| 13 | Compose `SKU_Catalog` | Paste the JSON object from [sku-catalog.json](../catalog/sku-catalog.json), then maintain it as described in [catalog guidance](../catalog/README.md) |
| 14 | Excel Online (Business) **Run script** on the blank workbook | Paste the [original script](../office-scripts/LicenseGuard.ts); exact `matched` and `catalog` expressions appear below |
| 15 | Check whether Run script returned a nonempty string | **Original condition expression required**; empty means duplicate or unchanged, not an error |
| 16 | Send the nonempty result as HTML to fixed authorized recipients | **Original result-expression/Send action mapping required**; [examples](../templates/README.md) show script output |
| 17 | On processing failure, send a fixed review-required notice to the security owner | **Original run-after/error mapping required**; do not expose raw email/audit content or mark a failure as no change |

The two expressions present in the original script's deployment comment are:

```text
matched = string(body('Matching_License_Event'))
catalog = string(outputs('SKU_Catalog'))
```

Enter each right-hand expression into the matching **Run script** parameter. `SKU_Catalog` must be a JSON object keyed by lowercase SKU GUIDs; the catalog is not read from Excel. The `matched` value must serialize an array of objects with `rawDataJson` objects. Do not rename those two actions without updating the expressions.

For a local dry run, copy the `matched` array and `catalog` object from [assignment.json](../samples/assignment.json) into the two string parameters on a **disposable** copy of the workbook. The result should contain `Assigned`, and the script should create `RecentAlerts`. The sample's `synthetic` and `expected` fields are documentation metadata, not script input.

Send the script's nonempty return as HTML. The original implementation produces a compact fragment with the affected user, changes, actor and UTC time. [Rendered examples](../templates/README.md) are from that exact source. A thrown `Review:` error is a processing failure and needs the review-required branch. Empty output is a valid suppression result. Never send a confirmed-change email from an alert when the script failed.

The history key is stored before Outlook delivery. If Send fails, do not simply rerun the script: it may return `''` because the key was already reserved. Follow [recovery](troubleshooting.md). Do not add acknowledgement actions or a pending queue to this flow.

**Deployment completion gate:** fill the original-expression slots above, confirm the actual email and Defender `rawDataJson` shape, then complete the [tenant acceptance matrix](validation.md). The supplied text cannot establish those exact mappings. The [Microsoft Outlook connector](https://learn.microsoft.com/en-us/connectors/office365/), [Defender connector](https://learn.microsoft.com/en-us/connectors/cloudappsecurity/) and [Office Scripts flow integration](https://learn.microsoft.com/en-us/office/dev/scripts/develop/power-automate-integration) document service capabilities, but do not supply this tenant's tested expressions.
