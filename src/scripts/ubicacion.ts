// Ubicación del usuario para "Cerca tuyo" y distancias en las cards.
// - Nunca pide permiso sola al cargar: solo si ya estaba concedido, o
//   cuando el usuario toca "Usar mi ubicación".
// - La última posición se guarda en localStorage (si está disponible)
//   para no volver a preguntar en cada visita.
// - Contrato con el HTML:
//   [data-lat][data-lng]        elemento de un negocio
//   [data-distancia]            dentro del anterior, donde va "1,2 km"
//   [data-ordenar-por-distancia] contenedor cuyos hijos se reordenan
//   [data-ubicacion-label]      texto de la ubicación en el encabezado
//   [data-ubicacion-boton]      botón para compartir ubicación

type Pos = { lat: number; lng: number };
const CLAVE = 'tt-ubicacion';

function leerGuardada(): Pos | null {
  try {
    const raw = localStorage.getItem(CLAVE);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return typeof p?.lat === 'number' && typeof p?.lng === 'number' ? p : null;
  } catch {
    return null;
  }
}

function guardar(p: Pos) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(p));
  } catch {
    /* sin storage: no pasa nada, se vuelve a pedir la próxima vez */
  }
}

function distanciaKm(a: Pos, b: Pos) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function formatear(km: number) {
  if (km < 1) return `${Math.max(100, Math.round((km * 1000) / 100) * 100)} m`;
  return `${km.toLocaleString('es-AR', { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;
}

function aplicar(pos: Pos) {
  document.querySelectorAll<HTMLElement>('[data-lat][data-lng]').forEach((el) => {
    const km = distanciaKm(pos, { lat: Number(el.dataset.lat), lng: Number(el.dataset.lng) });
    el.dataset.km = String(km);
    const span = el.querySelector<HTMLElement>('[data-distancia]');
    if (span) {
      span.textContent = formatear(km);
      span.classList.remove('hidden');
    }
  });

  document.querySelectorAll<HTMLElement>('[data-ordenar-por-distancia]').forEach((lista) => {
    const hijos = Array.from(lista.children) as HTMLElement[];
    const km = (h: HTMLElement) => Number((h.matches('[data-km]') ? h : h.querySelector<HTMLElement>('[data-km]'))?.dataset.km ?? Infinity);
    hijos.sort((a, b) => km(a) - km(b)).forEach((h) => lista.appendChild(h));
  });

  document.querySelectorAll<HTMLElement>('[data-ubicacion-label]').forEach((el) => (el.textContent = 'Cerca de vos'));
  document.querySelectorAll<HTMLElement>('[data-ubicacion-boton]').forEach((el) => el.classList.add('hidden'));
  document.dispatchEvent(new CustomEvent('tt:ubicacion', { detail: pos }));
}

function pedir() {
  if (!('geolocation' in navigator)) return;
  navigator.geolocation.getCurrentPosition(
    (p) => {
      const pos = { lat: p.coords.latitude, lng: p.coords.longitude };
      guardar(pos);
      aplicar(pos);
    },
    () => {
      /* rechazado o sin señal: seguimos sin distancias */
    },
    { enableHighAccuracy: false, timeout: 8000, maximumAge: 10 * 60 * 1000 }
  );
}

export function iniciarUbicacion() {
  const guardada = leerGuardada();
  if (guardada) aplicar(guardada);

  document.querySelectorAll<HTMLElement>('[data-ubicacion-boton]').forEach((b) => b.addEventListener('click', pedir));

  // Si el permiso ya estaba concedido, refrescamos sin preguntar.
  navigator.permissions
    ?.query({ name: 'geolocation' as PermissionName })
    .then((estado) => {
      if (estado.state === 'granted') pedir();
    })
    .catch(() => {});
}
