# LicenseGuard — step-by-step deployment

Build the original license-monitoring automation from scratch, even if this is your first Power Automate cloud flow. No flow ZIP to import, custom server, Azure hosting or premium HTTP action is required by this design.

**Before you start:** review the [prerequisites](QUICK_START.md#prerequisites). You need Defender for Cloud Apps, an automation mailbox, Power Automate, and Excel for the web with Office Scripts. Use your own authorized accounts and an approved test user. Build and test in an isolated mailbox or approved non-production scope before allowing live operational alerts. All example addresses below are fictional.

This tutorial preserves the recorded working flow and its unchanged Office Script. The timestamp extraction is **reconstructed, not recorded**, and the review branch's exact original run-after settings were not supplied. Validate both, along with the native alert and audit mappings, before relying on the solution.

## What you will build

```mermaid
flowchart TD
    A[Defender activity policy] --> B[Native alert email]
    B --> C[3. When a new email arrives V3]
    C --> D[4. Affected User - HTML to text]
    D --> E[5. Extract User UPN - Compose]
    E --> F[6. Get user profile V2]
    F --> G[7. Actor Object ID - Compose]
    G --> H[8. Delay - one minute]
    H --> I[9. Get Defender for Cloud Apps activities]
    I --> J[10. Alert Activity Time - Compose]
    J --> K[11. Matching License Event - Filter array]
    K --> L[12. Match Count - Compose]
    L --> M[13. SKU Catalog - Compose]
    M --> N[14. Run script]
    N -->|Successful| O{15. Nonempty result?}
    O -->|True| P[16. Send styled email]
    O -->|False| Q[No email]
    N -->|Failed, skipped or timed out| R[17. Send review email]
```

- [Prepare the services and workbook (steps 1–2)](#1-configure-defender-and-the-connection)
- [Create the flow and extract alert fields (steps 3–7)](#3-create-the-automated-cloud-flow)
- [Find the matching audit records (steps 8–12)](#8-delay-for-audit-ingestion)
- [Process changes and send the notification (steps 13–17)](#13-add-the-sku-catalog)
- [Test and operate the flow (step 18)](#18-save-test-and-verify)

## 1. Configure Defender and the connection

1. Open [Microsoft Defender](https://security.microsoft.com/) and follow the [Defender activity policy setup](defender-policy.md). Set the policy to send native emails to your dedicated automation mailbox.
2. Make an authorized individual test change and verify a genuine native alert reaches that mailbox. Confirm that the sender, subject and alert labels match the instructions below.
3. If your tenant supports the legacy internal API token route used by the original flow, go to Defender **Settings → Cloud Apps → System → API tokens**. Select **Add token**, choose a name such as `LicenseGuard`, and generate it under an approved, least-privileged identity with activity-read access. Use your organization's credential storage and rotation requirements. See [Microsoft's API token instructions](https://learn.microsoft.com/en-us/defender-cloud-apps/api-tokens-legacy). Do not bypass authentication restrictions if this route is unavailable.
4. Open [Power Automate](https://make.powerautomate.com/) and select the correct environment. Under **Connections** (often under **More**), create a **Defender for Cloud Apps** connection, or create it when adding the action in step 9. Paste the token only into the connection's secure API key field; never put it into a Compose, workbook, email, screenshot or GitHub issue.

**Checkpoint:** you have an authentic Defender email and the approved connector connection. Keep the mailbox dedicated to the intended policy where practical: the sender/subject pair is generic across policies. Verify policy isolation and anti-spoofing.

## 2. Prepare Excel and the Office Script

1. Open [LicenseGuard.xlsx](../workbook/LicenseGuard.xlsx) on GitHub and download the file using **Download raw file**.
2. Upload it to a restricted folder in **OneDrive for Business** (or SharePoint). Keep it separate from other automation workbooks.
3. Open the uploaded workbook in Excel for the web.
4. Select **Automate → New Script → Create in Code Editor** (if prompted).
5. Open [LicenseGuard.ts](../office-scripts/LicenseGuard.ts) on GitHub, select **Raw**, copy all the code, and replace the starter code in the editor.
6. Name the script `LicenseGuard` and save it. Do not change the code or its parameters.
7. Close the workbook when done. Do not create a table or add a history header: the script creates the `RecentAlerts` worksheet automatically on a confirmed change.

**Checkpoint:** you have an accessible workbook and a saved script. The script requires two text inputs, `matched` and `catalog`, supplied by the flow. You do not need to run it against the production workbook now.

## 3. Create the automated cloud flow

1. In Power Automate, select **Create → Automated cloud flow**.
2. Enter the flow name `LicenseGuard - License Change Notification`.
3. Search for **When a new email arrives (V3)** from **Office 365 Outlook** and select **Create**.
4. Connect using the dedicated automation mailbox. Expand **Advanced parameters** (or **Show advanced options**) and fill in:

| Field | Value |
| --- | --- |
| Folder | Inbox |
| From | `no-reply@cloudappsecurity.com` |
| Subject Filter | `Defender for Cloud Apps: New policy match detected` |
| Importance | Any |

Leave unrelated filters unset. Use the V3 user-mailbox trigger, not the shared-mailbox trigger; a shared-mailbox version requires its own validation.

5. Select the trigger's **Settings** and configure the recorded settings:

| Setting | Value |
| --- | --- |
| Split on | On (retain the V3 trigger's array binding) |
| Array | `@triggerOutputs()?['body/value']` (verify the default V3 binding) |
| Concurrency control | On |
| Degree of parallelism | 1 |
| Maximum waiting runs | 10 |

Serial execution is essential for safely sharing the workbook's duplicate history. A waiting-run limit is not a bulk-processing mechanism. Save the flow configuration when prompted, but keep operational alert routing isolated until all actions are configured and tested.

### How to add actions and paste expressions

For every action below, select **+** beneath the preceding action → **Add an action**, search for the specified action and connector, and select it. Rename it using its **… → Rename** menu (or edit its name in the designer). Use the display names exactly as written, including spaces. Power Automate normally converts spaces to underscores in expression references; the internal names listed below must match. If a name has an extra suffix, correct the reference before saving.

- **Expression:** select the input field → **fx / Expression** → paste the code block without backticks → **Add** or **Update**. Do not paste an expression as ordinary text.
- **Dynamic content:** select the input field → dynamic content → pick the named token from the stated action.
- **Literal:** type the value directly. JSON is pasted as an object in the specified Compose input, not as a quoted JSON string.

In the new designer, action **Code view** can help check the references. The classic designer may use different button labels. Do not let the designer introduce an **Apply to each** around the script or send action.

## 4. Convert the native email to text

Add **Content Conversion → HTML to text**. Rename it **Affected User** (internal: `Affected_User`).

| Field | Value |
| --- | --- |
| Content | Dynamic content: **Body** from When a new email arrives (V3) |

**Expected:** converted alert text containing the affected user, app, activity time and alert ID. Keep the original HTML available through the trigger for the actor extraction.

## 5. Extract the affected user's UPN

Add **Data Operations → Compose**. Rename it **Extract User UPN** (internal: `Extract_User_UPN`).

In **Inputs**, use **fx**:

```text
trim(first(split(last(split(body('Affected_User'),'Change user license: for user')),'App:')))
```

**Expected:** a user sign-in address such as `person@example.com`. Verify the native text contains the exact markers. This is the user whose license was changed, not necessarily the administrator.

## 6. Get the affected user's profile

Add **Office 365 Users → Get user profile (V2)**. Use your authorized Office 365 Users connection.

Set **User (UPN)** using **fx**:

```text
outputs('Extract_User_UPN')
```

**Expected:** the affected user's profile. This lookup does not identify the performing administrator. Retain this action from the original flow.

## 7. Extract the administrator's object ID

Add **Data Operations → Compose**. Rename it **Actor Object ID** (internal: `Actor_Object_ID`).

In **Inputs**, use **fx**:

```text
if(contains(toLower(triggerOutputs()?['body/body']),'id%3a'),first(split(last(split(toLower(triggerOutputs()?['body/body']),'id%3a')),'%2csaas')),first(split(last(split(toLower(triggerOutputs()?['body/body']),'id:')),',saas')))
```

**Expected:** a Microsoft Entra user object GUID from the original email HTML. The expression handles the recorded encoded or plain ID markers. Confirm independently that the extracted value belongs to the performing administrator, not the affected user, app or tenant. See the [synthetic email examples](../samples/native-alerts/README.md).

## 8. Delay for audit ingestion

Add **Schedule → Delay**.

| Field | Value |
| --- | --- |
| Count | 1 |
| Unit | Minute |

This one minute allowance gives audit activity time to appear. It is not a guarantee that the evidence will be ready.

## 9. Retrieve Defender activities

Add **Defender for Cloud Apps → Get Defender for Cloud Apps activities** (internal: `Get_Defender_for_Cloud_Apps_activities`). Select the connection from step 1.

Set **Microsoft Entra ID User ID** using **fx**:

```text
outputs('Actor_Object_ID')
```

Expand optional parameters if necessary and set the retrieval limit to **100** (the **Limit** field).

**Expected:** a response containing a `data` array with activity objects containing `rawDataJson`. The connector retrieves actions performed by the supplied user ID, not actions affecting that user's account. The 100-record limit and actual response shape must be checked in the tenant. See the [connector reference](https://learn.microsoft.com/en-us/connectors/cloudappsecurity/).

## 10. Extract the alert activity time

Add **Data Operations → Compose**. Rename it **Alert Activity Time** (internal: `Alert_Activity_Time`).

In **Inputs**, use **fx**:

```text
trim(replace(replace(replace(first(split(last(split(body('Affected_User'),'Activity time:')),'Alert ID:')),decodeUriComponent('%0D'),''),decodeUriComponent('%0A'),' '),'  ',' '))
```

**Expected:** text such as `Wed, 23 Dec 2026 19:52:37 UTC`.

> This expression is reconstructed, not recorded. The original expression was unavailable. It is locally tested with synthetic plain and wrapped/CRLF email samples. Compare the real converted email text and its output to the source audit timestamp before use. It must use the activity time, not the receipt time, and preserve UTC and seconds.

## 11. Filter the matching license activity

Add **Data Operations → Filter array**. Rename it **Matching License Event** (internal: `Matching_License_Event`).

In **From**, use **fx**:

```text
body('Get_Defender_for_Cloud_Apps_activities')?['data']
```

Select **Edit in advanced mode** and paste the complete filter:

```text
@and(
  equals(toLower(coalesce(item()?['rawDataJson']?['ObjectId'],'')),toLower(outputs('Extract_User_UPN'))),
  equals(item()?['rawDataJson']?['Operation'],'Change user license.'),
  equals(item()?['rawDataJson']?['ResultStatus'],'Success'),
  equals(concat(formatDateTime(coalesce(item()?['rawDataJson']?['CreationTime'],'1900-01-01T00:00:00Z'),'ddd, dd MMM yyyy HH:mm:ss','en-US'),' UTC'),outputs('Alert_Activity_Time'))
)
```

If your designer presents the expression editor instead of a raw advanced-mode box, enter the same `and(...)` expression without its leading `@` in **fx**; verify the saved filter uses the complete Boolean predicate. Do not paste the expression as plain text.

**Expected:** an array containing all matching successful activity records for the affected UPN, exact second and action type. This preserves the fragments needed to reconstruct one audit transaction. Never use a first-item-only expression or require a single record. Compare the real schema to the [input contract](input-contract.md).

## 12. Add Match Count

Add **Data Operations → Compose**. Rename it **Match Count** (internal: `Match_Count`).

In **Inputs**, use **fx**:

```text
length(body('Matching_License_Event'))
```

| Output | Meaning |
| --- | --- |
| 0 | No evidence matched yet; the script will raise a review error. |
| 1 | One matching record; continue to the script. |
| 2 or more | Multiple records or fragments; continue to the script. |

This is a diagnostic action only. Do not add a condition here. The original script decides whether evidence is complete and consistent.

## 13. Add the SKU catalog

Add **Data Operations → Compose**. Rename it **SKU Catalog** (internal: `SKU_Catalog`).

1. Open [sku-catalog.json](../catalog/sku-catalog.json) and select **Raw**.
2. Copy the complete JSON object, including the opening and closing braces, into **Inputs** as JSON. Do not enclose the object in quotes.
3. The Compose output should be an object mapping lowercase SKU GUIDs to product names, not an array. If your designer stores it as a literal string instead, verify that the text is the full valid JSON object without extra surrounding quotes.

See [catalog maintenance](../catalog/README.md) to add a product. An unknown SKU still appears by GUID; do not change the script for each new license.

## 14. Run the Office Script

Add **Excel Online (Business) → Run script**. Keep the name **Run script** (internal: `Run_script`).

| Field | Value |
| --- | --- |
| Location | OneDrive for Business (or your selected SharePoint site) |
| Document Library | OneDrive (or the appropriate SharePoint library) |
| File | Browse to the uploaded LicenseGuard.xlsx |
| Script | LicenseGuard |

After selecting the script, its two parameters should appear. Set each using **fx**, individually:

**ScriptParameters/matched**

```text
string(body('Matching_License_Event'))
```

**ScriptParameters/catalog**

```text
string(outputs('SKU_Catalog'))
```

For reference, the recorded mapping is:

```text
matched = string(body('Matching_License_Event'))
catalog = string(outputs('SKU_Catalog'))
```

Do not paste the parameter names or equals signs into the expression fields.

| Script result | What it means |
| --- | --- |
| Nonempty HTML | Confirmed change that has not already been suppressed |
| Empty string | Unchanged or duplicate evidence; no confirmed-change email |
| Failed action / Review error | Missing, malformed, incomplete or ambiguous evidence; investigate |

The script accepts an array of `{rawDataJson: Raw}` objects as JSON text and the SKU map as JSON text. It creates and maintains a bounded `RecentAlerts` log (500 rows). No additional Excel actions or acknowledgement stages are needed.

## 15. Add the notification condition

Under **Run script**, add **Control → Condition**. Keep its normal success-only run-after.

| Field | Value |
| --- | --- |
| Left value | Expression below |
| Operator | is equal to |
| Right value | Expression `true` (Boolean, not the string "true") |

Left value — **fx**:

```text
not(empty(body('Run_script')?['result']))
```

Right value — **fx**:

```text
true
```

The **True / If yes** branch sends a confirmed change email. Leave **False / If no** empty. Do not send either email if the script has failed via this condition.

## 16. Configure the styled security notification

Inside the **True** branch, select **+ → Add an action → Office 365 Outlook → Send an email (V2)**.

| Field | Value |
| --- | --- |
| To | Your authorized security mailbox, e.g. `security@example.com` |
| Subject | `LicenseGuard — User License Change Notification` |
| Body | Complete HTML-generating expression linked below |
| Importance | Normal |

1. Open [confirmed-notification-expression.txt](../templates/confirmed-notification-expression.txt) and select **Raw**.
2. Copy the entire `concat(...)` expression.
3. Select **Body → fx / Expression** in Power Automate. Paste it and choose **Add**. This inserts the original script's already-escaped HTML result inside the styled notification. Do not add only the `result` token or paste the expression as plain text.
4. Leave the False branch empty.

**Your final email should resemble this:**

![Illustrative final styled email with synthetic user, administrator, removed license and timestamp](../templates/confirmed-notification-preview.png)

The preview is a genericized reconstruction of the tested email layout, not a live screenshot. You can also open the [static HTML preview](../templates/confirmed-notification-preview.html). The link goes to the general Defender portal; actual Outlook dark-mode rendering may differ.

Alternative: paste the [HTML wrapper](../templates/confirmed-notification.html) in the HTML/code view and replace `LICENSEGUARD_SCRIPT_RESULT` with the dynamic **result** token. Never send the literal placeholder or escape the result a second time. Use either the expression method or the HTML method, not both.

## 17. Configure the review-required notification

Add a **parallel branch directly after Run script**, alongside the condition, not inside the condition's False branch. Add another **Office 365 Outlook → Send an email (V2)**; name it **Review Required**.

| Field | Value |
| --- | --- |
| To | Your authorized security mailbox |
| Subject | `LicenseGuard — License Change Alert - Review Required` |
| Body | Paste the fixed [review-required HTML](../templates/review-required.html) in HTML/code view |

Open the review action's **Settings → Run after** (or **… → Configure run after** in the classic designer), select **Run script** as its predecessor, and use:

| Run script status | Review action runs? |
| --- | --- |
| is successful | No |
| has failed | Yes |
| is skipped | Yes |
| has timed out | Yes |

This is the recommended mapping; exact original run-after settings were not supplied. Confirm in your tenant that an upstream failure that skips Run script also reaches this branch. The condition keeps success-only run-after. Do not include unescaped audit JSON or exception text in review mail. Investigate using restricted flow run history. A send failure after a successful script is a separate recovery case.

## 18. Save, test and verify

Select **Save** and resolve any designer errors. Verify the action sequence matches the diagram. Confirm the recipients, connections and workbook location before an authorized test.

### A. Try synthetic evidence first (optional local script check)

Use a **disposable workbook** with a separate copy of the script. Open [assignment.json](../samples/assignment.json). When running the script in Excel, supply only the `matched` array as JSON text to the matched parameter, and only the `catalog` object as JSON text to the catalog parameter. Do not paste the entire sample into either field. A valid change yields a nonempty HTML result and one history record; replaying it on the same disposable workbook yields an empty result. Do not import synthetic events into your live monitoring workbook.

### B. Test the live flow

1. Go to **My flows → LicenseGuard - License Change Notification → Test → Manually**, or enable the saved flow and wait for the test alert.
2. Assign an approved test license to an authorized test user using your normal Microsoft 365 administration process. Wait for Defender's native alert and the flow to run.
3. Open **My flows → select the flow → Run history → newest run**. Expand individual actions and inspect Inputs/Outputs privately. In particular, verify:

| Action | What to verify |
| --- | --- |
| Affected User | Converted text contains the expected native markers. |
| Extract User UPN | Correct affected user. |
| Actor Object ID | Independently verified performing administrator's object ID. |
| Alert Activity Time | Correct UTC activity time, exact to the second. |
| Get Defender for Cloud Apps activities | Expected data array and audit records. |
| Matching License Event / Match Count | Every relevant successful record/fragment is retained. |
| Run script | Nonempty HTML for a confirmed change; worksheet history created. |
| Condition / Send an email (V2) | True branch sends the styled email with correct user, license, actor, direction and timestamp; review branch is skipped. |

4. Remove the approved test license: expect one confirmed removal notification when evidence is complete.
5. When Defender generates several alerts for a single change, several flows may run. Confirm repeated evidence produces an empty result with no extra confirmed email. If using Resubmit to replay a run, the retrieved evidence may have changed; missing evidence should produce review instead. Then perform a legitimate later change and verify it is not suppressed.
6. In a controlled test setup, verify unresolved/missing evidence reaches the review branch rather than producing a success email. Test the delivery-failure recovery procedure and complete the [tenant acceptance checklist](validation.md), including replacement, disabled-plan and fragmented evidence cases before enabling routine monitoring.

**Success criteria:** a confirmed change delivers the correct styled notification, repeated evidence is suppressed within the history rules, and unresolved evidence stays visible. Multiple successful runs do not necessarily mean multiple delivered emails. Local regression tests are not proof of live connector compatibility or complete audit coverage.

## Operate and recover

- **Planned bulk changes:** this flow does not automatically identify bulk operations. For infrequent planned mass assignments, use the [manual maintenance procedure](maintenance.md). Pause the notification flow, keep native detection/audit available where possible, reconcile the interval, then resume and verify.
- **Failed send:** the script records the duplicate key before Outlook sends. Check Sent Items and the recipient before retrying; recover the saved HTML or follow the controlled history-row recovery in the [troubleshooting guide](troubleshooting.md). A simple rerun can return empty.
- **Security:** limit workbook, connection and flow access; follow [credential and retention guidance](../SECURITY.md). Do not share actual email payloads, audit records or tokens in issues. See [known limitations](limitations.md).

Microsoft references: [Outlook connector](https://learn.microsoft.com/en-us/connectors/office365/), [Defender connector](https://learn.microsoft.com/en-us/connectors/cloudappsecurity/), [Office Scripts and Power Automate](https://learn.microsoft.com/en-us/office/dev/scripts/develop/power-automate-integration).
