# HTML notification examples

The five HTML files are exact return strings from the unchanged original Office Script when run with the corresponding [synthetic samples](../samples/README.md). They are body fragments, not a separate runtime template engine. The flow sends a nonempty result as HTML to fixed authorized recipients. The script escapes dynamic user, actor, product and plan text for HTML text contexts.

For an error, use the fixed [review-required template](review-required.html) in the flow's failure branch. Do not insert raw exception text, audit JSON or email HTML into that message. The branch mapping and any trusted run reference must be taken from the verified original flow.
