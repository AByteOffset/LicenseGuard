# LicenseGuard

LicenseGuard is a detective identity security and license governance control for individual Microsoft 365 license changes. It combines a Microsoft Defender for Cloud Apps activity policy, native alert email, Power Automate, and one Excel Office Script. It reports an affected user, the audited actor, and assigned, removed or modified license entitlements. It never assigns, modifies or revokes a license.

**Private refactoring draft (0.3.0).** This branch packages the operator-supplied production Office Script as the authority. It preserves `main(workbook, matched, catalog)`, its `rawDataJson` parsing, `RecentAlerts` duplicate history, HTML return value and review errors. The prior v0.2.0 implementation remains on `main`. No public release or open-source license is authorized.

The operator reports that the original automation has detected individual Microsoft 365 Business Premium assignments and removals, Teams Premium assignments, and suppressed duplicate notices in production. Those are prior observations, not results reproduced by this repository. Local tests use only synthetic records and a workbook double; replacements, disabled-plan changes, fragment failures and other edge cases still need acceptance in a Microsoft 365 tenant. [Tenant validation](docs/validation.md) states the boundary.

The existing repository's [GitHub Actions run for v0.2.0](https://github.com/AByteOffset/LicenseGuard/actions/runs/51676677259) completed successfully. That run does **not** validate this refactoring branch; check its own CI result before merge. The project remains private.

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

## Deploy

1. Review [security](SECURITY.md), [limitations](docs/limitations.md) and the [audit input contract](docs/input-contract.md).
2. Configure the [Defender activity policy](docs/defender-policy.md) and an automation mailbox receiving native alerts.
3. Upload [LicenseGuard.xlsx](workbook/LicenseGuard.xlsx) to a restricted OneDrive for Business or SharePoint location. Paste the complete [Office Script](office-scripts/LicenseGuard.ts) into Excel for the web → **Automate → New Script**.
4. Use the [Power Automate deployment guide](docs/deployment.md). The supplied original source contains two verified Run script expressions. The original expressions for email/profile extraction, audit filtering and result checks were not included; those slots are explicitly marked for the operator's verified values. Do not treat the guide as a fully copy-and-paste flow until those are supplied and tested.
5. Paste the [SKU catalog](catalog/sku-catalog.json) into the `SKU_Catalog` Compose action, then run [synthetic samples](samples/README.md) on a disposable workbook and complete [tenant acceptance](docs/validation.md).

The catalog is a small, maintained product map, not a tenant inventory. Unknown SKU GUIDs remain visible. [HTML examples](templates/README.md) are exact sample output from the original processor.

## Local checks

Requires Node.js 22.18+, npm and Python 3. No Microsoft 365 credentials are required.

```sh
npm ci --ignore-scripts
npm run check
python3 tools/verify_workbook.py
```

The checks run synthetic regressions against the copied source, type-check it with TypeScript 4.0.3 and verify the blank XLSX structure. They do not certify the Office Scripts editor or Power Automate connector behavior. See [contributing](CONTRIBUTING.md), [change history](CHANGELOG.md), [recovery](docs/troubleshooting.md), [bulk-change maintenance](docs/maintenance.md) and [publication controls](PUBLICATION.md).
