# Synthetic audit examples

All identities, transaction IDs and event records here are synthetic. Microsoft SKU GUIDs are public product identifiers. The invented service-plan GUID is used only for testing set differences. None of these files is a live tenant export or a guarantee of the exact payload your connector emits.

Each scenario file except `defender-alert.json` contains `alert`, `records`, `coverage`, and `expectedKinds`. Supply only `JSON.stringify(alert)` and `JSON.stringify(records)` to the corresponding script parameters. `coverage=complete` means the synthetic fixture is intentionally complete; do not copy that assurance into an unverified live query.

`fragmented.json` separates old and new snapshots across compatible records. `multiple.json` uses explicit event links to two transactions. `ambiguous.json` intentionally omits a transaction link. `ual-wrapper.json` and `graph.json` demonstrate supported adapters. `html-injection.json` is a harmless test string that must be escaped in output. `missing.json` and `malformed.json` exercise review behavior.

Regenerate with `npm run build`. Independent unit tests assert classification and failure semantics; fixture tests also guard the packaged examples.

`mailbox-assignment.json` uses an actor GUID and affected-user UPN. `license-assignment-detail.json` supplements SKU membership with disabled-plan detail. `additional-details-sequence.json` contains out-of-order sequenced payloads with id/seq/b/c metadata. `native-alert-email.txt` illustrates exact-once extraction markers only; it is not a captured or guaranteed native Defender email template. Validate your real selectors using the compatibility checklist.
