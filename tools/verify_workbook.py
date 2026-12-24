"""Validate the committed XLSX using only Python's standard library."""
from pathlib import Path
import json
import zipfile
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
ns = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
with zipfile.ZipFile(root / 'workbook' / 'LicenseGuard.xlsx') as z:
    assert z.testzip() is None
    tables = {}
    for name in z.namelist():
        if name.startswith('xl/tables/') and name.endswith('.xml'):
            t = ET.fromstring(z.read(name))
            tables[t.attrib['name']] = [c.attrib['name'] for c in t.find('m:tableColumns', ns)]
    assert tables['History'] == ['Key', 'Status', 'CreatedUtc', 'UpdatedUtc', 'Payload']
    assert tables['Catalog'][:2] == ['SkuId', 'ProductName']
    assert not any('vbaProject' in n or 'externalLinks/' in n for n in z.namelist())
    for name in z.namelist():
        if name.startswith('xl/worksheets/') and name.endswith('.xml'):
            tree = ET.fromstring(z.read(name))
            assert not tree.findall('.//m:f', ns), 'Template must not contain formulas'
    shared = z.read('xl/sharedStrings.xml').decode() if 'xl/sharedStrings.xml' in z.namelist() else ''
    all_sheets = ''.join(z.read(n).decode() for n in z.namelist() if n.startswith('xl/worksheets/') and n.endswith('.xml'))
    for item in json.loads((root / 'catalog' / 'sku-catalog.json').read_text()):
        assert item['skuId'] in shared + all_sheets
print('Workbook structure, tables, catalog and macro/formula checks passed')
