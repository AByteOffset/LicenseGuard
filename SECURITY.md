# Security and privacy

LicenseGuard is a detective identity security and license governance control. It does not assign, revoke or modify licenses. It does not promise complete audit coverage or exactly-once mail delivery.

The repository uses synthetic `example.com` identities and synthetic audit IDs. Do not commit production alert mail, Defender exports, employee data, tenant IDs, tokens, screenshots or internal hostnames. The runtime workbook and mail contain personal identifiers and entitlement information; restrict access and apply the organization's retention rules to workbook versions, mail, audit exports and flow history separately.

| Role | Minimum needed access |
| --- | --- |
| Policy administrator | Configure the connected Microsoft 365 app and Defender activity policy during setup; remove excess setup rights afterward |
| Defender connection | Read the activities required by the actor-scoped query under the supported connector authentication model |
| Automation mailbox connection | Read native alerts in the dedicated mailbox and send to fixed authorized security recipients |
| Profile connection | Read only the identity profile needed by the verified original flow |
| Excel connection | Run the approved script and edit the dedicated restricted workbook |
| Analyst | Read approved alerts/audit evidence; edit duplicate history only during controlled recovery |

## Deployment security checklist

- [ ] Use the approved tenant/environment, dedicated automation mailbox and restricted workbook; assign an operational owner and backup owner.
- [ ] Review the actual scope of the Defender token and identity/profile connections; revoke or replace credentials during offboarding or expiry.
- [ ] Verify native mail authenticity and policy isolation. Keep recipients fixed to authorized security operations mailboxes.
- [ ] Restrict run-history and workbook access, including workbook versions and backups; protect sensitive action inputs/outputs according to your policy while retaining sufficient diagnostic evidence.
- [ ] Establish response ownership for review notifications, delivery failures, missed alerts and planned maintenance.

Store credentials in approved Power Automate connections or the organization's credential manager. Do not put secrets in Compose actions, script parameters, workbook cells, sample files, issue text or notifications. Follow MFA, Conditional Access, rotation and offboarding rules. The standard Defender connector's authentication options must be confirmed in the actual tenant; do not weaken access controls to force a connection.

The original `safeText` escapes `&`, `<` and `>` before inserting user, actor, catalog and plan text into HTML **text** positions. The script does not insert untrusted data into HTML attributes or URLs. Keep fixed recipients and do not append raw audit JSON or exception details to messages. A forged native email can trigger investigation; sender/subject filters are routing aids, not authentication. Preserve Exchange anti-spoofing and validate the actor and entitlement delta against underlying audit records.

`RecentAlerts` reserves a key before mail delivery and retains only 500 rows. A failed send may be suppressed on rerun; a dropped oldest key may allow a duplicate. The workbook is not an audit ledger or tamper-proof store. Use the [recovery guide](docs/troubleshooting.md) and restrict all writers to the serial flow. Report a vulnerability privately to the repository owner. Use GitHub private vulnerability reporting if available; otherwise contact the owner through an approved private channel without attaching production evidence. Do not create public issues with tenant evidence. See [publication controls](PUBLICATION.md).
