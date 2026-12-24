# LicenseGuard

**Microsoft 365 license security monitoring with Defender for Cloud Apps, Power Automate, Excel Online (Business), and Office Scripts.**

LicenseGuard compares audited entitlement snapshots, records the actor reported by the source, and produces actionable HTML security notifications. It detects assignments, removals, replacements, and disabled-service-plan changes when sufficient audit evidence is available. It never changes licenses.

> **Private, unlicensed preparation release — 0.2.0.** Publication rights have not been confirmed. Do not publish this repository, enable public Pages, or add an open-source license yet. `private: true` prevents accidental npm publication; it does not control GitHub visibility.

## What is ready, and what needs validation

The processing core, generated paste-ready script, synthetic examples, workbook template, local regression suite, and deployment documentation are included. Local tests use a workbook API double, not Microsoft 365 services. No real tenant has been connected or changed, and the GitHub workflow has not run on a hosted repository. See the [release-readiness review](docs/release-readiness.md) for the private-import gate and remaining tenant checks.

**The primary deployment is automated native-email monitoring.** A Defender policy for `Change user license.` sends native alerts to an automation mailbox. Outlook **When a new email arrives (V3)** extracts the affected UPN, activity timestamp and actor Entra object ID. After an ingestion delay, the standard Defender connector retrieves activities; matching successful records and the workbook SKU catalog reach the Office Script. Confirmed deltas generate HTML mail; unresolved evidence generates review-required mail. Manual enrichment is recovery only. See [deployment](docs/deployment.md), the [architecture review](docs/architecture-review.md), and the [schema compatibility checklist](docs/compatibility-checklist.md) for tenant-validation assumptions.

This is a low-volume detective control, not a complete license inventory, transaction log, or exactly-once delivery system. The no-premium route has retrieval limits; manual audit enrichment is available when automated evidence resolution fails. There is no additional Azure resource, dedicated server, database, or runtime package dependency.

## Architecture

```mermaid
flowchart LR
    A[Microsoft 365 entitlement change] --> B[Underlying audit records]
    B --> C[Defender activity policy]
    C --> D[Native alert email to automation mailbox]
    D --> E[Outlook new email V3: extract UPN, time, actor ID]
    E --> F[Ingestion delay and standard activity retrieval]
    F --> H[Correlate successful audit candidates]
    H --> J[Office Script: reconstruct fragments and compare states]
    I[Manual export: recovery only] -.-> J
    K[Excel SKU catalog] --> J
    J --> L[Excel pending history]
    L --> M[Outlook HTML notification]
    M -->|Action succeeds| N[Office Script acknowledgement]
    E -->|Extraction failure| G[Review-required notification]
    J -->|Unresolved evidence| G
```

## Capabilities

| Capability | Behavior |
| --- | --- |
| Change classification | Set differences between explicit old/new SKU snapshots; plan differences within retained SKUs |
| Actor attribution | Uses the audit actor; preserves application identities and unknown actors |
| Correlation | Explicit record IDs or audit correlation ID first; actor + target + ±10 minutes only as labeled heuristic |
| Fragment handling | Reassembles complete additionalDetails sequences and compatible snapshots; conflicts/missing parts require review |
| LicenseAssignmentDetail | Supplements plan lists; partial detail alone never establishes complete SKU membership |
| Duplicate suppression | Canonical transaction/event + actor + target + delta; independent of Defender alert grouping keys |
| Delivery recovery | Persist pending, send, acknowledge; replay pending after failure |
| Resource bounds | 100 input records, 250,000 input characters, 100 pending / 1,000 history rows, 750,000 serialized history characters |
| Retention | Seven days for sent rows, cleaned during process/drain; pending is never silently evicted |
| Product names | Editable, sourced starter catalog; unknown identifiers remain visible |
| Escaping | All dynamic HTML text escaped; no untrusted links, remote images, or raw HTML insertion |

## Deploy

1. Review [research and compatibility findings](docs/research.md), [security](SECURITY.md), and [known limits](docs/limitations.md).
2. Upload [LicenseGuard.xlsx](workbook/LicenseGuard.xlsx) to a restricted OneDrive for Business or SharePoint library supported by Excel Online (Business).
3. In Excel on the web, open **Automate → New Script** and paste all of [LicenseGuard.ts](office-scripts/LicenseGuard.ts). Save as `LicenseGuard`.
4. Follow [Power Automate deployment](docs/deployment.md) and [Defender policy setup](docs/defender-policy.md).
5. Complete the [tenant acceptance checklist](docs/validation.md), including all four change types, before relying on enriched notifications.
6. Assign an operational owner for [recovery](docs/troubleshooting.md) and [bulk-change maintenance](docs/maintenance.md).

Do not replace your operational workbook with a fresh template during upgrades: the history is the duplicate-suppression and delivery-recovery state.

## Local development

Requires Node.js 22.18+ (CI uses 24), npm, and Python 3 for workbook validation. No tenant credentials are needed.

```sh
npm ci --ignore-scripts
npm run check
python tools/verify_workbook.py
```

`npm run build` assembles the self-contained script from `src/core.ts` and `src/adapter.ts`, and regenerates synthetic samples, HTML examples, and catalog CSV. TypeScript 4.0.3 checks compatibility against the minimal Excel API contract in `tests/excel-api.d.ts`; this does not replace the Office Scripts editor's checks. See [validation](docs/validation.md).

## Repository map

| Path | Purpose |
| --- | --- |
| `src/` | Pure processor and workbook adapter |
| `office-scripts/LicenseGuard.ts` | Generated, self-contained administrator script |
| `workbook/LicenseGuard.xlsx` | Reusable three-sheet template with `Catalog` and `History` tables |
| `catalog/` | Maintainable product identifiers and provenance |
| `templates/` | Actual rendered synthetic HTML notification examples |
| `samples/` | Synthetic normalized, UAL, Graph, malformed, and fragmented examples |
| `tests/` | Core, adapter, and fixture regressions |
| `docs/` | Deployment, operation, research, and acceptance guides |
| `.github/workflows/ci.yml` | Tests, type check, generated-file drift and workbook validation |

See [CONTRIBUTING.md](CONTRIBUTING.md), [CHANGELOG.md](CHANGELOG.md), and [PUBLICATION.md](PUBLICATION.md). Microsoft product names and SKU identifiers identify Microsoft products; LicenseGuard is not a Microsoft product or endorsement.
