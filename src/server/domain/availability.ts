// Cálculo puro de horarios disponibles para un profesional. Sin imports de
// Astro/Supabase a propósito (ver docs/MVP-PHASES.md Fase 4) para que sea
// testeable de forma aislada con Vitest y reutilizable desde el flujo de
// reserva público (Fase 5) y desde cualquier chequeo del panel (Fase 6).
//
// Todas las fechas de entrada/salida son instantes "UTC disfrazado": quien
// llama (src/lib/timezone.ts) convierte la hora de pared del negocio a un
// Date cuyos getters *UTC* devuelven esos mismos números. Por eso acá adentro
// usamos únicamente getUTCDay/setUTCHours — nunca los métodos locales (Date
// local depende del TZ del proceso, que en producción puede no ser el huso
// horario del negocio; ver docs/ARCHITECTURE.md).
import { mergeIntervals, subtractIntervals, clipInterval, type Interval } from './intervals';

export interface AvailabilityRule {
  weekday: number; // 0 = domingo ... 6 = sábado, igual que Date#getDay()
  startMinutes: number; // minutos desde medianoche
  endMinutes: number;
  isActive: boolean;
}

export interface AvailabilityException {
  professionalId: string | null; // null = aplica a todo el negocio
  startsAt: Date;
  endsAt: Date;
  type: 'bloqueo' | 'disponibilidad_especial';
}

export interface ExistingBooking {
  startsAt: Date;
  endsAt: Date;
}

export interface AvailabilityParams {
  professionalId: string;
  rules: AvailabilityRule[];
  exceptions: AvailabilityException[];
  /** Reservas confirmadas ya existentes de este mismo profesional. */
  existingBookings: ExistingBooking[];
  serviceDurationMinutes: number;
  bufferMinutes?: number;
  rangeStart: Date;
  rangeEnd: Date;
  /** Cada cuántos minutos se ofrece un horario de inicio. Por defecto, la duración del servicio. */
  slotIntervalMinutes?: number;
  minAdvanceHours?: number;
  maxAdvanceDays?: number;
  now?: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

function startOfDay(d: Date): Date {
  return new Date(Math.floor(d.getTime() / DAY_MS) * DAY_MS);
}

function ruleIntervalsInRange(rules: AvailabilityRule[], rangeStart: Date, rangeEnd: Date): Interval[] {
  const intervals: Interval[] = [];
  const activeRules = rules.filter((r) => r.isActive);
  if (activeRules.length === 0) return intervals;

  // Recorremos día por día desde el inicio del día de rangeStart hasta rangeEnd,
  // así una regla que cae justo al borde del rango no se pierde.
  let cursor = startOfDay(rangeStart).getTime();
  const end = rangeEnd.getTime();

  while (cursor <= end) {
    const dayStart = new Date(cursor);
    const weekday = dayStart.getUTCDay();

    for (const rule of activeRules) {
      if (rule.weekday !== weekday) continue;
      const ruleStart = cursor + rule.startMinutes * MIN_MS;
      const ruleEnd = cursor + rule.endMinutes * MIN_MS;
      const clipped = clipInterval({ start: ruleStart, end: ruleEnd }, { start: rangeStart.getTime(), end: rangeEnd.getTime() });
      if (clipped) intervals.push(clipped);
    }

    cursor += DAY_MS;
  }

  return intervals;
}

function exceptionIntervals(
  exceptions: AvailabilityException[],
  type: AvailabilityException['type'],
  professionalId: string,
  rangeStart: Date,
  rangeEnd: Date
): Interval[] {
  const bounds = { start: rangeStart.getTime(), end: rangeEnd.getTime() };
  return exceptions
    .filter((e) => e.type === type && (e.professionalId === null || e.professionalId === professionalId))
    .map((e) => clipInterval({ start: e.startsAt.getTime(), end: e.endsAt.getTime() }, bounds))
    .filter((i): i is Interval => i !== null);
}

/**
 * Devuelve los horarios de inicio posibles (Date[]) para reservar el
 * servicio indicado con este profesional, dentro de [rangeStart, rangeEnd].
 */
export function getAvailableSlots(params: AvailabilityParams): Date[] {
  const {
    professionalId,
    rules,
    exceptions,
    existingBookings,
    serviceDurationMinutes,
    bufferMinutes = 0,
    rangeStart,
    rangeEnd,
    slotIntervalMinutes,
    minAdvanceHours = 0,
    maxAdvanceDays = 365,
    now = new Date(),
  } = params;

  const step = (slotIntervalMinutes ?? serviceDurationMinutes) * MIN_MS;
  const footprint = (serviceDurationMinutes + bufferMinutes) * MIN_MS;

  const base = ruleIntervalsInRange(rules, rangeStart, rangeEnd);
  const special = exceptionIntervals(exceptions, 'disponibilidad_especial', professionalId, rangeStart, rangeEnd);
  const blocks = exceptionIntervals(exceptions, 'bloqueo', professionalId, rangeStart, rangeEnd);

  const occupied = mergeIntervals(
    existingBookings.map((b) => ({ start: b.startsAt.getTime(), end: b.endsAt.getTime() + bufferMinutes * MIN_MS }))
  );

  const open = subtractIntervals(subtractIntervals(mergeIntervals([...base, ...special]), blocks), occupied);

  const earliest = now.getTime() + minAdvanceHours * 60 * MIN_MS;
  const latest = now.getTime() + maxAdvanceDays * DAY_MS;

  const slots: Date[] = [];
  for (const interval of open) {
    let candidate = interval.start;
    while (candidate + footprint <= interval.end) {
      if (candidate >= earliest && candidate <= latest) {
        slots.push(new Date(candidate));
      }
      candidate += step;
    }
  }

  return slots;
}
