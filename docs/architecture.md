# Validated deployment path

```mermaid
sequenceDiagram
    participant D as Defender for Cloud Apps
    participant M as Automation mailbox
    participant F as Power Automate (concurrency 1)
    participant X as Excel Office Script
    D->>M: Native Change user license alert
    M->>F: When a new email arrives (V3)
    F->>F: Text, affected UPN, user profile, actor object ID
    F->>F: Audit ingestion delay
    F->>D: Get activities
    D-->>F: rawDataJson records
    F->>F: Timestamp, successful matching events, Match Count
    F->>F: Compose SKU catalog
    F->>X: main(workbook, matched, catalog)
    X->>X: Compare licenses and reserve RecentAlerts key
    X-->>F: HTML, empty string, or error
    F->>M: Confirmed HTML or review-required message
```

The original script is one processing stage. The workbook starts blank; `RecentAlerts` is its bounded duplicate cache. A nonempty result is sent as HTML. A duplicate or unchanged event yields an empty string. A failure needs review. The flow runs one instance at a time so workbook history is not edited concurrently.

The documented architecture does not include durable delivery acknowledgement. A history key is reserved before Outlook sends; therefore recovery after a send failure must use the original returned HTML or explicit history-row reconciliation. The [recovery guide](troubleshooting.md) explains this tradeoff.
