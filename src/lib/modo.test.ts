import { describe, expect, it } from 'vitest';
import { destinoSeguro } from './modo';

describe('destinoSeguro (redirección después de login/registro)', () => {
  it('acepta rutas internas', () => {
    expect(destinoSeguro('/raiz-spa/reservar?service=1')).toBe('/raiz-spa/reservar?service=1');
    expect(destinoSeguro('/historial')).toBe('/historial');
  });

  it('rechaza destinos que el navegador trata como otro sitio', () => {
    expect(destinoSeguro('//evil.com')).toBeNull();
    expect(destinoSeguro('/\\evil.com')).toBeNull();
    expect(destinoSeguro('https://evil.com')).toBeNull();
  });

  it('sin destino', () => {
    expect(destinoSeguro(undefined)).toBeNull();
    expect(destinoSeguro('')).toBeNull();
  });
});
