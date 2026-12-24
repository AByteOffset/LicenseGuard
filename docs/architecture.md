# How LicenseGuard works

LicenseGuard observes changes; it never assigns, removes or modifies licenses. The original implementation uses one serial Power Automate flow and one Office Script. No additional server or acknowledgement stage is part of the design.

```mermaid
sequenceDiagram
    participant D as Defender for Cloud Apps
    participant M as Automation mailbox
    participant F as Power Automate (concurrency 1)
    participant X as Excel Office Script
    participant S as Security mailbox
    D->>M: Native Change user license alert
    M->>F: When a new email arrives (V3)
    F->>F: Extract affected user and performing actor
    F->>F: One-minute audit ingestion delay
    F->>D: Get activities by actor object ID
    D-->>F: Activity records
    F->>F: Match affected user, action, success and UTC second
    F->>F: Compose SKU catalog
    F->>X: main(workbook, matched, catalog)
    alt Confirmed change
        X->>X: Reserve RecentAlerts key
        X-->>F: Nonempty HTML
        F->>S: Styled license-change email
    else Duplicate or unchanged
        X-->>F: Empty string
        F->>F: No confirmed email
    else Unresolved evidence or script failure
        X-->>F: Error
        F->>S: Review-required email
    end
```

## Responsibilities

| Component | Purpose | Does not do |
| --- | --- | --- |
| Defender policy | Detect matching license activity and send native alert mail | Prove an entitlement changed |
| Power Automate | Extract identifiers, query activities and retain all matching records | Guess missing fragments or change licenses |
| Excel Office Script | Reconstruct supported fragments, compare old/new license sets, resolve names and suppress duplicates | Guarantee complete audit coverage or mail delivery |
| Excel workbook | Retain up to 500 duplicate-history rows | Store a complete, tamper-proof audit ledger |
| Outlook | Deliver confirmed-change or review notifications | Authenticate a change from sender text alone |

Several Defender alerts can trigger several runs for one change. The original script records a history key before mail delivery. Successful duplicate or unchanged processing returns empty; a failure is not an empty result. Cross-representation suppression uses a 60-second comparison rule; see [limitations](limitations.md). Recover uncertain deliveries via [troubleshooting](troubleshooting.md).

The diagram describes the documented original architecture, not a new tenant validation. For the exact actions see [deployment](deployment.md); for the expected audit data see [input contract](input-contract.md).
