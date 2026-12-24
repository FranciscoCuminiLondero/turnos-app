// Formateo de fechas SIEMPRE con zona horaria explícita. En el servidor
// (Vercel corre en UTC) un toLocaleString() sin timeZone muestra la hora
// corrida 3 horas para Argentina — en emails, agenda e historial.

export const TZ_DEFAULT = 'America/Argentina/Buenos_Aires';

function partes(fecha: Date, tz: string, opciones: Intl.DateTimeFormatOptions) {
  const p = new Intl.DateTimeFormat('es-AR', { timeZone: tz, ...opciones }).formatToParts(fecha);
  return Object.fromEntries(p.map((x) => [x.type, x.value])) as Record<string, string>;
}

const limpiar = (s: string) => s.replace(/\.$/, '');

/** "jue 26 dic · 10:30" — listas, tarjetas, historial. */
export function fechaCorta(iso: string | Date, tz: string = TZ_DEFAULT): string {
  const f = new Date(iso);
  const d = partes(f, tz, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
  return `${limpiar(d.weekday)} ${d.day} ${limpiar(d.month)} · ${d.hour}:${d.minute}`;
}

/** "jue 26 dic" — sin hora. */
export function diaCorto(iso: string | Date, tz: string = TZ_DEFAULT): string {
  const d = partes(new Date(iso), tz, { weekday: 'short', day: 'numeric', month: 'short' });
  return `${limpiar(d.weekday)} ${d.day} ${limpiar(d.month)}`;
}

/** "jueves 26 de diciembre, 10:30" — emails y confirmaciones. */
export function fechaLarga(iso: string | Date, tz: string = TZ_DEFAULT): string {
  const f = new Date(iso);
  const fecha = new Intl.DateTimeFormat('es-AR', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' }).format(f);
  const hora = new Intl.DateTimeFormat('es-AR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(f);
  return `${fecha.replace(',', '')}, ${hora}`;
}

/** "26/12/2026" — vencimientos y fechas administrativas. */
export function fechaNumerica(iso: string | Date, tz: string = TZ_DEFAULT): string {
  return new Intl.DateTimeFormat('es-AR', { timeZone: tz, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));
}
