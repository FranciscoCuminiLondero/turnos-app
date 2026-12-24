import { describe, it, expect } from 'vitest';
import { getAvailableSlots, type AvailabilityRule, type AvailabilityException, type ExistingBooking } from './availability';

// Usamos fechas fijas (no "hoy") para que los tests no dependan del día de
// la semana en que se corran. 2026-03-02 es lunes. Todo en "Z" (UTC):
// availability.ts trabaja solo con getters/setters UTC a propósito (ver
// comentario al inicio de availability.ts), así los tests no dependen del
// TZ de la máquina que los corre.
const LUNES = new Date('2026-03-02T00:00:00Z');
const MARTES = new Date('2026-03-03T00:00:00Z');
const PROFESIONAL = 'prof-1';
// "Ahora" fijo y anterior a las fechas de prueba: sin esto, los tests
// dependerían de la fecha real en que se corren (el filtro de anticipación
// mínima/máxima usa `now` por defecto = new Date()).
const AHORA = new Date('2026-02-20T00:00:00Z');

function at(day: Date, hh: number, mm = 0) {
  const d = new Date(day);
  d.setUTCHours(hh, mm, 0, 0);
  return d;
}

const reglaLunesManana: AvailabilityRule = {
  weekday: 1, // lunes
  startMinutes: 9 * 60,
  endMinutes: 13 * 60,
  isActive: true,
};

