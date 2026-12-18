import * as XLSX from 'xlsx'
import { OUTPUT_COLUMNS, type OutputColumn } from './constants'
import { formatInteger } from './godsslagRegister'
import type { OutputRow } from './types'

function exportCell(column: OutputColumn, value: string): string {
  if (column === 'Kolli antal') return formatInteger(value)
  return value
}

function exportTimestamp(): string {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  const seconds = String(d.getSeconds()).padStart(2, '0')
  return `${year}-${month}-${day}_${hours}${minutes}${seconds}`
}

export function outputSheetRows(rows: OutputRow[]): string[][] {
  const headerRow = [...OUTPUT_COLUMNS]
  const dataRows = rows.map((row) =>
    OUTPUT_COLUMNS.map((col) => exportCell(col, row[col] ?? '')),
  )
  return [headerRow, ...dataRows]
}

export function downloadOutputExcel(rows: OutputRow[], fileName?: string): void {
  const sheet = XLSX.utils.aoa_to_sheet(outputSheetRows(rows))
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, 'Export')
  const name = fileName ?? `broderna-hanssons-export-${exportTimestamp()}.xlsx`
  XLSX.writeFile(workbook, name, { bookType: 'xlsx' })
}
