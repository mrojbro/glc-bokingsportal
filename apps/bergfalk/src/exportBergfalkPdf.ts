import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

const PDF_TITLE = 'Bergfalk Älvsjö'
const MARGIN = 14
const HEADER_COLOR: [number, number, number] = [235, 110, 8]
const STRIPE_COLOR: [number, number, number] = [196, 201, 208]

export interface BergfalkPdfRow {
  avsandare: string
  terminal: string
  mottagare: string
  postort: string
  temp: string
  vikt: string
  pall: string
}

export interface BergfalkPdfSummary {
  terminal: string
  temps: { temp: string; pall: number }[]
  pall: number
}

export interface BergfalkPdfStamp {
  date: string
  time: string
  label: string
  filename: string
}

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable?: { finalY: number }
}

export function compareBergfalkRows(
  a: { terminal: string; avsandare: string },
  b: { terminal: string; avsandare: string },
): number {
  const byTerminal = a.terminal.localeCompare(b.terminal, 'sv')
  if (byTerminal !== 0) return byTerminal
  return a.avsandare.localeCompare(b.avsandare, 'sv')
}

export function createBergfalkPdfStamp(generatedAt = new Date()): BergfalkPdfStamp {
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
    filename: `bergfalk-alvsjo-${date}_${hours}-${minutes}-${seconds}.pdf`,
  }
}

function boldFrystCell(cell: { raw: unknown; styles: { fontStyle?: string } }): void {
  if (cell.raw === 'FRYST') cell.styles.fontStyle = 'bold'
}

function formatPall(amount: number): string {
  const text = Number.isInteger(amount)
    ? String(amount)
    : amount.toLocaleString('sv-SE', { maximumFractionDigits: 2 })
  return text.replace(/[\u00A0\u202F\u2009]/g, ' ')
}

function drawHeader(doc: jsPDF, stamp: BergfalkPdfStamp): void {
  const pageWidth = doc.internal.pageSize.getWidth()
  doc.setTextColor(0)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(PDF_TITLE, MARGIN, 18)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(stamp.label, pageWidth - MARGIN, 18, { align: 'right' })

  doc.setDrawColor(180)
  doc.setLineWidth(0.3)
  doc.line(MARGIN, 22, pageWidth - MARGIN, 22)
}

function drawSummaries(
  doc: JsPdfWithAutoTable,
  summaries: readonly BergfalkPdfSummary[],
  startY: number,
): number {
  if (summaries.length === 0) return startY

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const gap = 6
  const columns = Math.min(summaries.length, 2)
  const tableWidth = (pageWidth - MARGIN * 2 - gap * (columns - 1)) / columns
  let y = startY

  if (y > pageHeight - 48) {
    doc.addPage()
    y = 30
  }

  for (let index = 0; index < summaries.length; index += columns) {
    const pair = summaries.slice(index, index + columns)
    if (index > 0) y += 8

    let bottom = y
    pair.forEach((group, column) => {
      const left = MARGIN + column * (tableWidth + gap)
      autoTable(doc, {
        startY: y,
        margin: { left, right: pageWidth - left - tableWidth, bottom: MARGIN },
        tableWidth,
        head: [
          [
            {
              content: group.terminal,
              colSpan: 2,
              styles: { halign: 'left' },
            },
          ],
          ['Temp', 'Pall'],
        ],
        body: group.temps.map((line) => [line.temp, formatPall(line.pall)]),
        foot: [['Totalt', formatPall(group.pall)]],
        styles: {
          font: 'helvetica',
          fontSize: 9,
          textColor: [0, 0, 0],
          cellPadding: { top: 1.4, right: 2, bottom: 1.4, left: 2 },
        },
        headStyles: {
          fillColor: HEADER_COLOR,
          textColor: 255,
          fontStyle: 'bold',
        },
        footStyles: {
          fillColor: [229, 231, 235],
          textColor: [0, 0, 0],
          fontStyle: 'bold',
        },
        alternateRowStyles: { fillColor: STRIPE_COLOR },
        columnStyles: {
          1: { halign: 'right' },
        },
        didParseCell(data) {
          if (data.column.index === 1) data.cell.styles.halign = 'right'
          boldFrystCell(data.cell)
        },
        theme: 'grid',
      })
      bottom = Math.max(bottom, doc.lastAutoTable?.finalY ?? y)
    })
    y = bottom
  }

  return y
}

export function buildBergfalkPdf(
  rows: readonly BergfalkPdfRow[],
  summaries: readonly BergfalkPdfSummary[],
  generatedAt = new Date(),
): { doc: jsPDF; stamp: BergfalkPdfStamp } {
  const stamp = createBergfalkPdfStamp(generatedAt)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as JsPdfWithAutoTable
  const pageWidth = doc.internal.pageSize.getWidth()
  const sortedRows = [...rows].sort(compareBergfalkRows)

  autoTable(doc, {
    startY: 28,
    margin: { left: MARGIN, right: MARGIN, top: 28, bottom: 16 },
    head: [['Avsändare', 'Terminal', 'Mottagare', 'Postort', 'Temp', 'Vikt', 'Pall']],
    body: sortedRows.map((row) => [
      row.avsandare,
      row.terminal,
      row.mottagare,
      row.postort,
      row.temp,
      row.vikt,
      row.pall,
    ]),
    styles: {
      font: 'helvetica',
      fontSize: 9,
      textColor: [0, 0, 0],
      cellPadding: { top: 1.5, right: 1.6, bottom: 1.5, left: 1.6 },
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: HEADER_COLOR,
      textColor: 255,
      fontStyle: 'bold',
    },
    alternateRowStyles: { fillColor: STRIPE_COLOR },
    columnStyles: {
      0: { cellWidth: 36 },
      1: { cellWidth: 28 },
      2: { cellWidth: 36 },
      3: { cellWidth: 22 },
      4: { cellWidth: 18 },
      5: { cellWidth: 21, halign: 'right' },
      6: { cellWidth: pageWidth - MARGIN * 2 - 161, halign: 'right' },
    },
    theme: 'grid',
    showHead: 'everyPage',
    didParseCell(data) {
      if (data.column.index === 5 || data.column.index === 6) {
        data.cell.styles.halign = 'right'
      }
      boldFrystCell(data.cell)
    },
    didDrawPage: () => {
      drawHeader(doc, stamp)
    },
  })

  drawSummaries(doc, summaries, (doc.lastAutoTable?.finalY ?? 28) + 8)

  return { doc, stamp }
}

export function downloadBergfalkPdf(
  rows: readonly BergfalkPdfRow[],
  summaries: readonly BergfalkPdfSummary[],
  generatedAt = new Date(),
): void {
  const { doc, stamp } = buildBergfalkPdf(rows, summaries, generatedAt)
  doc.save(stamp.filename)
}
