# Product catalog maintenance

The JSON/CSV files and workbook Catalog include five common commercial products verified against [Microsoft's product/SKU reference](https://learn.microsoft.com/en-us/entra/identity/users/licensing-service-plan-reference) on 2026-12-24. This is a curated starter subset, not a complete global SKU list or tenant inventory. Regional, no-Teams, education, government and legacy variants can have distinct GUIDs. Unknown products retain their GUID in notices.

`sku-catalog.json` is the development source. `npm run build` generates `sku-catalog.csv`. The deployed workbook's `Catalog` table is the runtime source; script code does not embed names. Its columns are `SkuId`, `ProductName`, `PartNumber`, `Source`, `VerifiedUtc`. Keep the first two names/order unchanged.

To update:

1. Pause the writer and wait for active runs to finish. Back up the workbook.
2. Use the current Microsoft reference (and its downloadable CSV where useful). Verify the exact SKU GUID, not just a marketing product name. Do not substitute service-plan GUIDs for product GUIDs.
3. Add/update a single row per lowercase SKU GUID. Use plain text, no formulas or hyperlinks with executable content. Record the source URL and verification date. Do not remove unknown GUIDs from audit input.
4. For a repository update, edit JSON, run `npm run check`, review the generated CSV and synchronize the template's Catalog. For production, paste the reviewed values into the existing Catalog table; never replace the operational workbook or History.
5. Run a synthetic sample on a disposable workbook to verify readable names and escaping. Resume the single writer and document the catalog version.

Duplicate GUID rows deliberately resolve to `Unknown SKU`, avoiding arbitrary name selection. Plan changes list service-plan GUIDs; look those up in the same reference as needed. Updating a product display name does not change a transaction's duplicate key. The workbook is not automatically refreshed from the internet.
