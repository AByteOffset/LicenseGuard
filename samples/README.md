# Test LicenseGuard with synthetic audit evidence

These examples are fictional and self-contained. No Microsoft tenant data is included. Their purpose is to try the original Office Script without assigning or removing a real license.

## 1. Prepare a disposable test workbook

1. Download [LicenseGuard.xlsx](../workbook/LicenseGuard.xlsx) and upload a separate copy named `LicenseGuard-Test.xlsx`.
2. In Excel for the web, open the test copy and create a script from [LicenseGuard.ts](../office-scripts/LicenseGuard.ts).
3. Save it and select **Run** in the script editor. The two arguments are text inputs: `matched` and `catalog`. Excel supplies the workbook argument itself.
4. Use the sample inputs below. Paste each code block into its own corresponding input, not the whole fixture file. Do not use the production workbook or production notification flow.

## 2. Copy-paste example: assignment

**matched** — paste the entire array:

```json
[
  {
    "rawDataJson": {
      "ObjectId": "person@example.com",
      "UserId": "admin@example.com",
      "Operation": "Change user license.",
      "ResultStatus": "Success",
      "CreationTime": "2026-12-01T12:00:00Z",
      "Id": "synthetic-audit-001",
      "InterSystemsId": "synthetic-correlation-001",
      "ModifiedProperties": [
        {
          "Name": "AssignedLicense",
          "OldValue": "[]",
          "NewValue": "[{\"SkuId\":\"cbdc14ab-d96c-4c30-b9f4-6ada7cdc1d46\",\"DisabledPlans\":[]}]"
        }
      ],
      "ExtendedProperties": []
    }
  }
]
```

**catalog** — paste the object:

```json
{
  "cbdc14ab-d96c-4c30-b9f4-6ada7cdc1d46": "Microsoft 365 Business Premium"
}
```

Run the script. The expected result is nonempty HTML with **person@example.com**, **Assigned Microsoft 365 Business Premium**, the audited actor and the UTC timestamp. The workbook should gain a `RecentAlerts` sheet with one row. Excel's script editor may show output differently from the Power Automate Run script result. Running the same inputs again on the same test workbook should return an empty string with no second history row.

## 3. Try the other scenarios

Open each linked JSON fixture using **Raw**. It has a `matched` array and a `catalog` object. Copy each value separately, including its brackets or braces, to its corresponding script parameter. Do not copy the outer `synthetic` or `expected` fields.

| Example | Expected result |
| --- | --- |
| [Assignment](assignment.json) | Nonempty HTML, assigned Business Premium |
| [Removal](removal.json) | Nonempty HTML, removed Business Premium |
| [Replacement](replacement.json) | Both assignment and removal |
| [Modification](modification.json) | Modified disabled-plan IDs |
| [Fragmented](fragmented.json) | Nonempty HTML, shuffled fragments reassembled |
| [Incomplete](incomplete.json) | Review error; no confirmed notification |
| [Unchanged](unchanged.json) | Empty string; no history reservation |

Use a fresh disposable workbook for each independent case: fixtures may intentionally reuse event IDs. For the duplicate test, replay one case in the **same** workbook.

The exact inner HTML examples are in [templates](../templates/README.md). They are wrapped by Power Automate to produce the final styled email. The [native-alert fixtures](native-alerts/README.md) test extracted email fields locally, not actual Defender mail. These examples do not validate live connectors or actual tenant audit formats. Complete [tenant acceptance](../docs/validation.md) before operational use.
