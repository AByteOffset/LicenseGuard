# HTML notifications

The `.html` files are generated examples from `src/core.ts`, using synthetic data. They demonstrate assignment, removal, replacement, service-plan modification and missing-evidence review. Open them in a browser for a preview; the Power Automate flow sends the processor's `html` field directly.

Edit the renderer in `src/core.ts`, then run `npm run build` and tests. Do not manually substitute strings into the sample HTML files. The renderer escapes every dynamic label/value before insertion, uses inline styling suitable for email, and contains no tracking pixels, remote assets or audit-supplied URLs. Review Outlook rendering in your tenant before rollout.

Each message includes the alert, target, recorded actor, UTC event time, correlation confidence, audit record IDs, entitlement delta or evidence gaps, and analyst actions. Unknown actors and heuristic matches are explicit. A review notice can accompany a confirmed delta when source coverage is incomplete.
