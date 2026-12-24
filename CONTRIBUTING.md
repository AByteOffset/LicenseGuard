# Contributing

Contributions are welcome under the [MIT License](LICENSE). Report vulnerabilities privately; use public issues and pull requests only for sanitized examples. Use synthetic `example.com` identities and audit records. Never commit tenant data, credentials, screenshots or production workbook copies.

The operator-supplied [Office Script](office-scripts/LicenseGuard.ts) is the authoritative processor. This release packages and tests it without changing its behavior. Do not change its parsing, `main(workbook, matched, catalog)` interface, duplicate logic, error behavior or HTML output without an explicit proposal and owner approval. The source-hash regression test makes an intentional change visible in review.

For documentation, fixtures or test changes, use Node.js 22.18+ and Python 3, then run:

```sh
npm ci --ignore-scripts
npm run check
python3 tools/verify_workbook.py
```

Keep tests synthetic and independent of a tenant. Add a fixture for each supported source shape or regression. When editing deployment instructions, copy verified expressions from the existing operational flow and record the source; do not invent a tenant-specific selector. Clearly distinguish local tests, prior operator observations and new tenant validation. See [release and privacy guidance](PUBLICATION.md).
