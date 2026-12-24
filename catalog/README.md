# SKU catalog for `SKU_Catalog`

The original Office Script accepts a JSON object mapping lowercase Microsoft product SKU GUIDs to display names. [sku-catalog.json](sku-catalog.json) is a six-product starter map intended to be pasted into the Power Automate `SKU_Catalog` Compose action. It is not stored in the workbook and is not a tenant inventory. Unknown GUIDs appear unchanged in the email.

The map includes Microsoft 365 Business Premium and Microsoft Teams Premium because those product families were reported as observed in the prior operational flow. Other entries are common commercial examples. Verify exact regional and variant GUIDs against [Microsoft's product and service-plan reference](https://learn.microsoft.com/en-us/entra/identity/users/licensing-service-plan-reference) before using a name in your tenant. Do not replace a product SKU GUID with a service-plan GUID.

To maintain the map, add or update one lowercase GUID key and a plain-text name. Review the Microsoft reference, record the catalog change in the change record, and test a synthetic input on a disposable workbook. The original `safeText` function escapes product names before HTML output. Do not put credentials, employee data or tenant-specific notes in the catalog.
