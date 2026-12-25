
# LicenseGuard

[![Validate LicenseGuard](https://github.com/AByteOffset/LicenseGuard/actions/workflows/ci.yml/badge.svg)](https://github.com/AByteOffset/LicenseGuard/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE) ![Open Source](https://img.shields.io/badge/Open%20Source-Community%20Driven-brightgreen) ![Power Automate](https://img.shields.io/badge/Power%20Automate-Standard%20Connectors-0066FF)

**Microsoft 365 license change monitoring and governance — built to leverage your existing Microsoft security and automation capabilities without additional software costs, provided licensing prerequisites are met.**

[Quick Start](docs/QUICK_START.md) ·
[Deployment Guide](docs/deployment.md) ·
[Architecture](docs/architecture.md) ·
[Example Notification](#example-notification) ·
[Releases](https://github.com/AByteOffset/LicenseGuard/releases)

LicenseGuard is a detective identity security and license governance control for individual Microsoft 365 license changes. It combines a Microsoft Defender for Cloud Apps activity policy, native alert email, Power Automate, and one Excel Office Script.

It reports an affected user, the audited actor, and assigned, removed or modified license entitlements. It never assigns, modifies or revokes a license.

## Why LicenseGuard?

LicenseGuard was created to help organizations of all sizes, IT administrators, and security teams implement Microsoft 365 license change monitoring without investing in additional third-party monitoring platforms, premium Power Automate connectors, or dedicated custom infrastructure.

The objective is to make license change monitoring accessible, practical, and cost-effective by leveraging existing Microsoft 365 security and automation capabilities.

### Key benefits

- **Free and open source** — Licensed under MIT, with no LicenseGuard subscription or licensing fees.
- **No premium Power Automate connectors** — The documented workflow uses standard connectors.
- **No dedicated infrastructure** — No additional servers, virtual machines, external databases, or Azure Functions.
- **No third-party monitoring platforms** — Leverages existing Microsoft security and automation services.
- **Actionable notifications** — Transforms license change activity into structured, human-readable security notifications.
- **Organizational data control** — Processing and automation remain within the organization's Microsoft 365 environment.
- **Community-ready deployment** — Step-by-step documentation, reusable components, and synthetic test samples.
- **Non-invasive monitoring** — Detects and reports license changes without modifying user licenses.

### Licensing and prerequisites

LicenseGuard itself is free and open source. Organizations must already have the appropriate Microsoft licenses, permissions, and services required to run the documented workflow, including Microsoft Defender for Cloud Apps, Power Automate, Excel Office Scripts, and associated Microsoft 365 services.

Organizations that meet these prerequisites can deploy LicenseGuard without purchasing additional software or premium Power Automate connectors for the documented implementation.

**Before deploying:** Review the [prerequisites and Quick Start Guide](docs/QUICK_START.md) to confirm that your existing Microsoft licensing and environment support the required capabilities.

## Release status and validation

**Community preview — v0.4.0.**

This release packages the original Office Script with its `main(workbook, matched, catalog)` interface, `rawDataJson` parsing, `RecentAlerts` duplicate history, HTML return value and review errors.

LicenseGuard is an independent community project licensed under [MIT](LICENSE). It is not a Microsoft product.

### Production observations

During the original production deployment, the project author observed:

- Individual Microsoft 365 Business Premium license assignments.
- Individual Microsoft 365 Business Premium license removals.
- Microsoft Teams Premium license assignments.
- Successful suppression of duplicate license change notifications.

These are prior production observations reported by the project operator, not results independently reproduced by this repository.

### Automated validation

The original-processor branch passed both push and pull-request CI with 21 synthetic regression tests. Local tests use only synthetic records and a workbook double.

CI does not certify the live Microsoft 365 deployment. Use the status badge above to check the latest validation on `main`.

Replacements, disabled-plan changes, fragment failures, and other edge cases still require acceptance testing in a Microsoft 365 tenant.

See [Tenant validation](docs/validation.md) for the complete validation scope, acceptance criteria, and known boundaries.


## Architecture overview

<p align="center">
  <img src="docs/diagrams/licenseguard-architecture.svg" alt="LicenseGuard security monitoring and license governance architecture" width="500">
</p>

<p align="center">
  <em>LicenseGuard — Security event detection, identity enrichment, audit correlation, license intelligence, and notification handling.</em>
</p>

For the detailed processing workflow, see [How LicenseGuard works](docs/architecture.md).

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
