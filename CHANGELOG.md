# Changelog

## 0.2.0 — 2026-12-24

Private architecture-alignment update; no publication or tenant deployment.

- Made native Defender alert email → automation mailbox → Outlook V3 the primary automated path; manual enrichment is recovery only.
- Simplified default retrieval to one ingestion delay and one standard connector query, with matching successful candidates and explicit coverage flags.
- Added Graph target-UPN matching, mailbox-envelope validation, LicenseAssignmentDetail supplementation and conservative detail-only behavior.
- Added complete additionalDetails sequence reconstruction with metadata, missing-part, duplicate/conflict and isolation checks.
- Added a schema compatibility checklist, architecture review, synthetic sequence/mailbox fixtures and expanded regressions.
- Retained the workbook catalog/history protocol, no runtime dependencies and no license mutations.

## 0.1.0 — 2026-12-24

Private preparation release. Not published and no open-source license applied.

- Added a pure TypeScript audit processor and generated self-contained Office Script.
- Added compatible-fragment correlation, conservative ambiguity handling, entitlement and service-plan differences, HTML escaping, and readable SKU resolution.
- Added bounded Excel pending/sent history with acknowledgement, replay and retention behavior.
- Added reusable workbook, sourced starter catalog, synthetic audit cases and rendered HTML examples.
- Added core/adapter/regression tests, TypeScript 4.0.3 checking, workbook structural checks and GitHub Actions CI.
- Added Microsoft documentation research, Defender and Power Automate deployment, evidence-binding requirements, maintenance, recovery, security and tenant validation guides.

Live Microsoft 365 validation and publication rights remain outstanding.
