# Quick Start — LicenseGuard

Use this checklist to reproduce the original mailbox-triggered Microsoft 365 license monitoring architecture. No external hosting, dedicated server or premium connector is part of this design. It is a manual Power Automate setup, not an importable flow package. Verify supported licenses, connector availability, regional restrictions and your organization's policies.

## 1. Prerequisites

| Requirement | What to verify |
| --- | --- |
| Defender for Cloud Apps | Tenant entitlement, Microsoft 365 app connected, searchable license-change activity and authority to create an activity policy. |
| Power Automate | An account entitled to use the required cloud-flow connectors; DLP allows Outlook, Office 365 Users, Content Conversion, Defender for Cloud Apps and Excel Online (Business). |
| Automation mailbox | Licensed user mailbox used by Outlook V3, with permission to receive native alerts and send to the approved security recipient. Shared-mailbox trigger setup is separate. |
| Excel Online | Eligible Microsoft 365 business license, Office Scripts enabled and permission to edit a restricted OneDrive for Business/SharePoint workbook. |
| Defender connector | Authorized activity-read access and a supported API-key connection. |
| Test | Authorized lab user, test license and a security mailbox. Do not test bulk licensing or weaken security controls. |

Refer to Microsoft's [Defender connector reference](https://learn.microsoft.com/en-us/connectors/cloudappsecurity/), [Office Scripts integration](https://learn.microsoft.com/en-us/office/dev/scripts/develop/power-automate-integration) and [Outlook connector](https://learn.microsoft.com/en-us/connectors/office365/). Connector class is not a substitute for a tenant license or service entitlement.

## 2. Set up detection and the connector

1. Open [Microsoft Defender](https://security.microsoft.com/) and follow the [activity policy guide](defender-policy.md). Make a dedicated policy for single successful license-change activity alerts. Verify the activity label `Change user license.` and target mailbox. Use native alert email, not a direct playbook trigger.
2. Create the standard **Defender for Cloud Apps** connection in Power Automate. The connector documents an API-key field. In the original flow, the key was a Defender for Cloud Apps internal API token. If supported and permitted in your tenant, open Defender **Settings → Cloud Apps → System → API tokens**, create a narrowly privileged approved token and enter it only into the connection's secure key field. Microsoft documents this as [legacy internal token management](https://learn.microsoft.com/en-us/defender-cloud-apps/api-tokens-legacy); do not bypass your tenant's authentication restrictions if that route is unavailable. Use the least privileged issuer that can read required activities and manage rotation under your organization’s rules.
3. Confirm native mail arrives, and that the connector retrieves the appropriate source records. Keep the automation mailbox dedicated to the intended policy where practical: the generic sender/subject filter does not distinguish all Defender policy notifications. Verify policy isolation and anti-spoofing. Do not copy tokens or live audit records into this repository.

## 3. Prepare Excel and the Office Script

- Download [LicenseGuard.xlsx](../workbook/LicenseGuard.xlsx) and upload to restricted OneDrive for Business or SharePoint.
- Open it in Excel for the web, select **Automate → New Script**, paste [the complete Office Script](../office-scripts/LicenseGuard.ts), and save it as `LicenseGuard`.
- Keep the workbook dedicated to this one serial flow. The script creates and maintains `RecentAlerts` automatically; do not prepopulate or clear it during normal operation.
- Copy [SKU catalog JSON](../catalog/sku-catalog.json) for the Compose action. Add other products from the Microsoft licensing reference as needed.

## 4. Build the flow

Follow the [complete deployment guide](deployment.md) in order. Rename actions before copying expressions. The guide supplies the full recorded trigger, UPN and actor extraction, one-minute delay, Defender activity retrieval, audit filtering, Match Count, SKU catalog, Office Script parameters and notification condition. The activity-time extraction is a clearly labeled reconstruction; validate it against an authentic test alert. The query must retain all matching fragments, not just one record.

Use trigger concurrency 1. In the True branch of the nonempty script-result condition, set the Outlook subject and paste the [complete styled notification expression](../templates/confirmed-notification-expression.txt). The False branch sends nothing. Configure a separate [review message](../templates/review-required.html) for processing failures and verify how skipped/timed-out actions reach it. Confirm the rendered [sample notification](../templates/confirmed-notification-preview.html) against your Outlook client.

## 5. Acceptance checks before routine use

Use [synthetic records](../samples/README.md) on a disposable workbook first, then make authorized individual license changes in your tenant. Confirm actor, affected user, time, license and direction with source audit evidence. Verify replay suppression, a legitimate later change, missing/fragmented evidence, mail failures and recovery. Complete the [tenant acceptance checklist](validation.md).

Plan approved bulk changes as a [maintenance exception](maintenance.md). Keep Defender native alerts for reconciliation; the solution is a low-volume detective control, not a complete audit archive or guaranteed delivery system. See [known limitations](limitations.md) and [troubleshooting](troubleshooting.md).
