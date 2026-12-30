import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { OUTPUT_COLUMNS, type NattlossningGroup } from './matchRows.ts'
import { formatGroupSummary, summarizeGroup } from './summary.ts'

const MARGIN = 12
const HEADER_COLOR: [number, number, number] = [235, 110, 8]
const STRIPE_COLOR: [number, number, number] = [196, 201, 208]
const RIGHT_COLUMNS = new Set([7, 8])

export interface NattlossningPdfStamp {
  date: string
  time: string
  label: string
}

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable?: { finalY: number }
}

export function createNattlossningPdfStamp(generatedAt = new Date()): NattlossningPdfStamp {
  const year = generatedAt.getFullYear()
  const month = String(generatedAt.getMonth() + 1).padStart(2, '0')
  const day = String(generatedAt.getDate()).padStart(2, '0')
  const hours = String(generatedAt.getHours()).padStart(2, '0')
  const minutes = String(generatedAt.getMinutes()).padStart(2, '0')
  const seconds = String(generatedAt.getSeconds()).padStart(2, '0')
  const date = `${year}-${month}-${day}`
  const time = `${hours}:${minutes}:${seconds}`
  return {
    date,
    time,
    label: `${date} ${time}`,
  }
}

function slugHeader(header: string): string {
  return header
    .toLocaleLowerCase('sv')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function nattlossningPdfFilename(header: string, stamp: NattlossningPdfStamp): string {
  const time = stamp.time.replace(/:/g, '-')
  return `${slugHeader(header)}-${stamp.date}_${time}.pdf`
}

function drawHeader(doc: jsPDF, title: string, stamp: NattlossningPdfStamp, summary: string): void {
  const pageWidth = doc.internal.pageSize.getWidth()
  doc.setTextColor(0)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(title, MARGIN, 16)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(stamp.label, pageWidth - MARGIN, 16, { align: 'right' })

  doc.setFontSize(9)
  doc.text(summary, MARGIN, 23)

  doc.setDrawColor(180)
  doc.setLineWidth(0.3)
  doc.line(MARGIN, 26, pageWidth - MARGIN, 26)
}

export function buildNattlossningPdf(
  group: NattlossningGroup,
  generatedAt = new Date(),
): { doc: jsPDF; stamp: NattlossningPdfStamp; filename: string } {
  const stamp = createNattlossningPdfStamp(generatedAt)
  const summary = formatGroupSummary(summarizeGroup(group.rows))
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }) as JsPdfWithAutoTable
  const pageWidth = doc.internal.pageSize.getWidth()
  const usable = pageWidth - MARGIN * 2

  autoTable(doc, {
    startY: 30,
    margin: { left: MARGIN, right: MARGIN, top: 30, bottom: 14 },
    head: [OUTPUT_COLUMNS.slice()],
    body: group.rows.map((row) => OUTPUT_COLUMNS.map((column) => row.values[column])),
    styles: {
      font: 'helvetica',
      fontSize: 7,
      textColor: [0, 0, 0],
      cellPadding: { top: 1.2, right: 1.4, bottom: 1.2, left: 1.4 },
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: HEADER_COLOR,
      textColor: 255,
      fontStyle: 'bold',
    },
    alternateRowStyles: { fillColor: STRIPE_COLOR },
    columnStyles: {
      0: { cellWidth: usable * 0.1 },
      1: { cellWidth: usable * 0.12 },
      2: { cellWidth: usable * 0.16 },
      3: { cellWidth: usable * 0.14 },
      4: { cellWidth: usable * 0.16 },
      5: { cellWidth: usable * 0.1 },
      6: { cellWidth: usable * 0.08 },
      7: { cellWidth: usable * 0.07, halign: 'right' },
      8: { cellWidth: usable * 0.07, halign: 'right' },
    },
    theme: 'grid',
    showHead: 'everyPage',
    didParseCell(data) {
      if (RIGHT_COLUMNS.has(data.column.index)) {
        data.cell.styles.halign = 'right'
      }
    },
    didDrawPage: () => {
      drawHeader(doc, group.header, stamp, summary)
    },
  })

  return { doc, stamp, filename: nattlossningPdfFilename(group.header, stamp) }
}

export function downloadNattlossningPdf(group: NattlossningGroup, generatedAt = new Date()): void {
  if (group.rows.length === 0) return
  const { doc, filename } = buildNattlossningPdf(group, generatedAt)
  doc.save(filename)
}

export function downloadNattlossningPdfs(
  groups: readonly NattlossningGroup[],
  generatedAt = new Date(),
): void {
  for (const group of groups) {
    downloadNattlossningPdf(group, generatedAt)
  }
}
