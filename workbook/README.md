# Excel workbook setup and history

[LicenseGuard.xlsx](LicenseGuard.xlsx) is a dedicated blank workbook template with one empty `Sheet1`. It contains no sample audit data, catalog, formulas, tables, macros or external connections.

## Set up the workbook

1. Open [LicenseGuard.xlsx](LicenseGuard.xlsx) on GitHub and choose **Download raw file**.
2. Upload it to a restricted OneDrive for Business or SharePoint folder. The automation connection needs edit access.
3. Open it in Excel for the web. Select **Automate → New Script**, paste the complete [LicenseGuard.ts](../office-scripts/LicenseGuard.ts) script in the code editor, name it `LicenseGuard`, and save.
4. Follow [deployment step 14](../docs/deployment.md#14-run-the-office-script) to select this workbook and script in Power Automate.

Do not create a table or initialize the history worksheet. It is created automatically when the script confirms the first change. A valid no-change result may leave the workbook blank.

## Understand RecentAlerts

The script keeps at most 500 records with no header row. These labels are for documentation only — do not add them as a spreadsheet header.

| Column | Stored value |
| --- | --- |
| A | Event or fragment group key, prefixed with `event:` |
| B | Normalized affected-user and audited-actor identity |
| C | Activity time as Unix epoch milliseconds |
| D | Source license property name |
| E | Signature of the old/new SKU and disabled-plan differences |

This is duplicate suppression history, not an audit ledger. Old rows are dropped at capacity, but workbook versions and backups may retain the underlying identifiers. Restrict access. Keep only one writer, do not sort or clear history, and pause processing before maintenance. For a delivery failure, use the [recovery guide](../docs/troubleshooting.md#7-recover-a-failed-email).

## Test safely

Use a separate disposable workbook for [synthetic examples](../samples/README.md). The committed workbook is checked by `python3 tools/verify_workbook.py`; real Excel Online behavior still needs [tenant acceptance](../docs/validation.md).
