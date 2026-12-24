# Native alert and Defender audit compatibility checklist

This checklist separates the architecture already validated by the requester from the exact payload contracts locally exercised here. **No live tenant payload was supplied or accessed during this review.** Record pass/fail and a private evidence reference for each row before go-live. Keep all real emails/audit exports outside Git.

## Native mailbox intake

| Check | Implementation / expected behavior | Tenant validation required |
| --- | --- | --- |
| Policy activity | Single `Change user license.` activity generates native alert email | Confirm exact activity and policy filters; exercise assignment, removal, replacement and plan-only change |
| Delivery route | Native email delivered directly to automation user mailbox; Outlook V3 trigger | Confirm actual sender, subject, folder, anti-spoofing and DLP settings |
| Affected identity | Extract affected user's UPN, not actor UPN/display name | Confirm exact native field selector and self-change behavior |
| Actor | Extract performing actor's **Entra object GUID** | Confirm this is not tenant ID, target ID, app ID or a GUID from an unrelated link |
| Activity timestamp | Source event UTC ISO; receipt time is not substituted | Confirm native timezone, fractional seconds and conversion; test delayed arrival |
| HTML/text mapping | Existing validated selectors or exact-once markers from deployment guide | Example labels are synthetic. Check wrapping, links, localized headings and duplicate labels |
| Alert reference | Mail `internetMessageId`, fallback message `id`, not audit correlation ID | Confirm nonempty, stable and within the 256-character identifier budget; if larger, supply an actual short native alert ID instead |
| Missing/ambiguous extraction | Fixed review-required mail and flow reference; no query with a guessed actor | Exercise missing labels, multiple UPNs/GUIDs, missing time, protected/truncated mail |

## Connector envelope and identity

| Check | Supported contract | Tenant validation required |
| --- | --- | --- |
| Activity retrieval | Standard Defender action queried with the performing actor GUID, limit 100 | Confirm actor scope, actual result ordering and whether older relevant records can be omitted |
| Response array | Flow example uses response `data` | Verify the shape; missing/invalid arrays are not evidence of no changes |
| Record wrapper | Direct supported object, `AuditData` object/JSON string, or `rawEventData` object/JSON string | `rawEventData` spelling/type is not promised by the public connector item schema; bind your actual response |
| Operation/result | Case-insensitive Change user license, Update user or Set license properties, optional trailing period; Success/Succeeded only | Verify field names and statuses; do not reinterpret missing or failure as success |
| UAL identity | `Id`, `CreationTime`, `ObjectId`, `UserId`, `InterSystemsId` | Determine whether `UserId` is the actor GUID or UPN; GUID-to-UPN equivalence is not inferred; validate correlation semantics |
| Graph identity | `id`, `activityDateTime`, `initiatedBy.user.id` (or app identity), single `targetResources` entry | Target prefers `userPrincipalName`, falling back to `id`; mailbox flow requires UPN. Multi-target records require review |
| Correlation | Same actor/target, event time ±10 minutes, one candidate transaction unless explicitly linked | Distinct candidate transactions remain ambiguous; alert grouping key is never the audit transaction ID |
| Query completeness | `bounded` for a validated scoped, unsaturated query; `limited` when at cap/continuation; `unknown` otherwise | Fewer than 100 items is not a guarantee of complete tenant coverage; monitor ingestion gaps |

## License property compatibility

