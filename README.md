# LicenseGuard

[![Validate LicenseGuard](https://github.com/AByteOffset/LicenseGuard/actions/workflows/ci.yml/badge.svg)](https://github.com/AByteOffset/LicenseGuard/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

LicenseGuard is a detective identity security and license governance control for individual Microsoft 365 license changes. It combines a Microsoft Defender for Cloud Apps activity policy, native alert email, Power Automate, and one Excel Office Script. It reports an affected user, the audited actor, and assigned, removed or modified license entitlements. It never assigns, modifies or revokes a license.

**Community preview — v0.4.0.** This release packages the original Office Script with its `main(workbook, matched, catalog)` interface, `rawDataJson` parsing, `RecentAlerts` duplicate history, HTML return value and review errors. Licensed under [MIT](LICENSE). LicenseGuard is an independent community project, not a Microsoft product.

The operator reports that the original automation has detected individual Microsoft 365 Business Premium assignments and removals, Teams Premium assignments, and suppressed duplicate notices in production. Those are prior observations, not results reproduced by this repository. Local tests use only synthetic records and a workbook double; replacements, disabled-plan changes, fragment failures and other edge cases still need acceptance in a Microsoft 365 tenant. [Tenant validation](docs/validation.md) states the boundary.

The original-processor branch passed both push and pull-request CI with 21 synthetic regression tests. CI does not certify the live Microsoft 365 deployment. Use the status badge above to check the latest validation on `main`.

```mermaid
flowchart LR
    A[Change user license activity] --> B[Defender activity policy]
    B --> C[Native alert to automation mailbox]
    C --> D[Outlook new-email V3, serial flow]
    D --> E[Convert text, identify affected UPN and actor]
    E --> F[Delay, retrieve Defender activities, filter successes]
    F --> G[Compose SKU catalog]
    G --> H[Original Office Script]
    H --> I[RecentAlerts in blank workbook]
    H -->|Nonempty HTML| J[Send security notice]
    H -->|Review error| K[Send review-required notice]
```

Use a dedicated [blank workbook](workbook/LicenseGuard.xlsx); the script creates `RecentAlerts` automatically and retains at most 500 history rows. It reserves a duplicate key **before** email delivery. If sending fails, recover the saved HTML from that run or deliberately remove its matching history row before resubmitting. There is no acknowledgement queue or exactly-once delivery promise. Source auditing, Defender policy limits, ingestion delays and incomplete license details can leave coverage gaps.

## Example notification

![Illustrative dark-mode preview of a confirmed Microsoft 365 license removal using synthetic identities](templates/confirmed-notification-preview.png)

The final email uses the original tested layout with generic LicenseGuard branding. The illustration is reconstructed from that layout, not a live Outlook screenshot. The [ready-to-paste Power Automate expression](templates/confirmed-notification-expression.txt) wraps the unchanged Office Script result; the [HTML template](templates/confirmed-notification.html) is also available. Actual Outlook rendering varies by client and theme.

## Deploy

**New to Power Automate?** Start with the [Quick Start Guide](docs/QUICK_START.md) for prerequisites and files, then follow the [18-step deployment tutorial](docs/deployment.md). It shows every action in order, the exact fields and expressions to paste, the final email, and checkpoints for verifying the flow.

1. Review [security](SECURITY.md), [limitations](docs/limitations.md) and the [audit input contract](docs/input-contract.md).
2. Configure the [Defender activity policy](docs/defender-policy.md) and an automation mailbox receiving native alerts.
3. Upload [LicenseGuard.xlsx](workbook/LicenseGuard.xlsx) to a restricted OneDrive for Business or SharePoint location. Paste the complete [Office Script](office-scripts/LicenseGuard.ts) into Excel for the web → **Automate → New Script**.
4. Follow the [Power Automate deployment guide](docs/deployment.md), which distinguishes configuration recorded from the original working flow from the reconstructed activity-time expression. Validate native email formatting, connector bindings, audit schema and failure handling in your tenant before production use.
5. Paste the [SKU catalog](catalog/sku-catalog.json) into the `SKU_Catalog` Compose action, then run [synthetic samples](samples/README.md) on a disposable workbook and complete [tenant acceptance](docs/validation.md).

The catalog is a maintained product map with 620 entries, not a tenant inventory. Unknown SKU GUIDs remain visible. [Inner HTML examples](templates/README.md) show exact synthetic output from the original processor.

## Documentation and operations

| I want to… | Start here |
| --- | --- |
| Understand the architecture | [How LicenseGuard works](docs/architecture.md) |
| Set up from scratch | [Quick Start](docs/QUICK_START.md) and [18-step deployment](docs/deployment.md) |
| Test without changing real licenses | [Synthetic test walkthrough](samples/README.md) |
| Understand the final email | [Notification templates](templates/README.md) |
| Add a new license product name | [SKU catalog maintenance](catalog/README.md) |
| Understand the Excel history | [Workbook setup and columns](workbook/README.md) |
| Investigate missing or duplicate messages | [Troubleshooting and recovery](docs/troubleshooting.md) |
| Plan a bulk licensing change | [Pause and resume checklist](docs/maintenance.md) |
| Verify readiness for deployment | [Tenant acceptance](docs/validation.md) |
| Review security and limitations | [Security](SECURITY.md) and [limitations](docs/limitations.md) |

**Common questions:** Multiple flow runs for one change can be normal; duplicates and unchanged records should produce no confirmed email. The catalog includes common Microsoft 365 products; an unknown GUID still remains visible. Planned bulk changes require manual maintenance. This is a detective control, not a preventive licensing policy.

## Local checks

Requires Node.js 22.18+, npm and Python 3. No Microsoft 365 credentials are required.

```sh
npm ci --ignore-scripts
npm run check
python3 tools/verify_workbook.py
```

The checks run synthetic regressions against the copied source, type-check it with TypeScript 4.0.3 and verify the blank XLSX structure. They do not certify the Office Scripts editor or Power Automate connector behavior. See [contributing](CONTRIBUTING.md), [change history](CHANGELOG.md), [recovery](docs/troubleshooting.md), [bulk-change maintenance](docs/maintenance.md) and [release and privacy guidance](PUBLICATION.md).
