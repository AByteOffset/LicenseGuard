# Planned bulk licensing changes

Use an approved change record with UTC window, owner, expected users/products, reconciliation source and backout owner. This is a manual procedure; LicenseGuard does not modify licenses or automatically suppress authorized changes.

Before the window, capture the Defender policy and flow configuration, the current `RecentAlerts` count, and a restricted workbook backup. Confirm audit/mail retention spans the work and expected ingestion lag. Keep Defender detection and audit collection enabled where possible. If a policy filter or alert limit must change, record the approved temporary coverage gap and exact restoration values. Pause the serial flow and wait for active runs to finish before any workbook maintenance.

During the window, the licensing team uses its normal tools. Preserve approved change logs and audit evidence. Investigate activity outside the change scope. Do not clear duplicate history to hide expected changes.

At the end, compare the authorized change list with native alerts and underlying audit records, including delayed fragments and related license details. Record missing or ambiguous evidence as unresolved. Restore policy and flow settings, resume the flow, and verify an authorized individual test change. A paused Outlook trigger is not a guaranteed replay queue; reconcile the paused interval explicitly. If a send or script run failed, use the [recovery guide](troubleshooting.md) before resubmission. Close the change only when coverage gaps and pending investigations have owners.
