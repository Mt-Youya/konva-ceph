export interface CsvSheetInput {
  name: string
  table: Record<string, unknown>[]
}

export interface CsvSheetOutput {
  name: string
  blob: Blob
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value)
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`
  }
  return str
}

export function tableToCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return ""
  const headers = Object.keys(rows[0]!)
  const lines = [headers.map(escapeCsvCell).join(",")]
  for (const row of rows) {
    lines.push(headers.map((key) => escapeCsvCell(row[key])).join(","))
  }
  // Prefix UTF-8 BOM so Microsoft Excel detects Chinese characters correctly.
  return `\uFEFF${lines.join("\r\n")}`
}

export function arrayToCsvSheets(sheets: CsvSheetInput[]): CsvSheetOutput[] {
  return sheets.map((sheet) => ({
    name: sheet.name,
    blob: new Blob([tableToCsv(sheet.table)], { type: "text/csv;charset=utf-8" }),
  }))
}
