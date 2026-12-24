import type { SupabaseClient } from '@supabase/supabase-js';

// Centro de Rosario: referencia por defecto cuando no tenemos la ubicación
// del usuario (solo para ordenar; sin ubicación real no mostramos distancias).
export const CENTRO_DEFAULT = { lat: -32.9468, lng: -60.6393 };

export interface Categoria {
  id: string;
  slug: string;
  name: string;
  icon: string;
}

export interface NegocioCard {
  id: string;
  name: string;
  slug: string;
  cover: string | null;
  lat: number;
  lng: number;
  featured: boolean;
  categoryId: string | null;
  rating: number | null;
  ratingCount: number;
}

export async function getCategorias(supabase: SupabaseClient): Promise<Categoria[]> {
  const { data } = await supabase.from('categories').select('id, slug, name, icon').order('sort_order');
  return data ?? [];
}

/** Negocios activos con ubicación, con su valoración. La RLS ya filtra los no activos. */
export async function getNegocios(supabase: SupabaseClient): Promise<NegocioCard[]> {
  const [{ data: negocios }, { data: ratings }] = await Promise.all([
    supabase
      .from('businesses')
      .select('id, name, slug, cover_image_url, latitude, longitude, is_featured, category_id')
      .eq('status', 'active')
      .not('latitude', 'is', null)
      .not('longitude', 'is', null),
    supabase.from('business_rating_summary').select('business_id, rating_avg, rating_count'),
  ]);

  const porNegocio = new Map((ratings ?? []).map((r) => [r.business_id as string, r]));

  return (negocios ?? []).map((b) => {
    const r = porNegocio.get(b.id);
    return {
      id: b.id,
      name: b.name,
      slug: b.slug,
      cover: b.cover_image_url,
      lat: b.latitude,
      lng: b.longitude,
      featured: b.is_featured,
      categoryId: b.category_id,
      rating: r ? Number(r.rating_avg) : null,
      ratingCount: r?.rating_count ?? 0,
    };
  });
}

export interface ProfesionalPublico {
  id: string;
  display_name: string;
  bio: string | null;
  photo_url: string | null;
  service_ids: string[];
}

/**
 * Profesionales activos de un negocio, visibles para cualquiera.
 * Se llega a ellos por los servicios del negocio (services y
 * professional_services son públicos) y no por business_memberships,
 * que a propósito no tiene lectura pública: consultarla como visitante
 * devuelve vacío y la página quedaba sin profesionales.
 */
export async function getProfesionalesPublicos(supabase: SupabaseClient, serviceIds: string[]): Promise<ProfesionalPublico[]> {
  if (serviceIds.length === 0) return [];
  const { data: links } = await supabase.from('professional_services').select('professional_id, service_id').in('service_id', serviceIds);
  const porProfesional = new Map<string, string[]>();
  for (const l of links ?? []) {
    porProfesional.set(l.professional_id, [...(porProfesional.get(l.professional_id) ?? []), l.service_id]);
  }
  if (porProfesional.size === 0) return [];
  const { data: profs } = await supabase
    .from('professional_profiles')
    .select('id, display_name, bio, photo_url')
    .in('id', [...porProfesional.keys()])
    .eq('is_active', true)
    .order('display_order', { ascending: true });
  return (profs ?? []).map((p) => ({ ...p, service_ids: porProfesional.get(p.id) ?? [] }));
}

export function distanciaKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatPrecio(monto: number | null, moneda: string | null = 'ARS'): string | null {
  if (monto == null) return null;
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: moneda || 'ARS',
    maximumFractionDigits: 0,
  }).format(monto);
}

export function formatRating(r: number): string {
  return r.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Ajusta el ancho pedido a Unsplash según dónde se muestra la foto. */
export function coverUrl(url: string | null, width: number): string | null {
  if (!url) return null;
  return url.includes('images.unsplash.com') ? url.replace(/([?&])w=\d+/, `$1w=${width}`) : url;
}
