# Input contracts and normalization

## Script parameters

| Parameter | Type / default | Contract |
| --- | --- | --- |
| `command` | string | `process`, `drain`, or `ack` |
| `alertJson` | JSON string / `{}` | Normalized alert or Defender trigger body with verified extension fields |
| `recordsJson` | JSON string / `[]` | Array, maximum 100 records and 250,000 characters |
| `finalAttempt` | boolean / false | Emit review notification for unresolved evidence when true |
| `coverage` | string / `unknown` | `bounded` for a validated unsaturated candidate query; `complete` only for independently established completeness; `limited`/`unknown` produce review issues |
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

The primary mailbox flow sets `schema: "licenseguard/mail-v1"`: `actor` must be the extracted performing Entra object GUID and `target` the affected UPN. `id` holds the native email message reference, and `time` its activity time. Invalid/missing fields fail into the flow's review branch. The older direct-Defender envelope remains parser-compatible for recovery/backward compatibility, but is not the primary trigger.

## Supported record shapes

1. Explicit `schema: "licenseguard/v1"`, shown in [assignment sample](../samples/assignment.json). Required fields: `id`, `time`, `target`, supported `operation`, successful `result`. `actor` and `correlationId` may be empty. `before`/`after` contain full entitlement snapshots or null if missing.
2. UAL administrative object: `Id`, `CreationTime`, `ObjectId`, `UserId`, `Operation`, `ResultStatus`, `InterSystemsId`, and `ModifiedProperties`. The license property name is `AssignedLicense` or `AssignedLicenses`. `OldValue` and `NewValue` must be JSON arrays of `{ "SkuId": "GUID", "DisabledPlans": [] }`, or equivalent lowercase property names. An `AuditData` object or JSON-string wrapper is supported.
3. Graph directory audit: `id`, `activityDateTime`, `correlationId`, `activityDisplayName`, `result`, `initiatedBy`, and exactly one `targetResources` entry. Target identity prefers that entry's `userPrincipalName`, then `id`. Its `modifiedProperties` supplies license properties in `oldValue`/`newValue`. Actor preference: user ID, service principal ID, app ID. Display names are not identity joins.
4. An explicit `rawEventData` object/string wrapper around one of these objects. This is a supported adapter contract, **not a promise that the Defender connector emits this wrapper**.

Supported operations, case-insensitively and with an optional terminal period: `Change user license`, `Update user`, `Set license properties`. Accepted success statuses are `Success` and `Succeeded`. Missing/failed/other statuses produce review. Other operation names must be reviewed before extending the allowlist.

For a new source shape, edit `normalizeRecord` and add sanitized synthetic tests. Never recursively search arbitrary fields for GUIDs or parse human-readable descriptions with substring guesses. UAL textual license strings such as non-JSON `SkuId=...` and `AssignedPlans` provisioning-state objects are deliberately unsupported: route to review or implement a separately tested parser. Disabled-plan differences represent entitlement settings, not a guarantee of service provisioning or security effectiveness.

## Identity and fragmentation rules

Keep actor/target representations consistent. A UAL UPN and a Graph object GUID do not compare equal, and this version does not perform directory lookups. The primary mailbox path queries and correlates using the actor object ID; a UAL source exposing only a UPN needs a verified identity mapping before use. Preserve the initiating app instead of asserting that its owner performed the operation. UAL `UserId` is used only when the selected audit shape defines it as the initiating identity; unsupported alternate `Actor` arrays require an explicit binding.

Missing or null snapshots remain unknown. Only an explicit empty JSON array means no assigned SKUs. Missing disabled-plan lists stay unknown; they never imply all plans enabled. Snapshots are normalized for case, SKU order, and duplicate plan order. Duplicate SKUs and invalid GUIDs are rejected.

Combine a before-only and an after-only snapshot only when the original audit transaction, actor, and target match. The processor also reconstructs supported sequenced `additionalDetails`: Graph key/value `id`, `seq`, `b`, `c`, or UAL ExtendedProperties Name=`additionalDetails` Value encoding compact packets. It requires the same group/transaction/actor/target/operation, all positions 1..c, matching counts, no conflicting duplicate bytes, and bounded timestamps/size. It concatenates literal `b` pieces, then parses an object with `targetUpdatedProperties` (array or JSON-encoded array). Unsupported raw fragments are not guessed. Pass all parts in one call. Repeated conflicting snapshots trigger review; several strongly linked transactions can each emit a notice.

`LicenseAssignmentDetail` is parsed separately using the same SKU/disabled-plan array representation. It can supply missing plan lists for SKUs already established by `AssignedLicense`. Contradictory plan lists are rejected. Detail-only records may establish plan changes for common SKUs but always carry a membership-coverage review; omission is never inferred to be SKU removal. Nested assignment-path structures, metadata-only detail and string descriptions require an explicit tested binding. See the full [compatibility checklist](compatibility-checklist.md).

Sample files are synthetic teaching fixtures, not captures certified to match every live Microsoft payload. Graph examples use readable synthetic identity strings for clarity. In tenant input, preserve the actual stable source identifiers without committing them to this repository.
