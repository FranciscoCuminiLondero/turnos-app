// Configuración compartida de los mapas (Buscar y alta de negocio).
//
// Por defecto: teselas estándar de OpenStreetMap (sin API key). Sirven
// para arrancar, pero su política de uso no admite tráfico alto: antes de
// crecer, pasar a un proveedor con plan gratuito con key (por ejemplo
// MapTiler) cargando en Vercel:
//   PUBLIC_MAPA_TESELAS   = https://api.maptiler.com/maps/dataviz/{z}/{x}/{y}.png?key=TU_KEY
//   PUBLIC_MAPA_ATRIBUCION = &copy; MapTiler &copy; OpenStreetMap contributors
// (CARTO, que se usaba antes, ahora exige API key: el mapa salía con marca
// de agua "API KEY REQUIRED".)
import type { LatLngTuple } from 'leaflet';

export const TESELAS: string = import.meta.env.PUBLIC_MAPA_TESELAS || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const ATRIBUCION: string =
  import.meta.env.PUBLIC_MAPA_ATRIBUCION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
export const CENTRO: LatLngTuple = [-32.9468, -60.6393]; // Rosario

/** Las teselas de OSM son muy coloridas: se aclaran por CSS (ver .mapa-suave). */
export const TESELAS_SON_OSM = !import.meta.env.PUBLIC_MAPA_TESELAS;
