declare namespace ExcelScript {
  enum DeleteShiftDirection { up = 'up' }
  interface Range {
    getValues(): (string | number | boolean)[][];
    setValues(values: (string | number | boolean)[][]): void;
    delete(direction: DeleteShiftDirection): void;
  }
  interface Worksheet {
    getUsedRange(valuesOnly?: boolean): Range | undefined;
    getRange(address: string): Range;
    getRangeByIndexes(startRow: number, startColumn: number, rowCount: number, columnCount: number): Range;
  }
  interface Workbook {
    getWorksheet(name: string): Worksheet | undefined;
    addWorksheet(name: string): Worksheet;
  }
}
