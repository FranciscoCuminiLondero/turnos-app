import { describe, expect, it } from 'vitest';
import { diaCorto, fechaCorta, fechaLarga, fechaNumerica } from './fechas';

// 2026-12-26 13:30 UTC = sábado 26/12 10:30 en Argentina (UTC-3).
const ISO = '2026-12-26T13:30:00Z';

describe('fechas con zona horaria explícita', () => {
  it('fechaCorta usa la hora de Argentina, no la del servidor', () => {
    expect(fechaCorta(ISO)).toBe('sáb 26 dic · 10:30');
  });

  it('cruza de día correctamente', () => {
    // 02:00 UTC del 27 = 23:00 del 26 en Argentina
    expect(diaCorto('2026-12-27T02:00:00Z')).toBe('sáb 26 dic');
  });

  it('fechaLarga para emails', () => {
    expect(fechaLarga(ISO)).toBe('sábado 26 de diciembre, 10:30');
  });

  it('fechaNumerica', () => {
    expect(fechaNumerica(ISO)).toBe('26/12/2026');
  });

  it('respeta otra zona horaria si el negocio la tiene', () => {
    expect(fechaCorta(ISO, 'Europe/Madrid')).toBe('sáb 26 dic · 14:30');
  });
});
