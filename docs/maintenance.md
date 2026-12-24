# Planned bulk licensing changes

Bulk work can saturate this low-volume design and exhaust Defender alert limits. Maintenance is a documented manual procedure, not an automatic license-change feature or a silent suppression flag.

## Before the window

1. Open an approved change record with a UTC start/end, accountable owner, approver, affected synthetic-test plan, expected user scope, expected entitlement transitions, reconciliation source and backout plan. Store actual identities only in the approved internal system.
2. Capture policy configuration, flow state, queue counts and a restricted workbook backup. Drain existing pending notifications. Confirm audit retention covers the window and recovery delay.
3. Prefer leaving native Defender detection and audit collection enabled. Estimate volume and alert caps; if the policy must be disabled or scoped differently, record the explicit temporary detection gap, approval, and exact previous configuration. Never disable underlying audit collection for maintenance.
4. Stop Monitor and wait for all active runs to finish. Record that the flow is paused; retained native emails help reconciliation but pausing does not guarantee trigger replay. Do not rely on moving old messages into the watched folder. Set a separate approved change-management reminder for re-enable, owned by a person. LicenseGuard creates no automatic maintenance schedule.

## During the window

The authorized licensing team performs the change using its existing tools. LicenseGuard never assigns or revokes licenses. Preserve source audit exports/change logs and investigate changes outside approved scope as incidents. Do not clear History to hide the expected activity. Do not mark unreviewed pending mail as sent.

## End and reconcile

1. Confirm the actual end time and inspect the changes against the approved scope. Export underlying audit records for the full UTC interval with a buffer for ingestion delay. Verify all pages and related user-update/license-property records. Preserve original evidence and transaction IDs.
2. Record expected versus observed transactions and investigate discrepancies. Missing records are unresolved evidence, not proof that no change happened. Service provisioning may need separate verification.
3. Use Manual enrichment in bounded batches that keep each transaction together. Set coverage to `unknown` unless completeness was established. If sending every expected event would exceed the notification budget, perform documented human reconciliation in the change record and resume event monitoring prospectively; explicitly acknowledge the monitoring gap. Do not fabricate History acknowledgements for unsent notifications.
4. Restore the exact policy filters/alert limits and association if changed. Re-enable Monitor only after manual writers finish. Verify one authorized new test change end-to-end and remove/revert the test license using the approved administrative procedure outside this software.
5. Recheck after the measured ingestion lag and at the next operational review for delayed records. Close the change only after all gaps, pending notifications and restoration steps have an owner/disposition.

Never leave a permanent actor exclusion or a broadly disabled policy as the outcome of maintenance. A rollback of the licensing change is itself a new auditable change and should be investigated/processed normally.
