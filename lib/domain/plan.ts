export function planSlotsOf(row: { slot: string; note?: string | null }): string[] {
  const out = new Set<string>([row.slot])
  if (row.note?.startsWith('{')) {
    try {
      const parsed = JSON.parse(row.note) as { slots?: unknown }
      if (Array.isArray(parsed.slots)) for (const s of parsed.slots) if (typeof s === 'string') out.add(s)
    } catch { /* note is prose, ignore */ }
  }
  return [...out]
}

export function planNoteFor(slots: string[]): string | null {
  return slots.length > 1 ? JSON.stringify({ slots }) : null
}
