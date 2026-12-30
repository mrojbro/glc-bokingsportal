export const OUTPUT_COLUMNS = [
  'Transportdag',
  'Fraktsedelnummer',
  'Kundnamn',
  'Avs Namn',
  'Mott. Namn',
  'Mott. Ort',
  'Godsslag',
  'Vikt',
  'Kolli',
] as const

export type OutputColumn = (typeof OUTPUT_COLUMNS)[number]

export interface NattlossningRow {
  values: Record<OutputColumn, string>
}

export interface NattlossningGroup {
  header: string
  rows: NattlossningRow[]
}

interface SearchRule {
  header: string
  name: string
  city: string
}

const IGNORED_KUNDNAMN = ['Martin & Servera Restauranghandel AB']

const SEARCH_RULES: SearchRule[] = [
  { header: 'Nattlossning Jönköping', name: 'Martin', city: 'Jön' },
  { header: 'Nattlossning Jönköping', name: 'Servera', city: 'Jön' },
  { header: 'Nattlossning Jönköping', name: 'Mårdskog', city: 'Jön' },
  { header: 'Nattlossning Linköping', name: 'Knold', city: 'Lin' },
  { header: 'Nattlossning Linköping', name: 'Svensk', city: 'Lin' },
  { header: 'Nattlossning Norrköping', name: 'Kneipp', city: 'Nor' },
  { header: 'Nattlossning Norrköping', name: 'Mårdskog', city: 'Nor' },
  { header: 'Nattlossning Norrköping', name: 'Martin', city: 'Nor' },
  { header: 'Nattlossning Norrköping', name: 'Servera', city: 'Nor' },
  { header: 'Nattlossning Norrköping', name: 'Martin', city: 'Åby' },
  { header: 'Nattlossning Norrköping', name: 'Servera', city: 'Åby' },
  { header: 'Nattlossning Eskilstuna', name: 'Coop', city: 'Esk' },
  { header: 'Nattlossning Eskilstuna', name: 'Eskil', city: 'Esk' },
  { header: 'Nattlossning Eskilstuna', name: 'OLC', city: 'Esk' },
  { header: 'Nattlossning Hägersten', name: 'Fiskh', city: 'Häg' },
  { header: 'Nattlossning Karlstad', name: 'Martin', city: 'Kar' },
  { header: 'Nattlossning Karlstad', name: 'Servera', city: 'Kar' },
  { header: 'Nattlossning Karlstad', name: 'Lilläng', city: 'Kar' },
]

export const GROUP_HEADERS = [
  'Nattlossning Jönköping',
  'Nattlossning Linköping',
  'Nattlossning Norrköping',
  'Nattlossning Eskilstuna',
  'Nattlossning Hägersten',
  'Nattlossning Karlstad',
] as const

export interface MatchResult {
  groups: NattlossningGroup[]
  matchedRows: number
  unmatchedRows: number
}

function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, '')
    .trim()
    .toLocaleLowerCase('sv')
    .replace(/\./g, ' ')
    .replace(/\s+/g, ' ')
}

function normalizeSearch(value: string): string {
  return value.replace(/\u00a0/g, ' ').trim().toLocaleLowerCase('sv')
}

function containsWord(haystack: string, needle: string): boolean {
  return normalizeSearch(haystack).includes(normalizeSearch(needle))
}

function detectDelimiter(headerLine: string): string {
  if (headerLine.includes('\t')) return '\t'
  if (headerLine.includes(';')) return ';'
  return ','
}

function parseTable(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let current = ''
  let quoted = false
  const input = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  const finishRow = () => {
    row.push(current.trim())
    current = ''
    if (row.some((value) => value !== '')) rows.push(row)
    row = []
  }

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index]
    if (char === '"') {
      if (quoted && input[index + 1] === '"') {
        current += '"'
        index += 1
      } else {
        quoted = !quoted
      }
      continue
    }
    if (!quoted && char === delimiter) {
      row.push(current.trim())
      current = ''
      continue
    }
    if (!quoted && char === '\n') {
      finishRow()
      continue
    }
    current += char
  }

  if (current !== '' || row.length > 0) finishRow()
  return rows
}

function findColumn(headers: readonly string[], column: string): number {
  const wanted = normalizeHeader(column)
  return headers.findIndex((header) => normalizeHeader(header) === wanted)
}

function cell(row: readonly string[], index: number): string {
  return index >= 0 ? (row[index] ?? '') : ''
}

function formatVikt(value: string): string {
  const text = value.trim().replace(/\s/g, '').replace(',', '.')
  if (!text) return ''
  const amount = Number(text)
  if (!Number.isFinite(amount)) return value.trim()
  return String(Math.round(amount))
}

export function matchNattlossning(pasted: string): MatchResult {
  const normalized = pasted.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const headerLine = normalized.split('\n').find((line) => line.trim() !== '') ?? ''
  const delimiter = detectDelimiter(headerLine)
  const table = parseTable(normalized, delimiter)

  if (table.length === 0) {
    throw new Error('Klistra in en rubrikrad och minst en datarad.')
  }

  const headers = table[0]
  const missing = OUTPUT_COLUMNS.filter((column) => findColumn(headers, column) < 0)
  if (missing.length > 0) {
    throw new Error(`Saknade kolumner: ${missing.join(', ')}.`)
  }

  const indexes = Object.fromEntries(
    OUTPUT_COLUMNS.map((column) => [column, findColumn(headers, column)]),
  ) as Record<OutputColumn, number>

  const groups = GROUP_HEADERS.map((header) => ({
    header,
    rows: [] as NattlossningRow[],
  }))
  const groupByHeader = new Map<string, NattlossningGroup>(
    groups.map((group) => [group.header, group]),
  )

  let matchedRows = 0
  let unmatchedRows = 0

  for (const cells of table.slice(1)) {
    const values = Object.fromEntries(
      OUTPUT_COLUMNS.map((column) => [column, cell(cells, indexes[column])]),
    ) as Record<OutputColumn, string>
    values.Vikt = formatVikt(values.Vikt)

    const ignored = IGNORED_KUNDNAMN.some((name) => containsWord(values.Kundnamn, name))
    const matchedHeaders = new Set<string>()
    if (!ignored) {
      for (const rule of SEARCH_RULES) {
        if (
          containsWord(values['Mott. Namn'], rule.name) &&
          containsWord(values['Mott. Ort'], rule.city)
        ) {
          matchedHeaders.add(rule.header)
        }
      }
    }

    if (matchedHeaders.size === 0) {
      unmatchedRows += 1
      continue
    }

    matchedRows += 1
    for (const header of matchedHeaders) {
      groupByHeader.get(header)?.rows.push({ values })
    }
  }

  for (const group of groups) {
    group.rows.sort((left, right) => {
      const byCity = left.values['Mott. Ort'].localeCompare(right.values['Mott. Ort'], 'sv')
      if (byCity !== 0) return byCity
      const byName = left.values['Mott. Namn'].localeCompare(right.values['Mott. Namn'], 'sv')
      if (byName !== 0) return byName
      return left.values.Kundnamn.localeCompare(right.values.Kundnamn, 'sv')
    })
  }

  return { groups, matchedRows, unmatchedRows }
}
