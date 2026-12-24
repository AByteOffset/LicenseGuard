# Known limitations

- **No complete audit coverage guarantee.** Policy filters, alert caps, connector ingestion, source auditing, unsupported operations, group licensing and service provisioning all affect visibility.
- **No universal automatic evidence binding.** The baseline emits review notices. Automated deltas require tenant-verified actor/target/link extraction and supported detailed audit records. The standard activity query is actor-scoped and not fully paginated through the documented action.
- **No exactly-once delivery.** Mail acceptance and Excel acknowledgement are separate. Pending replay, service retries, history expiry/reset and unstable source identities can duplicate notifications.
- **Low throughput.** Serialized flow execution and the default 22-minute enrichment sampling interval can create queues. This workbook is unsuitable for large bulk jobs or sustained high-volume monitoring.
- **No transaction or distributed lock in Excel.** One writer is required. A partially completed script can leave partial state; corrupt rows fail visibly and require recovery.
- **Bounded state, bounded duplicate window.** Row count and aggregate character budgets may be reached before seven days. Pending entries are not auto-evicted. Cleanup needs process/drain execution; platform version/mail retention is separate.
- **Supported snapshots only.** Complete SKU lists with disabled-plan lists are the strongest input. Missing data, non-JSON descriptive license text, `AssignedPlans` provisioning fields, raw byte fragments and multi-target Graph records require review or an explicit tested extension.
- **No snapshot cache across calls.** Accumulate related fragments during retrieval and pass them in one processing batch. The workbook retains notifications, not raw source fragments.
- **Conservative classification.** Conflicting snapshots in the same transaction are not flattened. Unchanged snapshots and missing actor/plan evidence produce review. Unknown SKU GUIDs remain visible; the five-product catalog is a starter subset, not all Microsoft SKUs.
- **Source identity semantics matter.** No directory lookup resolves UPNs to GUIDs. Reused correlation IDs need a distinct transaction binding or record-ID fallback. Catalog name updates do not change duplicate keys.
- **Actor is not always human.** Application/delegated/group-driven events may not identify an individual administrator. The software must not manufacture attribution.
- **Host validation outstanding.** Local TypeScript checks use a minimal API declaration and tests use a workbook double. Live editor acceptance, connector response mapping, locking, DLP, HTML rendering in Outlook, service limits and delivery require tenant validation.
- **Commercial-cloud starting point.** Verify sovereign-cloud restrictions, Office Scripts availability and current licensing in your environment. No sovereign-cloud support is asserted.
- **Private and unlicensed.** Community-oriented packaging is not publication approval or a grant of open-source rights.
