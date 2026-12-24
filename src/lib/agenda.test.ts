import { describe, expect, it } from 'vitest';
import { esFechaValida, etiquetaDia, etiquetaSemana, fechaLocalDe, hoyLocal, lunesDe, rangoUtc, sumarDias } from './agenda';

const AR = 'America/Argentina/Buenos_Aires';

describe('agenda: fechas del negocio', () => {
  it('hoy es el día local del negocio, no el del servidor', () => {
    // 02:00 UTC del 25 = 23:00 del 24 en Argentina
    expect(hoyLocal(AR, new Date('2026-12-25T02:00:00Z'))).toBe('2026-12-24');
  });

  it('rango de un día en UTC real', () => {
    const { desde, hasta } = rangoUtc('2026-12-24', 1, AR);
    expect(desde.toISOString()).toBe('2026-12-24T03:00:00.000Z');
    expect(hasta.toISOString()).toBe('2026-12-25T03:00:00.000Z');
  });

  it('un turno a las 23:30 locales cae en su día', () => {
    expect(fechaLocalDe('2026-12-25T02:30:00Z', AR)).toBe('2026-12-24');
  });

  it('lunes de la semana (domingo pertenece a la semana anterior)', () => {
    expect(lunesDe('2026-12-24')).toBe('2026-12-21');
    expect(lunesDe('2026-12-27')).toBe('2026-12-21');
    expect(lunesDe('2026-12-28')).toBe('2026-12-28');
  });

  it('sumar días cruza meses y años', () => {
    expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(sumarDias('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('valida fechas', () => {
    expect(esFechaValida('2026-02-30')).toBe(false);
    expect(esFechaValida('2026-12-24')).toBe(true);
    expect(esFechaValida('hoy')).toBe(false);
  });

  it('etiquetas', () => {
    expect(etiquetaDia('2026-12-24')).toBe('jueves 24 de diciembre');
    expect(etiquetaSemana('2026-12-21')).toBe('21 – 27 dic');
    expect(etiquetaSemana('2026-12-28')).toBe('28 dic – 3 ene');
  });
});
