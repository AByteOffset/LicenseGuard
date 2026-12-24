# Known limitations

- **Bounded duplicate history:** `RecentAlerts` holds at most 500 rows. The oldest entry is dropped at capacity; there is no time-based expiry or durable audit archive.
- **Heuristic duplicate matching:** the same event/group key for a user and actor is suppressed. Across different property representations, the same delta within 60 seconds can also be suppressed when no intervening different delta is found in history. Very rapid or out-of-order legitimate changes may be affected; this is not a transaction ledger.
- **Reservation before delivery:** the script stores a key before returning HTML. If email sending fails, a rerun may be suppressed. Follow the [recovery procedure](troubleshooting.md).
- **Delayed and incomplete evidence:** the Defender activity query can lag native mail. The script requires a nonempty, unambiguous matched set and all sequence parts in one call.
- **Partial license details:** the first `AssignedLicense` property wins over `LicenseAssignmentDetail`; the script does not merge both. `LicenseAssignmentDetail` can represent only part of a user's entitlement state. Validate meaning before interpreting omissions as removals.
- **Correlation and retrieval limits:** the recorded flow queries up to 100 activities by performing actor and matches the exact UTC second and affected UPN. Busy actors, delayed evidence, deleted/unresolvable profiles, service identities and native email format changes may cause failed or missed matches; investigate rather than assume no change.
- **Exact source shape:** `rawDataJson`, operation/result text, property names and `additionalDetails` encoding must match the [input contract](input-contract.md). Other schemas need review, not guessed parsing.
- **One writer:** a simultaneous flow run or manual workbook edit can race the history check. Trigger concurrency must remain one and maintenance must pause the writer.
- **Bulk changes:** alert limits, mailbox volume and 500-row history make planned bulk licensing a separate [maintenance procedure](maintenance.md).
- **No complete coverage or exactly-once delivery:** policy filters, alert caps, source auditing, connector authentication, retries and mailbox delivery can fail. An audited actor can be a service identity or delegated action; the notification is evidence, not proof of a person at a keyboard.
- **Tenant verification outstanding:** local tests use synthetic events and a workbook double. The original operator reports certain production cases, but this branch has not been run in a tenant.
