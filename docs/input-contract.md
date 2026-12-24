# Input contracts and normalization

## Script parameters

| Parameter | Type / default | Contract |
| --- | --- | --- |
| `command` | string | `process`, `drain`, or `ack` |
| `alertJson` | JSON string / `{}` | Normalized alert or Defender trigger body with verified extension fields |
| `recordsJson` | JSON string / `[]` | Array, maximum 100 records and 250,000 characters |
| `finalAttempt` | boolean / false | Emit review notification for unresolved evidence when true |
| `coverage` | string / `unknown` | `complete` only after retrieval completeness was independently established; other values produce a coverage issue |
| `ackJson` | JSON string / `[]` | Array of exact opaque notification keys returned by the processor |
| `nowIso` | UTC ISO string / empty | Empty uses runtime UTC; explicit values are for deterministic tests/recovery |

`process` and `drain` return a JSON **string**, not a structured object. Parse the Run script `result` field with `json(...)`. The result contains `notifications`, `issues`, `retry`, `matched`, and `pending`. Each notification contains `key`, `alertId`, `kind`, `confidence`, `actor`, `target`, `time`, `recordIds`, `details`, `subject`, and `html`. At most 20 pending notices are returned per call. `ack` returns `acknowledged`.

## Normalized alert

```json
{
  "id": "synthetic-alert-001",
  "time": "2026-12-01T12:00:00.000Z",
  "actor": "admin@example.com",
  "target": "person@example.com",
  "correlationId": "synthetic-transaction-001",
  "eventIds": []
}
```

`id` and `time` are required. The rest may be absent. Use the source event start time, not email arrival time. Raw Defender `ProviderAlertId` and `StartTimeUtc` are accepted. **`CorrelationKey` is an alert grouping field, not an audit transaction ID. `CompromisedEntity` is not automatically the actor or target.** Unknown identity fields stay empty. Strong links are explicit audit record IDs or an audit correlation ID whose semantics you verified. With no strong link, matching requires both actor and target and the bounded time window. Multiple candidate transactions make the heuristic ambiguous.

## Supported record shapes

1. Explicit `schema: "licenseguard/v1"`, shown in [assignment sample](../samples/assignment.json). Required fields: `id`, `time`, `target`, supported `operation`, successful `result`. `actor` and `correlationId` may be empty. `before`/`after` contain full entitlement snapshots or null if missing.
2. UAL administrative object: `Id`, `CreationTime`, `ObjectId`, `UserId`, `Operation`, `ResultStatus`, `InterSystemsId`, and `ModifiedProperties`. The license property name is `AssignedLicense` or `AssignedLicenses`. `OldValue` and `NewValue` must be JSON arrays of `{ "SkuId": "GUID", "DisabledPlans": [] }`, or equivalent lowercase property names. An `AuditData` object or JSON-string wrapper is supported.
3. Graph directory audit: `id`, `activityDateTime`, `correlationId`, `activityDisplayName`, `result`, `initiatedBy`, and exactly one `targetResources` entry. That entry's `modifiedProperties` supplies `AssignedLicenses` with JSON arrays in `oldValue`/`newValue`. Actor preference: user ID, service principal ID, app ID. Display names are not identity joins.
4. An explicit `rawEventData` object/string wrapper around one of these objects. This is a supported adapter contract, **not a promise that the Defender connector emits this wrapper**.

Supported operations, case-insensitively and with an optional terminal period: `Change user license`, `Update user`, `Set license properties`. Accepted success statuses are `Success` and `Succeeded`. Missing/failed/other statuses produce review. Other operation names must be reviewed before extending the allowlist.

For a new source shape, edit `normalizeRecord` and add sanitized synthetic tests. Never recursively search arbitrary fields for GUIDs or parse human-readable descriptions with substring guesses. UAL textual license strings such as non-JSON `SkuId=...` and `AssignedPlans` provisioning-state objects are deliberately unsupported: route to review or implement a separately tested parser. Disabled-plan differences represent entitlement settings, not a guarantee of service provisioning or security effectiveness.

## Identity and fragmentation rules

Keep actor/target representations consistent. A UAL UPN and a Graph object GUID do not compare equal, and this version does not perform directory lookups. `ActorQueryId` in the flow may therefore differ from the `ActorEvidenceId` used for correlation. Preserve the initiating app instead of asserting that its owner performed the operation. UAL `UserId` is used only when the selected audit shape defines it as the initiating identity; unsupported alternate `Actor` arrays require an explicit binding.

Missing or null snapshots remain unknown. Only an explicit empty JSON array means no assigned SKUs. Missing disabled-plan lists stay unknown; they never imply all plans enabled. Snapshots are normalized for case, SKU order, and duplicate plan order. Duplicate SKUs and invalid GUIDs are rejected.

Combine a before-only and an after-only record only when the original audit transaction, actor, and target match. Raw byte fragments must first be reconstructed by the trusted producer using a reliable record identity and ordering; this processor will not concatenate them. Repeated, conflicting snapshots trigger manual review. Several strongly linked transactions can each emit a notice.

Sample files are synthetic teaching fixtures, not captures certified to match every live Microsoft payload. Graph examples use readable synthetic identity strings for clarity. In tenant input, preserve the actual stable source identifiers without committing them to this repository.
