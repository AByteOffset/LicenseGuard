# Quick Start — LicenseGuard

New to Power Automate? Start here. This is a manual, one-flow setup using Defender for Cloud Apps, an automation mailbox, Excel Online and the original Office Script. There is no flow package to import or additional server to provision.

## Prerequisites

| Requirement | What to verify |
| --- | --- |
| Defender for Cloud Apps | Tenant entitlement, connected Microsoft 365 app, searchable license-change activity, and authority to create an activity policy. |
| Power Automate | Account entitled to use the required cloud-flow connectors; tenant DLP allows Outlook, Office 365 Users, Content Conversion, Defender for Cloud Apps and Excel Online (Business). |
| Automation mailbox | Dedicated licensed user mailbox used by Outlook V3, able to receive alerts and send to an approved recipient. Shared-mailbox trigger setup requires separate validation. |
| Excel Online | Eligible Microsoft 365 business license, Office Scripts enabled, and edit access to a restricted OneDrive for Business or SharePoint workbook. |
| Defender connector | Authorized activity-read access and supported API-key connection. |
| Test | Approved test user, license and security mailbox. Do not test on bulk assignments. |

The design avoids premium HTTP connectors, external hosting and dedicated servers. Connector classification does not remove tenant licensing, policy or regional requirements. See [Defender connector](https://learn.microsoft.com/en-us/connectors/cloudappsecurity/), [Office Scripts integration](https://learn.microsoft.com/en-us/office/dev/scripts/develop/power-automate-integration) and [security guidance](../SECURITY.md).

## Deployment order

Follow the **[complete step-by-step deployment tutorial](deployment.md)** from start to finish. It shows the exact action names, how to enter values and expressions, and what outputs to check.

| Stage | What you will do |
| --- | --- |
| 1 | [Defender policy and connection](deployment.md#1-configure-defender-and-the-connection): create the activity alert and approved connector connection. |
| 2 | [Excel setup](deployment.md#2-prepare-excel-and-the-office-script): upload the blank workbook and save the original script. |
| 3 | [Build the flow](deployment.md#3-create-the-automated-cloud-flow): configure the email trigger, extraction, audit retrieval, catalog and script. |
| 4 | [Notifications](deployment.md#15-add-the-notification-condition): configure the condition, styled email and review branch. |
| 5 | [Test](deployment.md#18-save-test-and-verify): verify actual native alerts, audit mappings, duplicate suppression, and failure handling. |

## Files you will use

| File | Use |
| --- | --- |
| [LicenseGuard.xlsx](../workbook/LicenseGuard.xlsx) | Download the blank workbook to your automation storage. |
| [LicenseGuard.ts](../office-scripts/LicenseGuard.ts) | Copy the original script into Excel for the web. |
| [sku-catalog.json](../catalog/sku-catalog.json) | Paste the product mapping into the SKU Catalog Compose. |
| [confirmed-notification-expression.txt](../templates/confirmed-notification-expression.txt) | Paste into the confirmed email Body expression editor. |
| [review-required.html](../templates/review-required.html) | Fixed HTML for processing failures. |

The final notification will resemble the [illustrative styled preview](../templates/confirmed-notification-preview.png). The activity-time expression and exact failure routing require tenant validation. Review the [acceptance checklist](validation.md), [known limitations](limitations.md), [recovery guide](troubleshooting.md) and [bulk-change maintenance](maintenance.md) before routine use.
