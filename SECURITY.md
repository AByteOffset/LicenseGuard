# Security and privacy

LicenseGuard is a detective security control. It does not remediate, assign/revoke licenses, close Defender alerts, or alter policy state. There is no promise of exactly-once delivery or complete audit coverage.

## Trust boundaries and controls

Audit text, native email text and catalog labels are untrusted display data. The primary flow uses Outlook V3 with validated native sender/subject and identity-field selectors; these filters do not replace Exchange anti-spoofing controls. Do not forward arbitrary email into the trusted native-alert channel or infer an actor from the first GUID. Missing/ambiguous extraction produces review. The parser uses allowlisted shapes, bounded arrays/strings and JSON parsing, never `eval`, arbitrary property traversal, or a network call. Unknown/malformed records produce review; malformed top-level input or corrupt state fails the action and uses the operational failure path. Dynamic HTML is escaped for `&`, `<`, `>`, quotation marks and apostrophes. No audit-supplied URL, image, attachment, CSS, script or HTML is inserted. Notifications use fixed subjects and recipients configured by the operator.

History stores opaque JSON keys and JSON payloads, which start with JSON delimiters, plus script-generated status/UTC values. It never writes raw actor or target strings as Excel formulas. The template contains no formulas, macros or external links. Keep Catalog cells as plain text and reject imported formulas. A workbook editor can alter state or product labels; workbook access is a security boundary, not a tamper-proof audit ledger. A compromised flow owner can redirect mail or replace the script. Restrict and review both permissions.

## Least privilege

| Identity / role | Needed access | Avoid |
| --- | --- | --- |
| Setup administrator | Permission to configure app collection, policy and approved flows | Keeping setup privileges on the routine automation identity |
| Defender connection owner | Minimum supported read access for alert/activity retrieval; validate connector authentication locally | Broad tenant administration solely to run this monitor |
| Excel connection identity | Write access to this specific workbook/library and permission to run the approved script | Unrestricted shared drives and anonymous sharing |
| Mail connection identity | Licensed sender mailbox; approved Send As permission only if using a shared mailbox | Sending to arbitrary addresses from audit input |
| Intake mailbox identity | Read access to the dedicated automation user mailbox for V3 | Broad mailbox access or accepting spoofed/forwarded native alerts |
| Analyst | Read access to relevant alerts/audit evidence and authorized notifications | Workbook state editing unless performing recovery |

Microsoft documents Security Reader as read-only with token creation capabilities and legacy tokens inheriting issuer privileges. Confirm the effective permissions for your connector and tenant's current RBAC, rather than assuming the role name proves access. Use an approved setup role for policy creation, then remove elevated access. See [admin access](https://learn.microsoft.com/en-us/defender-cloud-apps/manage-admins) and [legacy token behavior](https://learn.microsoft.com/en-us/defender-cloud-apps/api-tokens-legacy).

## Credential handling

Store credentials only in approved Power Automate connections or the organization's secret-management process. Never put tokens in workbook cells, script parameters, Compose actions, sample JSON, environment files committed to Git, screenshots, or notifications. Use MFA/Conditional Access for administrators and approved workload identity controls where supported. Document ownership, rotation/expiry, break-glass procedure and offboarding; test connection renewal on a disposable workflow before changing production.

The connector's key-based documentation and newer OAuth API documentation differ. Do not copy an OAuth bearer token into a legacy key field without documented connector support, and do not create new broad permissions to bypass a connection failure. See [research](docs/research.md).

## Data minimization and retention

All repository identities and audit examples are synthetic. Public Microsoft product GUIDs are catalog identifiers, not real tenant IDs. The runtime History contains actor/target identities, audit references, entitlement changes and rendered notification payloads. Store one tenant per workbook, in a restricted location with reviewed access and change/version auditing. Mail is another copy of this data; use fixed authorized internal recipients and an appropriate classification.

Sent rows expire after seven days only when processing/drain runs. Pending rows remain until explicit resolution and can be older. Resource bounds stop processing rather than discarding pending evidence. Flow run history, exported audits, workbook versions/backups, legal holds and email retention are separate: deleting rows does not delete those copies. Set organizational retention policies for each store and execute quiet-day cleanup. Do not log full evidence in CI or support tickets. Enable secure inputs/outputs wherever feasible and review downstream exposure.

## Abuse cases and residual risks

- A malicious or compromised administrator may disable policies, exceed alert limits, alter flow ownership, or tamper with workbook history. Monitor those controls independently.
- Same-time changes, reused correlation IDs and incomplete audit snapshots can be ambiguous. The core does not decide who acted from proximity alone. Validate transaction identity uniqueness; use record IDs when the provider correlation ID is unsuitable.
- Audited actor identity is evidence, not proof of a person at a keyboard. Service principals, delegated administration and automated group processing need separate investigation.
- Excel and Outlook do not share a transaction. Timeout/replay can duplicate mail; restoring state can cause repeats or missed acknowledgements. Follow recovery.
- Alert loss, missing source telemetry, disabled connectors, schema drift and ingestion delay can reduce coverage. Native alerting, operational checks and independent audit reconciliation remain necessary.
- The flow has no application-level lock. Trigger concurrency 1 is safe only with one writer and no concurrent manual edits or recovery flows.

## Reporting a vulnerability

While this repository is private, contact its authorized owner through an approved private channel. Do not file public issues containing exploit data, tenant payloads or credentials. Provide a minimal synthetic reproduction, affected version, expected impact and proposed mitigation. A public security contact and disclosure policy must be established before publication. Never include real secrets to demonstrate exposure; if a secret was exposed, revoke/rotate it and follow the organization's incident process.
