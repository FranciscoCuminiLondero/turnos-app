// Mapa de /buscar: pines por negocio + hoja inferior con la lista.
// Contrato con el HTML de buscar.astro:
//   #mapa                 contenedor del mapa
//   #datos-mapa           <script type="application/json"> con los negocios
//   #hoja                 hoja inferior (data-estado: abierta | media | oculta)
//   [data-hoja-asa]       zona para arrastrar / tocar la hoja
//   #seleccion            tarjeta flotante del negocio tocado en el mapa
//   a[data-slug]          ítems de la lista (se clonan en #seleccion)

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

type Punto = { slug: string; name: string; lat: number; lng: number; rating: string | null };
type Estado = 'abierta' | 'media' | 'oculta';

// Teselas: CARTO Positron (datos de OpenStreetMap), claras y sin ruido
// visual. Sin API key. Ver docs/MVP-PHASES.md Fase 18 sobre su uso en
// producción.
const TESELAS = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
const ATRIBUCION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
const CENTRO: L.LatLngTuple = [-32.9468, -60.6393];

export function iniciarMapa() {
  const contenedor = document.getElementById('mapa');
  const datos = document.getElementById('datos-mapa');
  const hoja = document.getElementById('hoja');
  const seleccion = document.getElementById('seleccion');
  if (!contenedor || !datos || !hoja || !seleccion) return;

  const puntos: Punto[] = JSON.parse(datos.textContent || '[]');

  const mapa = L.map(contenedor, { zoomControl: false, attributionControl: true }).setView(CENTRO, 13);
  L.tileLayer(TESELAS, { attribution: ATRIBUCION, subdomains: 'abcd', maxZoom: 19 }).addTo(mapa);
  mapa.attributionControl.setPrefix(false);

  // --- Hoja inferior --------------------------------------------------------
  const setEstado = (e: Estado) => {
    hoja.dataset.estado = e;
    if (e !== 'oculta') ocultarSeleccion();
  };

  const asa = hoja.querySelector<HTMLElement>('[data-hoja-asa]');
  let inicioY: number | null = null;
  let movido = false;
  asa?.addEventListener('pointerdown', (ev) => {
    inicioY = ev.clientY;
    movido = false;
    asa.setPointerCapture(ev.pointerId);
  });
  asa?.addEventListener('pointermove', (ev) => {
    if (inicioY !== null && Math.abs(ev.clientY - inicioY) > 8) movido = true;
  });
  asa?.addEventListener('pointerup', (ev) => {
    if (inicioY === null) return;
    const dy = ev.clientY - inicioY;
    inicioY = null;
    const actual = (hoja.dataset.estado as Estado) || 'media';
    const orden: Estado[] = ['oculta', 'media', 'abierta'];
    const i = orden.indexOf(actual);
    if (!movido) {
      // Tocar el asa alterna entre media y abierta.
      setEstado(actual === 'abierta' ? 'media' : 'abierta');
    } else if (dy < -30) {
      setEstado(orden[Math.min(i + 1, 2)]);
    } else if (dy > 30) {
      setEstado(orden[Math.max(i - 1, 0)]);
    }
  });

  // Teclado (Enter/Espacio sobre el botón): click con detail 0. Los toques
  // y el mouse ya los resuelve pointerup.
  asa?.addEventListener('click', (ev) => {
    if (ev.detail === 0) setEstado(hoja.dataset.estado === 'abierta' ? 'media' : 'abierta');
  });

  // --- Tarjeta del negocio tocado -------------------------------------------
  const marcadores: { punto: Punto; marcador: L.Marker }[] = [];
  let pinActivo: { el: HTMLElement; marcador: L.Marker } | null = null;
  function ocultarSeleccion() {
    seleccion!.classList.add('hidden');
    seleccion!.replaceChildren();
    if (pinActivo) {
      pinActivo.el.classList.remove('activo');
      pinActivo.marcador.setZIndexOffset(0);
      pinActivo = null;
      actualizarPines();
    }
  }
  function mostrarSeleccion(p: Punto, el: HTMLElement, marcador: L.Marker) {
    const item = hoja!.querySelector<HTMLElement>(`a[data-slug="${CSS.escape(p.slug)}"]`);
    if (!item) return;
    if (pinActivo) {
      pinActivo.el.classList.remove('activo');
      pinActivo.marcador.setZIndexOffset(0);
    }
    pinActivo = { el, marcador };
    el.classList.add('activo');
    marcador.setZIndexOffset(1000);
    actualizarPines();
    const copia = item.cloneNode(true) as HTMLElement;
    seleccion!.replaceChildren(copia);
    seleccion!.classList.remove('hidden');
    hoja!.dataset.estado = 'oculta';
  }

  mapa.on('click', () => {
    if (!seleccion.classList.contains('hidden')) {
      ocultarSeleccion();
      setEstado('media');
    }
  });
  mapa.on('dragstart', () => {
    if (hoja.dataset.estado === 'abierta') setEstado('media');
  });

  // --- Pines ------------------------------------------------------------------
  const limites = L.latLngBounds([]);
  for (const p of puntos) {
    // Cada pin trae la burbuja (con puntaje) y el punto; actualizarPines()
    // decide cuál se ve según si la burbuja entra sin pisar a otra.
    const icono = L.divIcon({
      className: `pin-negocio${p.rating ? '' : ' como-punto'}`,
      html:
        (p.rating
          ? `<span class="pin-burbuja"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1Z"/></svg>${p.rating}</span>`
          : '') + `<span class="pin-punto"></span>`,
      // Tamaño 0: el contenido se posiciona por CSS (.pin-negocio en global.css).
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    const marcador = L.marker([p.lat, p.lng], { icon: icono, title: p.name, keyboard: true }).addTo(mapa);
    marcador.on('click', (ev) => {
      L.DomEvent.stopPropagation(ev);
      const el = marcador.getElement();
      if (el) mostrarSeleccion(p, el, marcador);
    });
    marcadores.push({ punto: p, marcador });
    limites.extend([p.lat, p.lng]);
  }

  // Burbujas sin superposición: de mayor a menor puntaje, cada una se
  // muestra si no pisa a una ya ubicada; si no, queda como punto.
  function actualizarPines() {
    const ocupados: { x1: number; y1: number; x2: number; y2: number }[] = [];
    const puntaje = (r: string | null) => Number((r ?? '0').replace(',', '.'));
    // El pin activo va primero (siempre burbuja); después, de mayor a menor puntaje.
    const orden = [...marcadores].sort((a, b) => {
      const activoA = a.marcador === pinActivo?.marcador ? 1 : 0;
      const activoB = b.marcador === pinActivo?.marcador ? 1 : 0;
      return activoB - activoA || puntaje(b.punto.rating) - puntaje(a.punto.rating);
    });
    for (const { punto, marcador } of orden) {
      const el = marcador.getElement();
      if (!el || !punto.rating) continue;
      const { x, y } = mapa.latLngToContainerPoint([punto.lat, punto.lng]);
      const caja = { x1: x - 30, y1: y - 34, x2: x + 30, y2: y };
      const esActivo = marcador === pinActivo?.marcador;
      const pisa = !esActivo && ocupados.some((o) => caja.x1 < o.x2 && caja.x2 > o.x1 && caja.y1 < o.y2 && caja.y2 > o.y1);
      el.classList.toggle('como-punto', pisa);
      if (!pisa) ocupados.push(caja);
    }
  }
  mapa.on('zoomend moveend', actualizarPines);

  // Encuadre: todos los resultados, dejando lugar a la hoja de abajo.
  const encuadrar = () => {
    if (limites.isValid()) {
      mapa.fitBounds(limites, {
        paddingTopLeft: [40, 110],
        paddingBottomRight: [40, Math.round(window.innerHeight * 0.45)],
        maxZoom: 15,
      });
    }
  };
  encuadrar();
  actualizarPines();

  // --- Ubicación del usuario (la provee scripts/ubicacion.ts) ---------------
  let puntoUsuario: L.CircleMarker | null = null;
  document.addEventListener('tt:ubicacion', (ev) => {
    const { lat, lng } = (ev as CustomEvent<{ lat: number; lng: number }>).detail;
    const ll: L.LatLngTuple = [lat, lng];
    if (!puntoUsuario) {
      puntoUsuario = L.circleMarker(ll, { radius: 7, color: '#fff', weight: 3, fillColor: '#2f6fed', fillOpacity: 1 }).addTo(mapa);
    } else {
      puntoUsuario.setLatLng(ll);
    }
    // Solo centramos en el usuario si está en la zona de los negocios.
    if (limites.isValid() && limites.pad(0.5).contains(ll)) {
      mapa.setView(ll, Math.max(mapa.getZoom(), 14));
    }
  });
}
