// Utilidades genéricas de intervalos de tiempo (en epoch ms), sin ningún
// import externo. Usadas por availability.ts para armar/restar franjas.
export interface Interval {
  start: number;
  end: number;
}

/** Une intervalos solapados/contiguos y los devuelve ordenados. */
export function mergeIntervals(intervals: Interval[]): Interval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: Interval[] = [sorted[0]];

  for (const current of sorted.slice(1)) {
    const last = merged[merged.length - 1];
    if (current.start <= last.end) {
      last.end = Math.max(last.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }

  return merged;
}

/** Devuelve `base` menos cualquier parte cubierta por `toSubtract`. */
export function subtractIntervals(base: Interval[], toSubtract: Interval[]): Interval[] {
  const subtract = mergeIntervals(toSubtract);
  let result = mergeIntervals(base);

  for (const cut of subtract) {
    const next: Interval[] = [];
    for (const piece of result) {
      if (cut.end <= piece.start || cut.start >= piece.end) {
        // No se solapan, la pieza queda intacta.
        next.push(piece);
        continue;
      }
      if (cut.start > piece.start) {
        next.push({ start: piece.start, end: Math.min(cut.start, piece.end) });
      }
      if (cut.end < piece.end) {
        next.push({ start: Math.max(cut.end, piece.start), end: piece.end });
      }
    }
    result = next;
  }

  return result.filter((i) => i.end > i.start);
}

export function clipInterval(interval: Interval, bounds: Interval): Interval | null {
  const start = Math.max(interval.start, bounds.start);
  const end = Math.min(interval.end, bounds.end);
  return end > start ? { start, end } : null;
}
