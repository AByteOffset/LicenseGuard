# Defender activity policy

In Microsoft Defender for Cloud Apps, create an **activity policy** for a single `Change user license.` activity on the connected Microsoft 365 app. Configure a native alert email to a dedicated automation mailbox. Use one matching activity rather than a repeated-activity threshold, and set an alert limit appropriate to the expected individual-change volume. Do not enable remediation or license mutation actions.

Before relying on the policy, make authorized individual assignment, removal and modification tests and confirm that native mail arrives. Record the actual sender, subject and field labels in restricted deployment notes. Verify that the email identifies the affected UPN and that the actor identity used later in the flow is the performer, not the affected user or a tenant ID. Policy filters, alert caps and source ingestion can cause missing alerts.

The policy is only the entry signal. The flow must retrieve and match successful audit events; it must not treat the alert email alone as a confirmed entitlement delta. See [deployment](deployment.md) and [tenant validation](validation.md).

Microsoft references: [activity policies](https://learn.microsoft.com/en-us/defender-cloud-apps/user-activity-policies), [auditable Microsoft 365 activities](https://learn.microsoft.com/en-us/purview/audit-log-activities).
