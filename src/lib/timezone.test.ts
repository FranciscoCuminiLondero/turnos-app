import { describe, it, expect } from 'vitest';
import { toFakeUtc, fromFakeUtc, zonedTimeToUtc, utcToZonedParts } from './timezone';

const TZ = 'America/Argentina/Buenos_Aires'; // UTC-3 todo el año, sin horario de verano

describe('timezone helpers', () => {
  it('utcToZonedParts: 12:00 UTC es 09:00 en Buenos Aires', () => {
    const parts = utcToZonedParts(new Date('2026-06-15T12:00:00Z'), TZ);
    expect(parts).toMatchObject({ year: 2026, month: 6, day: 15, hour: 9, minute: 0 });
  });

  it('zonedTimeToUtc es la inversa de utcToZonedParts', () => {
    const utc = zonedTimeToUtc({ year: 2026, month: 6, day: 15, hour: 9, minute: 0 }, TZ);
    expect(utc.toISOString()).toBe('2026-06-15T12:00:00.000Z');
  });

  it('toFakeUtc/fromFakeUtc son inversas entre sí', () => {
    const real = new Date('2026-06-15T12:00:00Z');
    const fake = toFakeUtc(real, TZ);
    expect(fake.getUTCHours()).toBe(9); // hora de pared en Bs. As.
    expect(fromFakeUtc(fake, TZ).toISOString()).toBe(real.toISOString());
  });

  it('un cruce de medianoche entre UTC y Bs. As. cambia el día calendario', () => {
    // 01:30 UTC es 22:30 del día anterior en Bs. As.
    const parts = utcToZonedParts(new Date('2026-06-15T01:30:00Z'), TZ);
    expect(parts).toMatchObject({ year: 2026, month: 6, day: 14, hour: 22, minute: 30 });
  });
});
