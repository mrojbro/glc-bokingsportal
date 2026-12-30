import { useMemo, useState } from 'react'
import { HubHomeLink } from '../../../shared/hub-link/HubHomeLink.tsx'
import { compareBergfalkRows, downloadBergfalkPdf } from './exportBergfalkPdf'

const COLUMNS = [
  'Avsändare',
  'Terminal',
  'Mottagare',
  'Postort',
  'Temp',
  'Vikt',
  'Pall',
] as const

interface BergfalkRow {
  id: string
  avsandare: string
  terminal: string
  mottagare: string
  postort: string
  temp: string
  vikt: string
  pall: string
}

interface SenderPreset {
  avsandare: string
  terminal: string
  temp: string
}

const MOTTAGARE = 'Bergfalk Älvsjö'
const POSTORT = 'Älvsjö'

const EXTRA_SENDERS: SenderPreset[] = [
  { avsandare: 'Nordic Seafood', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'Nordic Kingfish', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'Ekomusslor', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'Just Seafood', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'Havets Skafferi', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'Marenor', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'Swea Deli', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'Sörensen Seafood', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'Sashimi Royal', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'Fjord Foods', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'Royal Fish', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'Pappas', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'STL FRYST', terminal: 'Partille', temp: 'FRYST' },
  { avsandare: 'STL Kylt', terminal: 'Partille', temp: 'Kylt' },
]

const EXTRA_SENDERS_ROW_3: SenderPreset[] = [
  { avsandare: 'Klädesholmen', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'JO Food', terminal: 'Fiskhamnen', temp: 'Kylt' },
  { avsandare: 'Prinsens', terminal: 'Fiskhamnen', temp: 'Kylt' },
]

let nextRowId = 0

function createRow(
  preset: Pick<BergfalkRow, 'avsandare' | 'terminal' | 'temp'>,
): BergfalkRow {
  nextRowId += 1
  return {
    id: String(nextRowId),
    avsandare: preset.avsandare,
    terminal: preset.terminal,
    mottagare: MOTTAGARE,
    postort: POSTORT,
    temp: preset.temp,
    vikt: '',
    pall: '',
  }
}

function parseAmount(value: string): number {
  const text = value.trim().replace(/\s/g, '').replace(',', '.')
  if (!text) return 0
  const amount = Number(text)
  return Number.isFinite(amount) ? amount : 0
}

function formatAmount(amount: number): string {
  return Number.isInteger(amount)
    ? String(amount)
    : amount.toLocaleString('sv-SE', { maximumFractionDigits: 2 })
}

interface TempTotal {
  temp: string
  pall: number
}

interface TerminalSummary {
  terminal: string
  temps: TempTotal[]
  pall: number
}

function summarizeByTerminal(rows: readonly BergfalkRow[]): TerminalSummary[] {
  const byTerminal = new Map<string, Map<string, number>>()
  for (const row of rows) {
    const temps = byTerminal.get(row.terminal) ?? new Map<string, number>()
    temps.set(row.temp, (temps.get(row.temp) ?? 0) + parseAmount(row.pall))
    byTerminal.set(row.terminal, temps)
  }

  return [...byTerminal.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'sv', { sensitivity: 'base' }))
    .map(([terminal, temps]) => {
      const lines = [...temps.entries()]
        .sort(([a], [b]) => a.localeCompare(b, 'sv', { sensitivity: 'base' }))
        .map(([temp, pall]) => ({ temp, pall }))
      return {
        terminal,
        temps: lines,
        pall: lines.reduce((sum, line) => sum + line.pall, 0),
      }
    })
}

const PRESET_ROWS: BergfalkRow[] = [
  createRow({ avsandare: 'Gothia', terminal: 'Fiskhamnen', temp: 'FRYST' }),
  createRow({ avsandare: 'Gothia', terminal: 'Fiskhamnen', temp: 'Kylt' }),
  createRow({ avsandare: 'Johan i Hallen', terminal: 'Partille', temp: 'FRYST' }),
  createRow({ avsandare: 'Johan i Hallen', terminal: 'Partille', temp: 'Kylt' }),
]

function sortRows(list: readonly BergfalkRow[]): BergfalkRow[] {
  return [...list].sort(compareBergfalkRows)
}

