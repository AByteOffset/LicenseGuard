"""Verify the committed workbook is a blank, macro-free XLSX for the original script."""
from pathlib import Path
from zipfile import ZipFile
import xml.etree.ElementTree as ET

path = Path(__file__).resolve().parents[1] / "workbook" / "LicenseGuard.xlsx"
ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
with ZipFile(path) as book:
    names = set(book.namelist())
    assert "xl/workbook.xml" in names and "xl/worksheets/sheet1.xml" in names
    assert not any("vbaProject" in name or name.startswith("xl/tables/") or "externalLink" in name for name in names)
    root = ET.fromstring(book.read("xl/workbook.xml"))
    sheets = root.findall("m:sheets/m:sheet", ns)
    assert len(sheets) == 1 and sheets[0].attrib["name"] == "Sheet1"
    sheet = ET.fromstring(book.read("xl/worksheets/sheet1.xml"))
    assert not sheet.findall(".//m:c", ns), "Template contains cell data"
    assert not sheet.findall(".//m:f", ns), "Template contains formulas"
print("Blank workbook structure verified: one empty Sheet1, no tables, formulas, macros or external links")
