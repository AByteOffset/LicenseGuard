# Architecture compatibility review

Reviewed the existing `src/core.ts`, `src/adapter.ts`, generated script, tests, deployment guide, input contract, README, architecture, policy setup, security and operational docs before changing the implementation.

| Finding in 0.1.0 | Correction |
| --- | --- |
| Primary guide used Defender's direct alert trigger and a review-only baseline | Primary guide now uses native policy email, automation mailbox and Outlook V3 with automatic field extraction/retrieval |
| Actor/target bindings were left blank by default | Deployment uses the existing validated email binding, with explicit selectors and automatic review on extraction failure |
| Default retrieval used three queries over 22 minutes | One configurable ingestion delay and standard activity query; retries/manual exports are recovery options |
| AssignedLicense snapshots were supported but LicenseAssignmentDetail was not | Recognizes detail arrays, supplements plan lists, checks conflicts and avoids false removal inference from partial details |
| Fragmentation meant before-only/after-only snapshots, not additionalDetails sequences | Reconstructs complete sequenced payloads with identity, count, order, conflict and size validation |
| Graph matching used target GUID only | Prefers target UPN when present, compatible with email's affected-user UPN |
| Every limited query produced review even when scoped evidence resolved | Adds explicit `bounded` scope, distinct from saturated `limited` and unknown; does not claim full coverage |
| Durable pending/ack state and escaping already addressed core recovery risks | Retained unchanged storage protocol and escaped HTML; no new infrastructure/dependencies |

The resulting primary workflow follows the requested architecture. Manual audit enrichment is only a recovery path after automated parsing/retrieval cannot resolve evidence. Catalog data is read from the existing workbook and passed to the processing core, avoiding an unnecessary Excel connector query.

Exact native email labels and actual Defender item shapes were not available in this workspace. The [compatibility checklist](compatibility-checklist.md) identifies the assumptions requiring tenant validation, especially serialized license values and sequenced payload structure. Local checks validate code/data contracts, not live Microsoft service behavior. Nothing was published or deployed.
