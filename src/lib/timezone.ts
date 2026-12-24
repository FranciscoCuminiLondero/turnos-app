// Conversión entre un instante real (UTC) y la hora "de pared" de un huso
// horario IANA (ej. businesses.timezone), usando solo Intl.DateTimeFormat
// (sin dependencias externas). Necesario porque el servidor (Vercel) puede
// correr en UTC aunque el negocio opere en otro huso — ver nota al inicio
// de src/server/domain/availability.ts.
export interface WallClockParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second?: number;
}

export function utcToZonedParts(date: Date, timeZone: string): Required<WallClockParts> {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = Object.fromEntries(dtf.formatToParts(date).map((p) => [p.type, p.value])) as Record<string, string>;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour === '24' ? '0' : parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** Instante UTC real que corresponde a esta hora de pared en `timeZone`. */
export function zonedTimeToUtc(parts: WallClockParts, timeZone: string): Date {
  const wantedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second ?? 0);
  let guess = new Date(wantedAsUtc);

  // Dos iteraciones alcanzan incluso en el borde de un cambio de horario de
  // verano (no aplica a Argentina hoy, pero mantiene la función correcta en
  // general sin costo extra).
  for (let i = 0; i < 2; i++) {
    const zoned = utcToZonedParts(guess, timeZone);
    const zonedAsUtc = Date.UTC(zoned.year, zoned.month - 1, zoned.day, zoned.hour, zoned.minute, zoned.second);
    guess = new Date(guess.getTime() + (wantedAsUtc - zonedAsUtc));
  }

  return guess;
}

/**
 * Convierte un instante real a un Date "UTC disfrazado": sus getters UTC
 * (getUTCDay, getUTCHours, etc.) devuelven la hora de pared en `timeZone`.
 * Es el formato que espera src/server/domain/availability.ts.
 */
export function toFakeUtc(date: Date, timeZone: string): Date {
  const p = utcToZonedParts(date, timeZone);
  return new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second));
}

/** Inversa de toFakeUtc: de un Date "disfrazado" (hora de pared) al instante real. */
export function fromFakeUtc(fakeUtc: Date, timeZone: string): Date {
  return zonedTimeToUtc(
    {
      year: fakeUtc.getUTCFullYear(),
      month: fakeUtc.getUTCMonth() + 1,
      day: fakeUtc.getUTCDate(),
      hour: fakeUtc.getUTCHours(),
      minute: fakeUtc.getUTCMinutes(),
      second: fakeUtc.getUTCSeconds(),
    },
    timeZone
  );
}
