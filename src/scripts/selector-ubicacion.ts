// Selector de ubicación del alta de negocio: tocar el mapa (o "Usar mi
// ubicación") deja un pin arrastrable y completa los campos ocultos.
// Contrato con el HTML:
//   #mapa-ubicacion            contenedor del mapa
//   input[name=latitude|longitude]  campos ocultos
//   [data-usar-ubicacion]      botón opcional
//   [data-ubicacion-ayuda]     texto que cambia cuando hay pin
//   form[data-requiere-ubicacion]  no se envía sin pin

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ATRIBUCION, CENTRO, TESELAS, TESELAS_SON_OSM } from './mapa-config';

export function iniciarSelectorUbicacion() {
  const contenedor = document.getElementById('mapa-ubicacion');
  const lat = document.querySelector<HTMLInputElement>('input[name="latitude"]');
  const lng = document.querySelector<HTMLInputElement>('input[name="longitude"]');
  const ayuda = document.querySelector<HTMLElement>('[data-ubicacion-ayuda]');
  if (!contenedor || !lat || !lng) return;

  const mapa = L.map(contenedor, { zoomControl: true, attributionControl: true }).setView(CENTRO, 13);
  L.tileLayer(TESELAS, { attribution: ATRIBUCION, maxZoom: 19 }).addTo(mapa);
  if (TESELAS_SON_OSM) contenedor.classList.add('mapa-suave');
  mapa.attributionControl.setPrefix(false);

  // "como-punto": así la regla del mapa de Buscar muestra el punto (no burbuja).
  const icono = L.divIcon({ className: 'pin-negocio como-punto', html: '<span class="pin-punto pin-punto-grande"></span>', iconSize: [0, 0], iconAnchor: [0, 0] });
  let pin: L.Marker | null = null;

  const fijar = (ll: L.LatLng, centrar = false) => {
    lat.value = ll.lat.toFixed(6);
    lng.value = ll.lng.toFixed(6);
    if (!pin) {
      pin = L.marker(ll, { icon: icono, draggable: true }).addTo(mapa);
      pin.on('dragend', () => fijar(pin!.getLatLng()));
    } else {
      pin.setLatLng(ll);
    }
    if (centrar) mapa.setView(ll, 17);
    if (ayuda) ayuda.textContent = 'Listo. Podés arrastrar el punto para ajustarlo.';
    contenedor.classList.remove('ring-2', 'ring-sello');
  };

  // Si vuelve con error, se conserva lo que ya había marcado.
  if (lat.value && lng.value) fijar(L.latLng(Number(lat.value), Number(lng.value)), true);

  mapa.on('click', (ev) => fijar(ev.latlng));

  document.querySelector('[data-usar-ubicacion]')?.addEventListener('click', () => {
    navigator.geolocation?.getCurrentPosition(
      (p) => fijar(L.latLng(p.coords.latitude, p.coords.longitude), true),
      () => {
        if (ayuda) ayuda.textContent = 'No pudimos obtener tu ubicación. Tocá el mapa donde está el negocio.';
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });

  document.querySelector<HTMLFormElement>('form[data-requiere-ubicacion]')?.addEventListener('submit', (ev) => {
    if (!lat.value || !lng.value) {
      ev.preventDefault();
      if (ayuda) ayuda.textContent = 'Marcá en el mapa dónde está el negocio.';
      contenedor.classList.add('ring-2', 'ring-sello');
      contenedor.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });
}
