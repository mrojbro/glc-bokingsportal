import type { NattlossningRow } from './matchRows.ts'

const KOLLI_UNIT_ORDER = ['Kolli', 'Pall', 'Halvpall']

export interface GroupSummary {
  kolli: { amount: string; unit: string }[]
  vikt: string
}

function formatAmount(amount: number): string {
  return Number.isInteger(amount) ? String(amount) : String(amount).replace('.', ',')
}

export function summarizeGroup(rows: readonly NattlossningRow[]): GroupSummary {
  let vikt = 0
  const kolliByUnit = new Map<string, number>()

  for (const row of rows) {
    const weight = Number(row.values.Vikt)
    if (Number.isFinite(weight)) vikt += weight

    const kolliText = row.values.Kolli.trim()
    const match = kolliText.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/)
    if (!match) continue
    const amount = Number(match[1].replace(',', '.'))
    if (!Number.isFinite(amount)) continue
    const unit = match[2].trim()
    kolliByUnit.set(unit, (kolliByUnit.get(unit) ?? 0) + amount)
  }

  const kolli = [...kolliByUnit.entries()]
    .sort(([left], [right]) => {
      const leftIndex = KOLLI_UNIT_ORDER.indexOf(left)
      const rightIndex = KOLLI_UNIT_ORDER.indexOf(right)
      const leftRank = leftIndex === -1 ? KOLLI_UNIT_ORDER.length : leftIndex
      const rightRank = rightIndex === -1 ? KOLLI_UNIT_ORDER.length : rightIndex
      if (leftRank !== rightRank) return leftRank - rightRank
      return left.localeCompare(right, 'sv')
    })
    .map(([unit, amount]) => ({
      amount: formatAmount(amount),
      unit: unit || 'Kolli',
    }))

  return { kolli, vikt: String(vikt) }
}

export function formatGroupSummary(summary: GroupSummary): string {
  const kolli = summary.kolli.map((item) => `${item.amount} ${item.unit}`).join('   ')
  return [kolli, `Vikt ${summary.vikt}`].filter((part) => part !== '').join('   ')
}
