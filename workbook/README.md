# Blank workbook template

[LicenseGuard.xlsx](LicenseGuard.xlsx) contains one empty `Sheet1`. Upload a dedicated copy to a restricted OneDrive for Business or SharePoint location, then paste the [original Office Script](../office-scripts/LicenseGuard.ts) into Excel for the web. On the first confirmed change, the script adds `RecentAlerts`; there is no worksheet or table to initialize manually.

`RecentAlerts` has no header row. Its five columns hold event key, affected-user/actor identity, event time, property name and change signature. The script keeps at most 500 rows and drops the oldest when full. Do not add a header, sort/edit the sheet during processing, or share the workbook broadly. Backups and version history can retain audit identities after old rows leave the active sheet.

The workbook contains no catalog, sample audit data, formulas, macros or external connections. `python3 tools/verify_workbook.py` checks this committed blank template. The test double does not establish actual Excel Online behavior; validate sheet creation and row limits in the tenant.
