const IST = 'Asia/Kolkata'
const dateFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: IST,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function localDateOf(instant: Date | string): string {
  return dateFmt.format(new Date(instant))
}

export function todayLocal(): string {
  return localDateOf(new Date())
}

export function isValidLocalDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Monday = 1 … Sunday = 7, in the local calendar date. */
export function dayOfWeek(date: string): number {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay()
  return d === 0 ? 7 : d
}

export function weekStartOf(date: string): string {
  return addDays(date, 1 - dayOfWeek(date))
}

export function weekEndOf(date: string): string {
  return addDays(weekStartOf(date), 6)
}

export function monthStartOf(date: string): string {
  return `${date.slice(0, 7)}-01`
}

export function monthEndOf(date: string): string {
  const d = new Date(`${date.slice(0, 7)}-01T00:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + 1)
  d.setUTCDate(0)
  return d.toISOString().slice(0, 10)
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}
