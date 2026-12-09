/** Generate HH:mm slots from doctor weekly schedule + doctor busy-interval helpers. */

export type DaySchedule = {
  day: number
  from: string
  to: string
  lunchFrom?: string
  lunchTo?: string
}

export type BusyInterval = {
  /** HH:mm */
  start: string
  /** HH:mm (exclusive end of appointment) */
  end: string
  durationMin: number
  startMin: number
  endMin: number
}

export function parseTime(s: string): number {
  const [h, m] = s.split(":").map(Number)
  return (h || 0) * 60 + (m || 0)
}

export function formatSlot(minutes: number): string {
  const total = ((minutes % (24 * 60)) + 24 * 60) % (24 * 60)
  const h = Math.floor(total / 60)
  const m = total % 60
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`
}

/** Half-open intervals [aStart, aEnd) and [bStart, bEnd). */
export function intervalsOverlap(
  aStartMin: number,
  aEndMin: number,
  bStartMin: number,
  bEndMin: number
): boolean {
  return aStartMin < bEndMin && bStartMin < aEndMin
}

export function makeBusyInterval(startHm: string, durationMin: number): BusyInterval {
  const dur = Math.max(1, Math.floor(durationMin || 30))
  const startMin = parseTime(startHm.slice(0, 5))
  const endMin = startMin + dur
  return {
    start: formatSlot(startMin),
    end: formatSlot(endMin),
    durationMin: dur,
    startMin,
    endMin,
  }
}

export function slotConflictsWithBusy(
  slotStartHm: string,
  durationMin: number,
  busy: BusyInterval[]
): boolean {
  const dur = Math.max(1, Math.floor(durationMin || 30))
  const startMin = parseTime(slotStartHm.slice(0, 5))
  const endMin = startMin + dur
  return busy.some((b) => intervalsOverlap(startMin, endMin, b.startMin, b.endMin))
}

export function filterSlotsAgainstBusy(
  slots: string[],
  durationMin: number,
  busy: BusyInterval[]
): string[] {
  if (!busy.length) return slots
  return slots.filter((t) => !slotConflictsWithBusy(t, durationMin, busy))
}

export function getSlotsForDoctorAndDate(
  schedule: { weekly: DaySchedule[] },
  durationMin: number,
  dateStr: string
): string[] {
  const d = new Date(`${dateStr}T12:00:00`)
  const day = d.getDay() === 0 ? 7 : d.getDay()
  const weekDay = schedule.weekly.find((w) => w.day === day)
  if (!weekDay) return []
  const fromMin = parseTime(weekDay.from)
  const toMin = parseTime(weekDay.to)
  const lunchFrom = weekDay.lunchFrom != null ? parseTime(weekDay.lunchFrom) : null
  const lunchTo = weekDay.lunchTo != null ? parseTime(weekDay.lunchTo) : null
  const step = Math.max(5, Math.floor(durationMin || 30))
  const slots: string[] = []
  let slotStart = fromMin
  while (slotStart + step <= toMin) {
    const slotEnd = slotStart + step
    const inLunch =
      lunchFrom != null && lunchTo != null && slotStart < lunchTo && slotEnd > lunchFrom
    if (!inLunch) slots.push(formatSlot(slotStart))
    slotStart += step
  }
  return slots
}
