import { useState } from 'react'
import { HubHomeLink } from '../../../shared/hub-link/HubHomeLink.tsx'
import {
  downloadNattlossningPdf,
  downloadNattlossningPdfs,
} from './exportNattlossningPdf.ts'
import {
  OUTPUT_COLUMNS,
  matchNattlossning,
  type MatchResult,
  type OutputColumn,
} from './matchRows.ts'
import { summarizeGroup } from './summary.ts'

const COLUMN_WIDTHS: Record<OutputColumn, string> = {
  Transportdag: '10%',
  Fraktsedelnummer: '12%',
  Kundnamn: '16%',
  'Avs Namn': '14%',
  'Mott. Namn': '16%',
  'Mott. Ort': '10%',
  Godsslag: '8%',
  Vikt: '7%',
  Kolli: '7%',
}

export default function App() {
  const [pasted, setPasted] = useState('')
  const [result, setResult] = useState<MatchResult | null>(null)
  const [error, setError] = useState('')
  const filledGroups = result?.groups.filter((group) => group.rows.length > 0) ?? []

  function showRows() {
    try {
      setResult(matchNattlossning(pasted))
      setError('')
    } catch (caught) {
      setResult(null)
      setError(caught instanceof Error ? caught.message : 'Kunde inte läsa inklistringen.')
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-surface)]">
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-start justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
              Nattlossning
            </h1>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              Klistra in rader. En rad visas när både Mott. Namn och Mott. Ort matchar.
            </p>
          </div>
          <HubHomeLink />
        </div>
      </header>

      <main className="mx-auto flex max-w-[1400px] flex-col gap-4 px-4 py-6 sm:px-6">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
          <label className="text-sm font-semibold text-[var(--color-text)]" htmlFor="nattlossning-paste">
            Klistra in data
          </label>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Rubrikraden ska vara med. Kolumnerna hittas på namn, oavsett ordning.
          </p>
          <textarea
            id="nattlossning-paste"
            value={pasted}
            onChange={(event) => setPasted(event.target.value)}
            placeholder="Klistra in kolumnrubriker och rader här…"
            className="mt-3 min-h-48 w-full resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)]"
          />
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={showRows}
              disabled={pasted.trim() === ''}
              className="rounded-lg bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
            >
              Visa rader
            </button>
          </div>
        </div>

        {error && (
          <p className="text-sm text-[var(--color-danger)]">{error}</p>
        )}

        {result && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-[var(--color-text-muted)]">
                {result.matchedRows} {result.matchedRows === 1 ? 'rad matchade' : 'rader matchade'}.{' '}
                {result.unmatchedRows}{' '}
                {result.unmatchedRows === 1 ? 'rad utan träff' : 'rader utan träff'}.
              </p>
              <button
                type="button"
                onClick={() => downloadNattlossningPdfs(result.groups)}
                disabled={filledGroups.length === 0}
                className="rounded-lg bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
              >
                Ladda ner alla PDF
              </button>
            </div>
            {result.groups.map((group) => {
              const summary = group.rows.length > 0 ? summarizeGroup(group.rows) : null
              return (
              <section
                key={group.header}
                className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-card)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-3 py-2.5">
                  <h2 className="text-sm font-semibold text-[var(--color-text)]">{group.header}</h2>
                  <div className="flex flex-wrap items-center gap-3">
                    {summary && (
                      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
                        {summary.kolli.map((item) => (
                          <p key={item.unit} className="text-[var(--color-text)]">
                            <span className="font-semibold">{item.amount}</span>{' '}
                            <span className="text-[var(--color-text-muted)]">{item.unit}</span>
                          </p>
                        ))}
                        <p className="text-[var(--color-text)]">
                          <span className="text-[var(--color-text-muted)]">Vikt</span>{' '}
                          <span className="font-semibold">{summary.vikt}</span>
                        </p>
                      </div>
                    )}
                    {group.rows.length > 0 && (
                      <button
                        type="button"
                        onClick={() => downloadNattlossningPdf(group)}
                        className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-sm font-semibold text-[var(--color-text)] transition-opacity hover:border-[var(--color-accent)]"
                      >
                        Ladda ner PDF
                      </button>
                    )}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full table-fixed border-collapse text-left text-sm">
                    <colgroup>
                      {OUTPUT_COLUMNS.map((column) => (
                        <col key={column} style={{ width: COLUMN_WIDTHS[column] }} />
                      ))}
                    </colgroup>
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]">
                        {OUTPUT_COLUMNS.map((column) => (
                          <th
                            key={column}
                            className="break-words px-3 py-2 font-medium text-[var(--color-text-muted)]"
                          >
                            {column}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {group.rows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={OUTPUT_COLUMNS.length}
                            className="px-3 py-3 text-sm text-[var(--color-text-muted)]"
                          >
                            Inga rader.
                          </td>
                        </tr>
                      ) : (
                        group.rows.map((row, index) => (
                          <tr
                            key={`${group.header}-${index}`}
                            className="border-b border-[var(--color-border-subtle)]"
                          >
                            {OUTPUT_COLUMNS.map((column) => (
                              <td
                                key={column}
                                className="break-words px-3 py-2 text-[var(--color-text)]"
                              >
                                {row.values[column]}
                              </td>
                            ))}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
              )
            })}
          </>
        )}
      </main>
    </div>
  )
}
