# HTML notification examples

The five HTML files are exact return strings from the unchanged original Office Script when run with the corresponding [synthetic samples](../samples/README.md). They are body fragments, not a separate runtime template engine. The flow sends a nonempty result as HTML to fixed authorized recipients. The script escapes dynamic user, actor, product and plan text for HTML text contexts.

For an error, use the fixed [review-required template](review-required.html) in the flow's failure branch. Do not insert raw exception text, audit JSON or email HTML into that message. Configure the separate failure path using [deployment step 17](../docs/deployment.md#17-configure-the-review-required-notification). Its recommended run-after mapping must be validated in the tenant; exact original settings were not supplied.

## Final confirmed-change email

![Illustrative styled notification with synthetic identities](confirmed-notification-preview.png)

The original script returns only the inner change details. Power Automate supplies the styled outer email shown in the [dark-mode illustration](confirmed-notification-preview.png). This is a sanitized reconstruction of the tested layout, using synthetic identities, not an Outlook screenshot.

1. In the True branch of the nonempty-result condition, add Outlook **Send an email (V2)**.
2. Set the subject to `LicenseGuard — User License Change Notification` and the recipient to your approved operations mailbox.
3. Open the linked file in **Raw** view, copy everything, and paste the complete [Power Automate expression](confirmed-notification-expression.txt) in the Body expression editor. It uses `concat()` with the HTML result from `Run_script`. If your action's internal name differs, update the expression accordingly.
4. Alternatively, paste [the HTML wrapper](confirmed-notification.html) in code/HTML view and replace `LICENSEGUARD_SCRIPT_RESULT` with the dynamic script **result** token. The placeholder must not appear in sent mail.
5. Check the resulting message in your Outlook client. The [synthetic static HTML preview](confirmed-notification-preview.html) can be opened in a browser; client dark-mode rendering varies.

All dynamic source data remains escaped by the original Office Script. The only link is the fixed Microsoft Defender portal URL; no external images, organization-specific details or tracking pixels are embedded. Never use the success wrapper for the failure branch.
