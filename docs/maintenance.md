# Planned bulk licensing changes

LicenseGuard is designed for individual changes. It does **not** automatically distinguish an authorized bulk assignment from an unauthorized one. For rare planned mass license restructures or add-on deployments, pause the notification flow under an approved change instead of adding bulk-detection logic.

## Before the change

- [ ] Record the approved change, UTC start/end, owner, expected affected accounts/products, reconciliation source and backout owner.
- [ ] Open [Power Automate](https://make.powerautomate.com/) → **My flows → LicenseGuard - License Change Notification**.
- [ ] Select **Turn off** before the bulk work. Open Run history and wait for active runs to finish; inspect waiting runs and reconcile any that need cancellation. Turning off is not a guarantee that existing work stops immediately.
- [ ] Capture the flow and Defender policy settings, history row count and restricted workbook backup. Confirm audit and mailbox retention cover the window and expected ingestion lag.
- [ ] Prefer keeping Defender activity detection and auditing enabled. If native alerts or policy limits must be temporarily changed, explicitly approve and document the resulting coverage gap and original values. Do not disable unrelated security controls.

## During the change

1. Authorized administrators perform the planned licensing work with their usual administration tooling; LicenseGuard never assigns or removes licenses.
2. Preserve the approved list of expected changes and underlying audit evidence. Review suspicious activity outside the approved scope.
3. Do not clear `RecentAlerts`, delete native alert mail, or change the script just to hide planned notifications.

## Restore and verify

1. Reconcile the authorized changes against retained Defender and underlying audit records, including delayed fragments and changes during the pause. Record missing or ambiguous evidence for review.
2. Restore any temporarily changed policy settings or alert limits. Check the automation mailbox, including alerts that may have arrived during the pause. A paused Outlook trigger is **not** a guaranteed replay queue; do not assume all old messages will be ignored or replayed.
3. Turn the flow back on from its details page. Check Outlook, Defender and Excel connections.
4. Make an authorized individual test change; inspect Run history and verify the correct styled email is delivered.
5. Confirm duplicate suppression still works, investigate errors via [troubleshooting](troubleshooting.md), and close the change record only when reconciliation gaps have owners.

Keep the flow serial. If you need to edit history, follow the exact-row recovery procedure instead of resetting the workbook.
