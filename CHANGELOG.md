# Changelog

## 0.4.0 — community deployment & documentation update (2026-12-24)

- Added hands-on troubleshooting, bulk maintenance, workbook-history reference, copy-paste synthetic test walkthrough, architecture and security checklists, and a clearer documentation index. Documented the expanded 620-product catalog and corrected one invisible trailing whitespace character in a Teams Shared Devices for Faculty GUID using Microsoft's product reference; no product entries removed or processor logic changed.

- Reorganized the original deployment into an 18-step beginner tutorial with exact action and field names, expression-entry instructions, an action-level flow diagram, checkpoints, styled-email setup and tenant validation. Expanded the Defender policy guide and simplified Quick Start; no runtime or architecture changes.

- Added a quick-start guide with connection prerequisites and step-by-step deployment links.
- Restored the genericized final styled notification layout, with a paste-ready Power Automate Body expression, static HTML preview and illustrative dark-mode image. The original Office Script and processing behavior are unchanged.

## 0.3.0 — community preview (2026-12-24)

- Added the MIT License, public-facing README and contribution guidance; runtime processor unchanged.
- The original-processor branch passed 21 regression tests and both push and pull-request CI.

- Completed the deployment guide from the original flow's recorded trigger, extraction, activity retrieval, filter, script and condition configuration. Labeled the activity-time expression as reconstructed and added synthetic native-email regression cases.
- Restored the operator-supplied production Office Script unchanged as the sole processor, with its original three-parameter interface and `rawDataJson` input.
- Replaced the prior populated workbook with a dedicated blank template; the script creates `RecentAlerts` and maintains a 500-row duplicate history.
- Removed the v0.2.0 processor, acknowledgement queue, generated script build and related deployment artifacts from this branch.
- Added synthetic regression coverage for original assignments, removals, replacements, disabled plans, duplicate suppression, fragments, malformed evidence and workbook history.
- Rewrote deployment, security, recovery and maintenance documentation around the original native-email flow; tenant-dependent bindings and unsupplied run-after settings remain validation items.
- The alternate v0.2.0 implementation remains recoverable in Git history.

## 0.2.0 — 2026-12-24

Private preparation release using an alternate processor and workbook queue. GitHub Actions completed successfully for that version. It remains in Git history for recovery and comparison; its runtime architecture is not used in 0.3.0.

## 0.1.0 — 2026-12-24

Initial private LicenseGuard preparation package.