export default function App() {
  const [rows, setRows] = useState(() => sortRows(PRESET_ROWS))

  function addSender(preset: SenderPreset) {
    setRows((prev) => sortRows([...prev, createRow(preset)]))
  }

  function removeRow(id: string) {
    setRows((prev) => sortRows(prev.filter((row) => row.id !== id)))
  }

  function updateCell(index: number, field: 'vikt' | 'pall', value: string) {
    setRows((prev) =>
      sortRows(
        prev.map((row, rowIndex) =>
          rowIndex === index ? { ...row, [field]: value } : row,
        ),
      ),
    )
  }

  const summary = useMemo(() => summarizeByTerminal(rows), [rows])

  return (
    <div className="min-h-screen bg-[var(--color-surface)]">
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-start justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
              Bergfalk Älvsjö
            </h1>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              Fyll i vikt och pall. Övriga uppgifter är förifyllda.
            </p>
          </div>
          <HubHomeLink />
        </div>
      </header>

      <main className="flex justify-center px-4 py-6 sm:px-6">
        <div className="flex max-w-full flex-col items-center gap-4">
          <div className="flex max-w-full flex-col items-center gap-2">
            <div className="flex max-w-3xl flex-wrap justify-center gap-2">
              {EXTRA_SENDERS.map((sender) => (
                <button
                  key={sender.avsandare}
                  type="button"
                  onClick={() => addSender(sender)}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-card)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-dim)]"
                >
                  {sender.avsandare}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {EXTRA_SENDERS_ROW_3.map((sender) => (
                <button
                  key={sender.avsandare}
                  type="button"
                  onClick={() => addSender(sender)}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-card)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-dim)]"
                >
                  {sender.avsandare}
                </button>
              ))}
            </div>
          </div>
        <div className="flex max-w-full flex-col items-stretch gap-4">
        <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-card)]">
          <table className="border-collapse text-left text-sm">
            <colgroup>
              <col />
              <col />
              <col />
              <col />
              <col className="w-20" />
              <col className="w-20" />
              <col className="w-20" />
              <col />
            </colgroup>
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]">
                {COLUMNS.map((column) => (
                  <th
                    key={column}
                    className={`px-3 py-2 font-medium ${
                      column === 'Vikt' || column === 'Pall'
                        ? 'bg-[var(--color-accent)]/20 text-[var(--color-text)]'
                        : 'text-[var(--color-text-muted)]'
                    }`}
                  >
                    {column}
                  </th>
                ))}
                <th className="px-3 py-2 font-medium text-[var(--color-text-muted)]">
                  <span className="sr-only">Ta bort</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={row.id}
                  className="border-b border-[var(--color-border-subtle)]"
                >
                  <td className="px-3 py-2 text-[var(--color-text)]">{row.avsandare}</td>
                  <td className="px-3 py-2 text-[var(--color-text)]">{row.terminal}</td>
                  <td className="px-3 py-2 text-[var(--color-text)]">{row.mottagare}</td>
                  <td className="px-3 py-2 text-[var(--color-text)]">{row.postort}</td>
                  <td
                    className={`px-3 py-2 text-[var(--color-text)] ${row.temp === 'FRYST' ? 'font-bold' : ''}`}
                  >
                    {row.temp}
                  </td>
                  <td className="bg-[var(--color-accent)]/15 p-0">
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={`Vikt rad ${index + 1}`}
                      value={row.vikt}
                      onChange={(e) => updateCell(index, 'vikt', e.target.value)}
                      className="w-full border-0 bg-transparent px-3 py-2 text-[var(--color-text)] outline-none focus:bg-[var(--color-accent)]/25"
                    />
                  </td>
                  <td className="bg-[var(--color-accent)]/15 p-0">
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={`Pall rad ${index + 1}`}
                      value={row.pall}
                      onChange={(e) => updateCell(index, 'pall', e.target.value)}
                      className="w-full border-0 bg-transparent px-3 py-2 text-[var(--color-text)] outline-none focus:bg-[var(--color-accent)]/25"
                    />
                  </td>
                  <td className="px-2 py-1">
                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      className="rounded px-2 py-1 text-xs font-medium text-[var(--color-danger)] transition-colors hover:bg-[var(--color-danger)]/15"
                    >
                      Ta bort
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {summary.length === 0 ? (
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-card)] px-3 py-3 text-sm text-[var(--color-text-muted)]">
            Inga rader.
          </div>
        ) : (
          <div
            className="grid gap-4"
            style={{ gridTemplateColumns: `repeat(${summary.length}, minmax(0, 1fr))` }}
          >
            {summary.map((group) => (
              <div
                key={group.terminal}
                className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-card)]"
              >
                <div className="border-b border-[var(--color-border)] px-3 py-2.5">
                  <h2 className="text-sm font-semibold text-[var(--color-text)]">{group.terminal}</h2>
                </div>
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]">
                      <th className="px-3 py-2 font-medium text-[var(--color-text-muted)]">Temp</th>
                      <th className="px-3 py-2 text-right font-medium text-[var(--color-text-muted)]">
                        Pall
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.temps.map((line) => (
                      <tr
                        key={`${group.terminal}-${line.temp}`}
                        className="border-b border-[var(--color-border-subtle)]"
                      >
                        <td
                          className={`px-3 py-2 text-[var(--color-text)] ${line.temp === 'FRYST' ? 'font-bold' : ''}`}
                        >
                          {line.temp}
                        </td>
                        <td className="px-3 py-2 text-right text-[var(--color-text)]">
                          {formatAmount(line.pall)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[var(--color-surface-elevated)]">
                      <td className="px-3 py-2 font-semibold text-[var(--color-text)]">Totalt</td>
                      <td className="px-3 py-2 text-right font-semibold text-[var(--color-text)]">
                        {formatAmount(group.pall)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => downloadBergfalkPdf(rows, summary)}
          disabled={rows.length === 0}
          className="w-full rounded-lg bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
        >
          Ladda ner PDF
        </button>
        </div>
        </div>
      </main>
    </div>
  )
}
