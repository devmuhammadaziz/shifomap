import type { BusyInterval } from './api';

function parseHm(s: string): number {
  const [h, m] = s.slice(0, 5).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function intervalsOverlap(a0: number, a1: number, b0: number, b1: number) {
  return a0 < b1 && b0 < a1;
}

export function slotConflictsWithBusy(
  slotStart: string,
  durationMin: number,
  busy: BusyInterval[]
): boolean {
  const dur = Math.max(1, Math.floor(durationMin || 30));
  const start = parseHm(slotStart);
  const end = start + dur;
  return busy.some((b) => {
    const bStart = parseHm(b.start);
    const bEnd =
      b.end && b.end.length >= 4
        ? parseHm(b.end)
        : bStart + Math.max(1, Math.floor(b.durationMin || 30));
    return intervalsOverlap(start, end, bStart, bEnd);
  });
}

export function filterSlotsAgainstBusy(
  slots: string[],
  durationMin: number,
  busy: BusyInterval[]
): string[] {
  if (!busy.length) return slots;
  return slots.filter((t) => !slotConflictsWithBusy(t, durationMin, busy));
}
