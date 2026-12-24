# Configure the Defender activity policy

This policy sends the native alert email that starts LicenseGuard. It is a detection-only policy. The email is an entry signal, not proof of a successful licensing change; Power Automate retrieves and checks the underlying audit records.

## 1. Locate the source activity

1. Open [Microsoft Defender](https://security.microsoft.com/).
2. Under **Cloud Apps → Activity log**, filter **Action type** to `Change user license.` (including the period).
3. Confirm that legitimate individual license changes are visible for the connected Microsoft 365 app. If the activity is missing, check the Microsoft 365 app connection, permissions and source audit ingestion before proceeding.

## 2. Create the policy

1. Under **Cloud Apps → Policies → Policy management**, select the **Threat detections** tab.
2. Select **Create policy → Activity policy**.
3. Configure the following fields:

| Field | Value |
| --- | --- |
| Policy template | No template |
| Policy name | `LicenseGuard - User License Change Notification` |
| Policy severity | Low |
| Category | Configuration control |
| Description | Notify security operations when a Microsoft 365 user's license entitlement changes. |
| Act on | Single activity |

These are genericized settings from the original policy. Do not select repeated activity: the objective is to detect individual license changes.

## 3. Set the activity filters

Under **Activities matching all of the following**, add:

| Filter | Operator | Value |
| --- | --- | --- |
| Action type | equals | `Change user license.` |
| App | equals | Microsoft 365 |

The original policy showed eight selected Microsoft 365 app entries: Microsoft 365, Viva Engage, OneDrive for Business, SharePoint Online, Exchange Online, Power BI, Power Automate and Teams. Your selector and hierarchy may differ. Start with the connected Microsoft 365 app and verify the policy preview includes your intended license activities; use the related app selections as appropriate to your tenant. This is not an instruction to create eight separate policies.

Select **Edit and preview results** and verify the result includes the intended license-change activity.

## 4. Configure alerts

Under **Alerts**:

1. Enable **Create an alert for each matching event with the policy's severity**.
2. Enable **Send alert as email** and enter the dedicated automation mailbox, for example `automation@example.com`.
3. Set **Daily alert limit per policy** according to your organization's expected individual-change volume. The original example used 1000; this is an example, not a required value. Hitting the limit can leave notifications missing.
4. Leave **Send alerts to Power Automate** unselected. This implementation uses the native email trigger instead of a direct playbook trigger.
5. Leave **Governance actions** unconfigured. Do not suspend users, alter access or change licenses automatically.
6. Select **Create** (or **Update** for an existing policy).

## 5. Verify a genuine alert

Make an authorized individual license change on a test user. Check the Defender activity log and the automation mailbox.

| Native email detail | Expected in the recorded configuration |
| --- | --- |
| Sender | `no-reply@cloudappsecurity.com` |
| Subject | `Defender for Cloud Apps: New policy match detected` |
| Affected-user wording | `Change user license: for user` followed by the user address and `App:` |
| Activity timestamp | `Activity time:` preceding `Alert ID:` (verify exact format in your tenant) |
| Actor ID | ID in the native HTML, validated as the performing administrator's Entra object ID |

The generic mail subject can match other Defender policy alerts. Isolate the intended policy's mail where practical and validate native message authenticity; do not assume sender text proves authenticity. Record your actual sender, subject and markers in restricted deployment notes, not in GitHub.

The native policy can alert more than once for a licensing change. LicenseGuard correlates successful events and attempts duplicate suppression later in the flow. Policy limits and ingestion can leave coverage gaps. For planned bulk activity, see [maintenance](maintenance.md).

Continue with [step 1 of the full deployment tutorial](deployment.md#1-configure-defender-and-the-connection) for the connection, workbook and flow setup. Complete [tenant acceptance](validation.md) before relying on the policy.

Microsoft references: [activity policies](https://learn.microsoft.com/en-us/defender-cloud-apps/user-activity-policies), [auditable Microsoft 365 activities](https://learn.microsoft.com/en-us/purview/audit-log-activities).
