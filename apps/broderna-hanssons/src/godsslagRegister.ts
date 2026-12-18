import registerData from './data/godsslagRegister.json'

export interface GodsslagRegisterEntry {
  kollislag: string
  godsslag: string
}

export const GODSSLAG_REGISTER: GodsslagRegisterEntry[] =
  registerData as GodsslagRegisterEntry[]

function normalizeKollislag(raw: string): string {
  return raw
    .replace(/\u00a0/g, ' ')
    .replace(/[–—−]/g, '-')
    .trim()
    .toLocaleLowerCase('sv')
    .replace(/\s+/g, ' ')
}

export function buildGodsslagLookup(
  entries: readonly GodsslagRegisterEntry[],
): Map<string, string> {
  const map = new Map<string, string>()
  for (const entry of entries) {
    const key = normalizeKollislag(entry.kollislag)
    if (!key) continue
    map.set(key, entry.godsslag.trim())
  }
  return map
}

export const GODSSLAG_LOOKUP = buildGodsslagLookup(GODSSLAG_REGISTER)

export function lookupGodsslag(kollislag: string): string {
  const key = normalizeKollislag(kollislag)
  if (!key) return ''
  return GODSSLAG_LOOKUP.get(key) ?? ''
}

function parseVikt(value: string | number | undefined): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  const text = String(value ?? '').trim().replace(/\s+/g, '').replace(',', '.')
  if (!text) return null
  const match = text.match(/-?\d+(?:\.\d+)?/)
  if (!match) return null
  const n = Number(match[0])
  return Number.isFinite(n) ? n : null
}

export function formatDecimal2(value: string | number | undefined): string {
  const n = parseVikt(value)
  if (n === null) return ''
  return n.toFixed(2).replace('.', ',')
}

/** Kolli antal is a piece count — the booking file rejects decimals. */
export function formatInteger(value: string | number | undefined): string {
  const n = parseVikt(value)
  if (n === null) return ''
  return String(Math.round(n))
}

/** Booking rejects 0 kg — Kolli vikt is always at least 1 kg. */
export function formatKolliVikt(value: string | number | undefined): string {
  const n = parseVikt(value)
  if (n === null || n < 1) return formatDecimal2(1)
  return formatDecimal2(n)
}

function ceilViktPer400(vikt: string | number | undefined): string {
  const weight = parseVikt(vikt)
  if (weight === null || weight <= 0) return ''
  return formatDecimal2(Math.ceil(weight / 400))
}

function isEmptyOrZero(value: string | number | undefined): boolean {
  const text = String(value ?? '').trim()
  if (!text) return true
  const n = parseVikt(value)
  return n === null || n === 0
}

function isKolliKol(kollislag: string): boolean {
  return normalizeKollislag(kollislag) === 'kolli (kol)'
}

function isKrt(kollislag: string): boolean {
  return normalizeKollislag(kollislag) === 'krt'
}

/** KRT with a piece count of exactly 350 is booked as 1 Kolli. */
export function applyKrtExact350(
  kollislag: string,
  kolli: string | number | undefined,
): { godsslag: string; kolliAntal: string } | null {
  if (!isKrt(kollislag)) return null
  const count = parseVikt(kolli)
  if (count !== 350) return null
  return { godsslag: 'Kolli', kolliAntal: '1' }
}

/** Kolli with weight 1–150 kg is booked as 1 Halvpall.
 *  Kolli (KOL) with weight 0 (or blank) uses the same booking. */
export function applyKolliHalvpallRule(
  godsslag: string,
  vikt: string | number | undefined,
  kollislag = '',
): { godsslag: string; kolliAntal: string } {
  const isKolli = godsslag.trim().toLocaleLowerCase('sv') === 'kolli'
  const weight = parseVikt(vikt)
  const inOneTo150 = weight !== null && weight >= 1 && weight <= 150
  const zeroViktKolliKol = isKolliKol(kollislag) && isEmptyOrZero(vikt)
  if (isKolli && (inOneTo150 || zeroViktKolliKol)) {
    return { godsslag: 'Halvpall', kolliAntal: '1' }
  }
  return { godsslag, kolliAntal: '' }
}

/** Blank or unknown Kollislag is booked as Kolli, at least 1 piece. */
export function applyBlankGodsslagMinimum(
  godsslag: string,
  kolli: string | number | undefined,
): { godsslag: string; kolliAntal: string } {
  if (godsslag.trim()) return { godsslag, kolliAntal: '' }
  const count = parseVikt(kolli)
  const antal = count !== null && count >= 1 ? count : 1
  return { godsslag: 'Kolli', kolliAntal: String(antal) }
}

export function resolveKolliAntal(
  kolli: string | number | undefined,
  pallplats: string | number | undefined,
  vikt: string | number | undefined,
  godsslag: string,
  forcedAntal: string,
): string {
  const key = godsslag.trim().toLocaleLowerCase('sv')
  if (key === 'halvpall') return formatInteger(1)
  if (forcedAntal) return formatInteger(forcedAntal)
  const source = key === 'pall' ? pallplats : kolli
  if (key === 'pall' && isEmptyOrZero(source)) {
    return formatInteger(ceilViktPer400(vikt))
  }
  return formatInteger(source)
}

export function resolveGodsAntal1(godsslag: string, kolliAntal: string): string {
  const key = godsslag.trim().toLocaleLowerCase('sv')
  const antal = parseVikt(kolliAntal)
  if (antal === null || antal <= 0) return ''
  if (key === 'halvpall') return formatDecimal2(antal * 0.5)
  if (key === 'pall') return formatDecimal2(antal)
  return ''
}

export function resolveGodsSort1(godsslag: string): string {
  const key = godsslag.trim().toLocaleLowerCase('sv')
  if (key === 'halvpall' || key === 'pall') return 'Ppl'
  return ''
}
