# License SKU catalog

[sku-catalog.json](sku-catalog.json) maps Microsoft product SKU GUIDs to readable names. The current catalog has 620 product mappings, including Business Basic, Business Standard, Business Premium, Microsoft 365 E3/E5, Office 365 E1/E3/E5, Teams Premium and Microsoft 365 Copilot. It is **not** an inventory of your tenant or a guaranteed complete/current Microsoft catalog. Product names and SKU variants must be checked against Microsoft's reference; a syntactically valid GUID is not proof of a correct product mapping. The original script still shows an unknown GUID when no mapping exists; detection does not depend on the product being listed.

## Add the catalog to your flow

1. Open [sku-catalog.json](sku-catalog.json) → **Raw** and copy the entire JSON object.
2. Open your flow in Power Automate and select the **SKU Catalog** Compose action.
3. Paste the complete object into **Inputs**. Paste as the Compose JSON input, not a long fx expression. Do not add external quotes or change the script. The [script action](../docs/deployment.md#14-run-the-office-script) serializes this map using `string(outputs('SKU_Catalog'))`.
4. Save and check the Compose output in run history.

## Add a product when a notification shows a GUID

1. Copy the product SKU GUID from the authorized notification or audit evidence. Do not copy a disabled service-plan GUID.
2. Open [Microsoft's product and service-plan reference](https://learn.microsoft.com/en-us/entra/identity/users/licensing-service-plan-reference) and search for the GUID in the product identifier column. Match the actual SKU, including its regional or no-Teams variant if applicable.
3. Add one new lowercase GUID key and its display name to your existing Compose JSON. For example, this is a verified product entry:

```json
{
  "3b555118-da6a-4418-894f-7df1e2096870": "Microsoft 365 Business Basic"
}
```

This is a one-entry illustration; do not replace your full catalog with it. Use a comma between entries, double quotes, no duplicate keys, and no trailing comma.

4. Test the mapping on a disposable workbook with [synthetic evidence](../samples/README.md), then save the approved catalog in the operational flow. Record the change internally.

Product names are escaped by the original script when generating HTML. The Microsoft reference supplies public SKU identifiers; do not place tenant-specific details, user data or credentials in the catalog. Variants and newly introduced products can have different IDs, so verify them before adding a label. Synthetic fixtures intentionally retain their own self-contained catalog.
