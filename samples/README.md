# Synthetic audit examples

Each JSON file has `synthetic: true`, a `matched` array in the original Defender `{rawDataJson: Raw}` shape, a `catalog` object, and an `expected` label for the reader. Pass **only** `JSON.stringify(matched)` and `JSON.stringify(catalog)` to the two string script parameters. Run each case on a disposable blank workbook so duplicate history from an earlier case cannot suppress it.

The assignment, removal, replacement, modification and fragmented cases produce HTML. `unchanged.json` returns an empty string. `incomplete.json` throws a `Review:` error. The samples are constructed teaching data, not redacted production exports or a claim that all live Defender payloads have this shape. See [input contract](../docs/input-contract.md).
