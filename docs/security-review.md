# Release security review — 0.2.0

Reviewed locally on 2026-12-24. Scope: source, generated script, synthetic samples, workbook, notification output, CI and deployment instructions. No tenant access or live penetration test was performed.

| Review area | Result and evidence |
| --- | --- |
| Mutation scope | Source contains no license or policy mutation API calls; only Excel history writes |
| HTML injection | Dynamic fields pass through `escapeHtml`; tests cover hostile actor/catalog text and all five escaped characters |
| Formula injection | Runtime untrusted data is serialized inside JSON cells; no formula API is used; template XML has no formulas |
| Identity attribution | No use of `CompromisedEntity` or alert `CorrelationKey` as implicit attribution; ambiguous heuristics produce review |
| Fragment correctness | Unknown snapshots remain unknown; sequence count/order/content/identity conflicts fail to review; LicenseAssignmentDetail cannot infer membership removal from missing entries |
| Mail intake | Strict mailbox actor GUID/target UPN validation; event time never replaced with receipt time; sender/subject filters are explicitly not authentication |
| Duplicate semantics | Event/transaction identity plus canonical delta; tests distinguish duplicate replays from independent subsequent events |
| Delivery failure | Pending persistence precedes mail; acknowledgement follows send action; uncertainty and replay are documented |
| Resource exhaustion | Input, record, row, pending, per-notice and aggregate-state bounds fail visibly |
| Retention | Sent TTL is enforced on process/drain; no silent pending eviction; backup/mail/flow retention explicitly separate |
| Secrets and privacy | Examples use synthetic identities and public product identifiers; no tenant credentials or live audit export included |
| Dependencies | One pinned development compiler; runtime script has no dependencies/imports/network calls; lockfile committed |
| CI permissions | Read-only repository permission; no deployment, publication or secret-dependent jobs |
| Publication | No remote required, package marked private/UNLICENSED, publication-rights gate documented |

Residual risks accepted only for this preparation release: Excel has no transaction/lock guarantee; authentication/connector schemas vary; provider identity semantics can defeat correlation; low-volume serialization can backlog; mail may duplicate; restricted workbook editors can tamper with evidence; real tenant coverage and host compatibility remain unverified. See [limitations](limitations.md) and [tenant acceptance](validation.md).

Before deployment, repeat the review against your actual identity binding, permissions, connection configuration, recipients, retention policies and operational recovery process. Do not treat this review as a certification or proof of complete monitoring.

Local verification: 87 automated tests, TypeScript checks and workbook structural checks passed. The workflow expressions were exercised on synthetic data using a limited local evaluator. Native mail extraction, real Defender schema bindings, Power Automate execution and Office Scripts host behavior still require tenant acceptance.
