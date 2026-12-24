# Workbook contract

`LicenseGuard.xlsx` is a standard macro-free XLSX with three visible sheets:

- **Start**: operator guidance and bounds.
- **Catalog**: editable table `Catalog`, columns `SkuId`, `ProductName`, `PartNumber`, `Source`, `VerifiedUtc`.
- **History**: script-managed table `History`, columns `Key`, `Status`, `CreatedUtc`, `UpdatedUtc`, `Payload`.

History begins with one blank row; the adapter removes it before adding data. Status is `pending` or `sent`. Timestamps are UTC ISO text by contract, not Excel locale dates. Keys/payloads are opaque JSON text; never shorten them for display or convert them to formulas. The sheet may require horizontal scrolling after real data arrives. Do not autosize the Payload column to thousands of characters.

There is no workbook password or worksheet protection relied on for security. Use the storage provider's access controls. Table names/headers are case-sensitive in this contract. Do not add formulas, rename columns, reorder columns or edit History while processing. Production History is not sample data and must survive upgrades.

To reconstruct a damaged **empty template**, create these two named tables with the exact headers, paste the reviewed catalog CSV values, and leave History empty/with a blank row. Reconstructing the schema does not reconstruct lost delivery history. Follow recovery if a deployed workbook is damaged. `python tools/verify_workbook.py` checks the committed template; live workbook verification still requires tenant tests.
