import type { Gender, PartialDate } from '@shared/types/person'

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]
const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
]

const QUALIFIER_LABELS: Record<string, string> = {
  abt: 'About',
  bef: 'Before',
  aft: 'After',
  cal: 'Calculated',
  est: 'Estimated'
}

export function formatPartialDate(date?: PartialDate, short = false): string {
  if (!date) return ''
  if (date.raw) return date.raw

  const parts: string[] = []
  if (date.qualifier) {
    parts.push(short ? date.qualifier.toUpperCase() : QUALIFIER_LABELS[date.qualifier] ?? date.qualifier)
  }
  if (date.day) parts.push(String(date.day))
  if (date.month) parts.push(short ? MONTH_SHORT[date.month - 1] : MONTH_NAMES[date.month - 1])
  if (date.year) parts.push(String(date.year))

  return parts.join(' ')
}

export function formatDateRange(birth?: PartialDate, death?: PartialDate): string {
  const b = birth?.year ? String(birth.year) : ''
  const d = death?.year ? String(death.year) : ''
  if (b && d) return `${b} – ${d}`
  if (b) return `b. ${b}`
  if (d) return `d. ${d}`
  return ''
}

export function parseYearInput(input: string): number | undefined {
  const n = parseInt(input)
  return isNaN(n) ? undefined : n
}

export function currentYear(): number {
  return new Date().getFullYear()
}

// ─── Life-expectancy estimation ────────────────────────────────────────────
// Rough historical average life expectancy at birth, by decade and sex.
// Not demographically precise — only meant to place undated deaths at a
// plausible point on the timeline instead of dragging their bar to today.
const LIFE_EXPECTANCY_TABLE: { minYear: number; male: number; female: number }[] = [
  { minYear: -Infinity, male: 38, female: 40 },
  { minYear: 1850, male: 42, female: 44 },
  { minYear: 1880, male: 47, female: 49 },
  { minYear: 1900, male: 50, female: 53 },
  { minYear: 1910, male: 54, female: 57 },
  { minYear: 1920, male: 58, female: 61 },
  { minYear: 1930, male: 60, female: 64 },
  { minYear: 1940, male: 63, female: 68 },
  { minYear: 1950, male: 66, female: 72 },
  { minYear: 1960, male: 67, female: 74 },
  { minYear: 1970, male: 68, female: 75 },
  { minYear: 1980, male: 70, female: 77 },
  { minYear: 1990, male: 72, female: 79 },
  { minYear: 2000, male: 74, female: 80 },
  { minYear: 2010, male: 76, female: 81 }
]

export function estimateLifespan(birthYear: number, gender: Gender): number {
  let band = LIFE_EXPECTANCY_TABLE[0]
  for (const b of LIFE_EXPECTANCY_TABLE) {
    if (birthYear >= b.minYear) band = b
    else break
  }
  if (gender === 'male') return band.male
  if (gender === 'female') return band.female
  return Math.round((band.male + band.female) / 2)
}

/** Estimated death year for a deceased person whose actual death date is unknown. */
export function estimateDeathYear(birthYear: number, gender: Gender): number {
  return birthYear + estimateLifespan(birthYear, gender)
}