describe('getAvailableSlots', () => {
  it('genera turnos cada `serviceDurationMinutes` dentro de una regla simple', () => {
    const slots = getAvailableSlots({
      professionalId: PROFESIONAL,
      rules: [reglaLunesManana],
      exceptions: [],
      existingBookings: [],
      serviceDurationMinutes: 60,
      rangeStart: LUNES,
      rangeEnd: at(LUNES, 23, 59),
      now: AHORA,
    });

    expect(slots.map((s) => s.getUTCHours())).toEqual([9, 10, 11, 12]);
  });

  it('no genera turnos en un día sin reglas', () => {
    const slots = getAvailableSlots({
      professionalId: PROFESIONAL,
      rules: [reglaLunesManana],
      exceptions: [],
      existingBookings: [],
      serviceDurationMinutes: 60,
      rangeStart: MARTES,
      rangeEnd: at(MARTES, 23, 59),
    });

    expect(slots).toEqual([]);
  });

  it('descuenta el buffer del servicio: el último turno debe dejar lugar a la limpieza', () => {
    const slots = getAvailableSlots({
      professionalId: PROFESIONAL,
      rules: [reglaLunesManana], // 9 a 13
      exceptions: [],
      existingBookings: [],
      serviceDurationMinutes: 60,
      bufferMinutes: 15,
      rangeStart: LUNES,
      rangeEnd: at(LUNES, 23, 59),
      now: AHORA,
    });

    // El paso entre horarios ofrecidos sigue siendo cada 60min (la duración
    // del servicio), pero con 60+15=75min de "huella" el turno de las 12:00
    // ya no entra: terminaría a las 13:15, pasado el cierre de las 13:00.
    expect(slots).toHaveLength(3);
    expect(slots[0]).toEqual(at(LUNES, 9, 0));
    expect(slots[2]).toEqual(at(LUNES, 11, 0));
  });

  it('un bloqueo (availability_exceptions tipo bloqueo) saca esa franja', () => {
    const bloqueo: AvailabilityException = {
      professionalId: PROFESIONAL,
      type: 'bloqueo',
      startsAt: at(LUNES, 10, 0),
      endsAt: at(LUNES, 11, 0),
    };

    const slots = getAvailableSlots({
      professionalId: PROFESIONAL,
      rules: [reglaLunesManana],
      exceptions: [bloqueo],
      existingBookings: [],
      serviceDurationMinutes: 60,
      rangeStart: LUNES,
      rangeEnd: at(LUNES, 23, 59),
      now: AHORA,
    });

    expect(slots.map((s) => s.getUTCHours())).toEqual([9, 11, 12]);
  });

  it('un bloqueo a nivel negocio (professionalId null) también aplica', () => {
    const bloqueoNegocio: AvailabilityException = {
      professionalId: null,
      type: 'bloqueo',
      startsAt: at(LUNES, 9, 0),
      endsAt: at(LUNES, 13, 0),
    };

    const slots = getAvailableSlots({
      professionalId: PROFESIONAL,
      rules: [reglaLunesManana],
      exceptions: [bloqueoNegocio],
      existingBookings: [],
      serviceDurationMinutes: 60,
      rangeStart: LUNES,
      rangeEnd: at(LUNES, 23, 59),
      now: AHORA,
    });

    expect(slots).toEqual([]);
  });

  it('disponibilidad_especial agrega horario fuera de las reglas normales', () => {
    const extra: AvailabilityException = {
      professionalId: PROFESIONAL,
      type: 'disponibilidad_especial',
      startsAt: at(LUNES, 18, 0),
      endsAt: at(LUNES, 19, 0),
    };

    const slots = getAvailableSlots({
      professionalId: PROFESIONAL,
      rules: [reglaLunesManana],
      exceptions: [extra],
      existingBookings: [],
      serviceDurationMinutes: 60,
      rangeStart: LUNES,
      rangeEnd: at(LUNES, 23, 59),
      now: AHORA,
    });

    expect(slots.map((s) => s.getUTCHours())).toEqual([9, 10, 11, 12, 18]);
  });

  it('no ofrece un horario que choca con un turno confirmado existente', () => {
    const turnoExistente: ExistingBooking = {
      startsAt: at(LUNES, 10, 0),
      endsAt: at(LUNES, 11, 0),
    };

    const slots = getAvailableSlots({
      professionalId: PROFESIONAL,
      rules: [reglaLunesManana],
      exceptions: [],
      existingBookings: [turnoExistente],
      serviceDurationMinutes: 60,
      rangeStart: LUNES,
      rangeEnd: at(LUNES, 23, 59),
      now: AHORA,
    });

    expect(slots.map((s) => s.getUTCHours())).toEqual([9, 11, 12]);
  });

  it('respeta la anticipación mínima (min_advance_hours)', () => {
    const slots = getAvailableSlots({
      professionalId: PROFESIONAL,
      rules: [reglaLunesManana],
      exceptions: [],
      existingBookings: [],
      serviceDurationMinutes: 60,
      rangeStart: LUNES,
      rangeEnd: at(LUNES, 23, 59),
      now: at(LUNES, 8, 0),
      minAdvanceHours: 3,
    });

    // Antes de las 11 no se puede reservar (8:00 + 3hs de anticipación).
    expect(slots.map((s) => s.getUTCHours())).toEqual([11, 12]);
  });

  it('respeta la anticipación máxima (max_advance_days)', () => {
    const slots = getAvailableSlots({
      professionalId: PROFESIONAL,
      rules: [reglaLunesManana],
      exceptions: [],
      existingBookings: [],
      serviceDurationMinutes: 60,
      rangeStart: LUNES,
      rangeEnd: at(LUNES, 23, 59),
      now: new Date('2026-02-01T00:00:00Z'),
      maxAdvanceDays: 7, // el lunes de prueba está a ~4 semanas, mucho más que 7 días
    });

    expect(slots).toEqual([]);
  });

  it('servicios de distinta duración generan distinta cantidad de turnos en la misma franja', () => {
    const cortos = getAvailableSlots({
      professionalId: PROFESIONAL,
      rules: [reglaLunesManana],
      exceptions: [],
      existingBookings: [],
      serviceDurationMinutes: 30,
      rangeStart: LUNES,
      rangeEnd: at(LUNES, 23, 59),
      now: AHORA,
    });

    const largos = getAvailableSlots({
      professionalId: PROFESIONAL,
      rules: [reglaLunesManana],
      exceptions: [],
      existingBookings: [],
      serviceDurationMinutes: 120,
      rangeStart: LUNES,
      rangeEnd: at(LUNES, 23, 59),
      now: AHORA,
    });

    expect(cortos).toHaveLength(8); // 9:00 a 12:30 cada 30min
    expect(largos).toHaveLength(2); // 9:00 y 11:00 (13:00 no entra: terminaría a las 15)
  });
});
