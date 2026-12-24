# Architecture and state model

```mermaid
sequenceDiagram
    participant D as Defender
    participant A as Automation mailbox
    participant F as Serialized Power Automate flow
    participant S as Office Script
    participant X as Excel History
    participant M as Outlook
    D->>A: Native Change user license alert email
    A->>F: When a new email arrives V3
    F->>F: Extract affected UPN, activity time, actor object ID
    F->>F: Wait for audit ingestion
    F->>D: Standard connector activity retrieval by actor ID
    F->>F: Match successful audit candidates
    F->>S: process(alert, matching records, finalAttempt)
    S->>X: Read SKU catalog
    S->>S: Reconstruct fragments, correlate, classify, escape HTML
    S->>X: Save new pending notifications
    S-->>F: Pending notification list
    loop Sequential notifications
        F->>M: Send HTML
        M-->>F: Action succeeds
        F->>S: ack(exact notification key)
        S->>X: Mark sent
    end
```

```mermaid
stateDiagram-v2
    [*] --> Pending: New evidence key persisted
    Pending --> Pending: Send fails or acknowledgement absent
    Pending --> Sent: Send action succeeded and ack persisted
    Sent --> Sent: Duplicate key observed
    Sent --> Expired: Seven days after acknowledgement
    Expired --> [*]: Cleanup during process or drain
```

The pure core accepts data and time supplied by its caller. It neither accesses Excel nor sends mail. The adapter validates workbook tables, reads the catalog and history, persists new rows, and returns JSON. `tools/build.mjs` removes module exports and appends the adapter to produce one paste-ready script.

No database transaction spans Outlook and Excel. A send accepted by Outlook followed by a failed acknowledgement leaves a pending row and can lead to duplicate delivery. A connector timeout can occur after the remote service acted. Excel writes are not transactional; partial failures require inspection and recovery. The design prioritizes visible pending work over silently marking unsent mail as delivered.

The key consists of event transaction identity (audit correlation ID, otherwise record ID), actor, target, and canonical old/new entitlement snapshots. It deliberately excludes the Defender alert ID, product display labels, and alert grouping key. Independent subsequent transactions with identical entitlement changes are retained. A provider that reuses correlation IDs for distinct identical changes needs a normalization binding that supplies distinct transaction identities, or leaves correlation empty and uses stable record IDs. Never invent an identity from only target and current license state.

Two fragment forms are supported. Compatible before-only and after-only snapshots join within one transaction/actor/target. Sequenced additionalDetails payloads join only with matching fragment group, transaction, actor, target and operation, complete 1-based part count and consistent duplicate bytes. Literal pieces are concatenated in order before parsing targetUpdatedProperties. Conflicting or missing pieces produce review. A separate merged LicenseAssignmentDetail event is not automatically joined across correlation IDs. See the [compatibility checklist](compatibility-checklist.md).

The primary workflow is automated from the native alert mailbox. A single ingestion delay and actor-scoped connector query keep the flow small. The workbook provides the catalog, avoiding a duplicate connector read. Manual audit export is recovery only. Native-email extraction errors also send review-required notifications, outside the script when no valid envelope can be formed.

The workbook is a bounded operational queue and duplicate cache, not the authoritative audit archive. Retention expiry, restoring backups, deliberate deletion of sent rows, or catalog reprocessing can change replay behavior. Use one workbook per tenant; never mix tenants into one correlation namespace.
