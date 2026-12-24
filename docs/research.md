# Microsoft documentation verification

Reviewed **2026-12-24**, before implementation. These are documentation findings, not tenant observations. Portal naming, licensing, authentication availability and cloud support can change; recheck before deployment.

| Area | Verified finding and design consequence | Primary source |
| --- | --- | --- |
| Activity policy | A single-activity policy can send native email alerts. The primary LicenseGuard flow consumes these in a mailbox; policy limits and activation delays affect visibility. | [Activity policies](https://learn.microsoft.com/en-us/defender-cloud-apps/user-activity-policies) |
| License audit | License-change events may require a related user-update record for the delta. Query both and preserve multiple records. | [Audit activities](https://learn.microsoft.com/en-us/purview/audit-log-activities) |
| UAL schema | Administrative records can contain modified-property old/new values. Treat absent values as unknown. | [Management Activity API schema](https://learn.microsoft.com/en-us/office/office-365-management-api/office-365-management-activity-api-schema) |
| Graph schema | Directory audits distinguish initiator, targets, result, time and correlation. An initiating app is not necessarily a human administrator. | [directoryAudit](https://learn.microsoft.com/en-us/graph/api/resources/directoryaudit?view=graph-rest-1.0) |
| Connector | Defender is Standard. Activity retrieval requires a performing-user ID and limit; returned activity objects are not a guaranteed detailed audit schema. | [Defender connector](https://learn.microsoft.com/en-us/connectors/cloudappsecurity/) |
| Excel | Excel Online (Business) is Standard; concurrent modification is unsupported, files can stay locked, and script actions are throttled. | [Excel connector](https://learn.microsoft.com/en-us/connectors/excelonlinebusiness/) |
| Office Scripts | Business licensing is required for flow execution. External `fetch` is unavailable in flow-run scripts. Documented limits include 120 seconds, 1,600 script calls/user/day, and 5 MB workbook requests/responses. | [Platform limits](https://learn.microsoft.com/en-us/office/dev/scripts/testing/platform-limits) |
| Language | The editor documents TypeScript 4.0.3 and restrictions beyond ordinary TypeScript. Use a bundled script with explicit types, no imports or `any`. | [Language restrictions](https://learn.microsoft.com/en-us/office/dev/scripts/develop/typescript-restrictions) |
| Mail | Office 365 Outlook is Standard; send success is not proof of recipient delivery. The V2 action does not return a message ID. | [Outlook connector](https://learn.microsoft.com/en-us/connectors/office365/) |
| Product catalog | Microsoft publishes SKU GUID, string ID, and product-name mappings; the reference is not a live tenant inventory. | [Product identifiers](https://learn.microsoft.com/en-us/entra/identity/users/licensing-service-plan-reference) |
| Expanded retrieval | The REST activity API supports filters and paging; scan mode supports continuation filters. This is an optional integration boundary, not a capability of the standard connector action. | [List activities](https://learn.microsoft.com/en-us/defender-cloud-apps/api-activities-list), [scan activities](https://learn.microsoft.com/en-us/defender-cloud-apps/api-activities-investigate-script) |

## Authentication documentation discrepancy

The connector reference still specifies an API-key connection. Microsoft separately documents OAuth application/user context for API access, while retaining a legacy internal-token procedure. Do not assume those credential types are interchangeable. Validate the connection dialog in your tenant before investing in the flow. If the legacy connector cannot authenticate under tenant policy, use the manual enrichment route or obtain approval for a separately designed connector integration; do not weaken Conditional Access or enable legacy auth to force it to work.

References: [API authentication](https://learn.microsoft.com/en-us/defender-cloud-apps/api-authentication), [legacy tokens](https://learn.microsoft.com/en-us/defender-cloud-apps/api-tokens-legacy), [admin roles](https://learn.microsoft.com/en-us/defender-cloud-apps/manage-admins).

## Design choices, not Microsoft guarantees

The ±10-minute correlation window, single five-minute ingestion delay, seven-day history, record/character budgets and explicit normalization contract are LicenseGuard choices. Microsoft does not guarantee complete snapshots, a fixed ingestion interval or universal native email labels. The acceptance checklist is required for your actual mailbox/audit binding.

## Mailbox architecture review

The primary route now uses [Outlook's V3 email trigger](https://learn.microsoft.com/en-us/power-automate/email-triggers). The optional [standard Content Conversion action](https://learn.microsoft.com/en-us/connectors/conversionservice/) is Preview and can change line wrapping/link presentation, so extraction markers must be tested against the converted native body. The requester's architecture is retained; no new tenant access was used to certify its specific fields. See [compatibility](compatibility-checklist.md) for AssignedLicense, LicenseAssignmentDetail and additionalDetails sequence assumptions.
