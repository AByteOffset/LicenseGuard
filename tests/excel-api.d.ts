/** Minimal local contract for the six Excel API methods used by the adapter.
 * This is not Microsoft's full editor type checker. Tenant compilation remains required.
 * https://learn.microsoft.com/javascript/api/office-scripts/excelscript/excelscript.table
 * https://learn.microsoft.com/javascript/api/office-scripts/excelscript/excelscript.range
 */
declare namespace ExcelScript {
  interface Workbook { getTable(name: string): Table | undefined }
  interface Table {
    getRowCount(): number;
    getHeaderRowRange(): Range;
    getRangeBetweenHeaderAndTotal(): Range;
    addRows(index: number, values: (string | number | boolean)[][]): void;
    deleteRowsAt(index: number, count: number): void;
  }
  interface Range {
    getTexts(): string[][];
    getCell(row: number, column: number): Range;
    setValue(value: string | number | boolean): void;
  }
}
