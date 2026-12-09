/** Doctor busy-interval helpers for booking UIs (duration-aware). */

export type BusyInterval = {
  start: string
  end: string
  durationMin?: number
}

function parseHm(s: string): number {
  const [h, m] = s.slice(0, 5).split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

function intervalsOverlap(a0: number, a1: number, b0: number, b1: number) {
  return a0 < b1 && b0 < a1
}

export function slotConflictsWithBusy(
  slotStart: string,
  durationMin: number,
  busy: BusyInterval[]
): boolean {
  const dur = Math.max(1, Math.floor(durationMin || 30))
  const start = parseHm(slotStart)
  const end = start + dur
  return busy.some((b) => {
    const bStart = parseHm(b.start)
    const bEnd =
      b.end && b.end.length >= 4
        ? parseHm(b.end)
        : bStart + Math.max(1, Math.floor(b.durationMin || 30))
    return intervalsOverlap(start, end, bStart, bEnd)
  })
}

export function normalizeBusyPayload(raw: unknown): {
  bookedTimes: string[]
  busyIntervals: BusyInterval[]
} {
  if (Array.isArray(raw)) {
    const bookedTimes = raw.map(String)
    return {
      bookedTimes,
      busyIntervals: bookedTimes.map((start) => ({
        start: start.slice(0, 5),
        end: '',
        durationMin: 30,
      })),
    }
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as {
      bookedTimes?: string[]
      times?: string[]
      booked?: string[]
      busyIntervals?: BusyInterval[]
    }
    const bookedTimes = (obj.bookedTimes || obj.times || obj.booked || []).map(String)
    const busyIntervals = Array.isArray(obj.busyIntervals)
      ? obj.busyIntervals.map((b) => ({
          start: String(b.start || '').slice(0, 5),
          end: String(b.end || '').slice(0, 5),
          durationMin: Number(b.durationMin || 30),
        }))
      : bookedTimes.map((start) => ({ start: start.slice(0, 5), end: '', durationMin: 30 }))
    return { bookedTimes, busyIntervals }
  }
  return { bookedTimes: [], busyIntervals: [] }
}
