// Fechas de la agenda del panel (Fase 23). Una "fecha" es un día de
// calendario del negocio en formato YYYY-MM-DD, siempre en su zona horaria.
import { utcToZonedParts, zonedTimeToUtc } from './timezone';

const pad = (n: number) => String(n).padStart(2, '0');

/** Día de hoy en la zona horaria del negocio. */
export function hoyLocal(tz: string, ahora: Date = new Date()): string {
  const p = utcToZonedParts(ahora, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Día de calendario (en la zona del negocio) de un instante. */
export function fechaLocalDe(iso: string | Date, tz: string): string {
  const p = utcToZonedParts(new Date(iso), tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function esFechaValida(s: string | null | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const f = new Date(Date.UTC(y, m - 1, d));
  return f.getUTCFullYear() === y && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

export function sumarDias(fecha: string, n: number): string {
  const [y, m, d] = fecha.split('-').map(Number);
  const f = new Date(Date.UTC(y, m - 1, d + n));
  return `${f.getUTCFullYear()}-${pad(f.getUTCMonth() + 1)}-${pad(f.getUTCDate())}`;
}

/** Lunes de la semana de esa fecha. */
export function lunesDe(fecha: string): string {
  const [y, m, d] = fecha.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = domingo
  return sumarDias(fecha, dow === 0 ? -6 : 1 - dow);
}

/** Rango [desde, hasta) en UTC real que cubre `dias` días desde `fecha` a las 00:00 locales. */
export function rangoUtc(fecha: string, dias: number, tz: string): { desde: Date; hasta: Date } {
  const parte = (f: string) => {
    const [year, month, day] = f.split('-').map(Number);
    return zonedTimeToUtc({ year, month, day, hour: 0, minute: 0 }, tz);
  };
  return { desde: parte(fecha), hasta: parte(sumarDias(fecha, dias)) };
}

const fmt = (fecha: string, opciones: Intl.DateTimeFormatOptions) => {
  const [y, m, d] = fecha.split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', ...opciones }).format(new Date(Date.UTC(y, m - 1, d, 12)));
};

/** "jueves 24 de diciembre" */
export function etiquetaDia(fecha: string): string {
  return fmt(fecha, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
}

/** "jue 24" */
export function etiquetaDiaCorta(fecha: string): string {
  return fmt(fecha, { weekday: 'short', day: 'numeric' }).replace(/\.|,/g, '');
}

/** "22 – 28 dic" o "29 dic – 4 ene" */
export function etiquetaSemana(lunes: string): string {
  const domingo = sumarDias(lunes, 6);
  const mes = (f: string) => fmt(f, { month: 'short' }).replace('.', '');
  const dia = (f: string) => Number(f.slice(8));
  return mes(lunes) === mes(domingo)
    ? `${dia(lunes)} – ${dia(domingo)} ${mes(domingo)}`
    : `${dia(lunes)} ${mes(lunes)} – ${dia(domingo)} ${mes(domingo)}`;
}