| Actual property family | Supported representation and handling | Unsupported / validation boundary |
| --- | --- | --- |
| `AssignedLicense` / `AssignedLicenses` | UAL `ModifiedProperties` Name/OldValue/NewValue or Graph `modifiedProperties` displayName/oldValue/newValue. Values are arrays or JSON strings encoding arrays of objects with SkuId/skuId and optional DisabledPlans/disabledPlans | Validate whether values represent the **complete SKU set** in your source. Text blobs such as `SkuId=...`, arrays of descriptions, non-JSON syntax and alternative nested structures are not silently parsed |
| Old/new missing versus empty | Missing/null remains unknown; explicit `[]` is empty entitlement state | Never turn parsing failure, null or an absent side into `[]` |
| `LicenseAssignmentDetail` | Recognized independently. Supported object arrays use the same SKU/disabled-plan fields. For matching SKUs, detail fills missing plan lists in AssignedLicense snapshots; contradictory plan lists cause review | Its presence alone does not establish complete SKU membership. Nested assignment paths, duplicate SKU paths and metadata-only variants require validation/review, not implicit flattening |
| Detail-only records | Compare explicitly present common SKUs for known plan deltas, with a separate membership-coverage review | Omitted SKU is **not** treated as removed; detail-only addition/removal cannot establish an entitlement replacement |
| Merged detail versus sequence | Do not automatically link separate merged records to sequence records by proximity | Different correlation IDs remain separate transactions; same target/time/delta alone does not justify deduplication or attribution |
| `AssignedPlan(s)` | Not interpreted as disabled-plan entitlements | Provisioning status/aggregate service availability is not equivalent to DisabledPlans; requires a separately verified parser |
| SKU resolution | Workbook Catalog; unknown/duplicate mappings retain GUID as Unknown SKU | Starter catalog is a subset; maintain product mappings separately from service-plan IDs |

## Fragmented `additionalDetails`

| Check | Implemented rule | Tenant validation required |
| --- | --- | --- |
| Graph container | `additionalDetails` key/value entries for `id`, `seq`, `b`, `c` | Confirm all four metadata keys and types appear as expected |
| UAL container | `ExtendedProperties` item Name=`additionalDetails`, Value as JSON array of compact `{id,seq,b,c}` packets; direct compact arrays also accepted | Confirm exact nesting/casing and JSON encoding layers |
| Sequence identity | Group by fragment id + audit correlation + actor + target + operation | Prove fragment group uniqueness and stable metadata across parts; unlike alert IDs these values join source pieces |
| Order/count | Positive 1-based integer `seq`, integer `c` up to 100; all positions 1..c required | Zero-based numbering and alternate metadata formats are rejected; do not guess the base |
| Payload | Concatenate literal `b` strings in numeric order, then JSON-parse once | Never trim pieces, remove backslashes globally or concatenate unrelated groups |
| Reconstructed body | Object containing `targetUpdatedProperties`, an array or JSON string encoding an array of modified properties | Other body structures require an explicit tested extension; source metadata cannot be overwritten by arbitrary inner fields |
| Duplicate parts | Identical content at one sequence position accepted; conflicting bytes/counts rejected | Test real replays and duplicate source record IDs |
| Missing/malformed/failed parts | No fabricated full state; review notice; all successful parts must be present in one batch | Resubmit after ingestion or recover full evidence; workbook does not cache raw fragments across calls |
| Timing/size | Group timestamps within ten minutes; normal input, record and notification budgets still apply | Large bundled SKUs can exceed budgets; never truncate input to make it fit |

## Evidence basis

Microsoft documents the [directoryAudit container](https://learn.microsoft.com/en-us/graph/api/resources/directoryaudit?view=graph-rest-1.0) and [UAL administrative schema](https://learn.microsoft.com/en-us/office/office-365-management-api/office-365-management-activity-api-schema), but those do not promise every licensing property's serialized layout. Microsoft also documents a [historical move of TargetUpdatedProperties to ModifiedProperties](https://learn.microsoft.com/en-us/office/office-365-management-api/troubleshooting-the-office-365-management-activity-api), reinforcing the need to verify actual payloads.

The `id/seq/b/c` layout and separate merged-event behavior have been described in [first-hand sequence-event observations](https://michev.info/blog/post/6168/sequence-events-in-the-entra-audit-log-and-how-to-work-with-them). These observations inform compatibility tests, not a Microsoft contractual schema guarantee. The repository's examples are independently constructed synthetic fixtures, not copied tenant records.

The [Defender connector reference](https://learn.microsoft.com/en-us/connectors/cloudappsecurity/) documents actor-based retrieval but leaves activity objects loosely specified. The [Outlook connector](https://learn.microsoft.com/en-us/connectors/office365/) and [Content Conversion connector](https://learn.microsoft.com/en-us/connectors/conversionservice/) document trigger and conversion limits. Validate the complete chain in your tenant; a passed unit test cannot validate mailbox delivery, native labels or the live connector binding.
