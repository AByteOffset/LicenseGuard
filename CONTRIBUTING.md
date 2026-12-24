# Contributing

This repository is private and unlicensed pending publication-rights confirmation. Work only within the owner's authorized scope. Do not create a public fork, release, package or public issue. See [PUBLICATION.md](PUBLICATION.md).

Use Node 22.18+ and Python 3. Install with `npm ci --ignore-scripts`, then run `npm run check` and `python tools/verify_workbook.py`. Keep the runtime dependency-free. Edit `src/core.ts` or `src/adapter.ts`, not the generated processor. `npm run build` regenerates the script, sample JSON, catalog CSV and HTML examples.

For a parser change, include a minimal **synthetic** event fixture, an independent test of the expected entitlement/actor result, and a failing/ambiguous case. Document the source schema and link current primary Microsoft documentation. Do not add permissive GUID scraping or infer missing old/new states. For state changes, test replay, retention, partial failure and capacity behavior. Update deployment expressions whenever script parameters change.

Keep actual tenant IDs, tokens, employee details, hostnames, screenshots and employer-specific configuration out of commits, logs and examples. Use `example.com` identities and clearly labeled synthetic transaction IDs. Do not copy production payloads with only names removed; nested metadata can still identify a tenant. Never commit a production workbook.

Before requesting review:

1. Run required checks and inspect generated diffs.
2. Update CHANGELOG and relevant operational/security docs.
3. State what was locally tested and what still requires tenant validation.
4. Check that no credential, raw tenant payload, publication action or automatic licensing mutation was introduced.

A change to docs or styles does not require irrelevant tests, but generated artifacts must stay consistent. Propose substantive architecture/permission changes to the authorized owner before integrating external infrastructure. No contributor license agreement or open-source grant is implied by this preparation repository.
