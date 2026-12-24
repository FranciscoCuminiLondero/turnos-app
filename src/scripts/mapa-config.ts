// Configuración compartida de los mapas (Buscar y alta de negocio).
// Teselas: CARTO Positron sobre datos de OpenStreetMap, sin API key.
// Antes de lanzar, revisar sus condiciones de uso comercial (ver
// docs/MVP-PHASES.md, Fase 18).
import type { LatLngTuple } from 'leaflet';

export const TESELAS = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
export const ATRIBUCION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
export const CENTRO: LatLngTuple = [-32.9468, -60.6393]; // Rosario
