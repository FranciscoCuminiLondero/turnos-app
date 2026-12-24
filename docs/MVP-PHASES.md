# Fases de desarrollo del MVP — Tu Turno

*Última actualización: 2026-12-24*

Con `PRODUCT.md`, `PRD.md`, `USER-FLOWS.md`, `DOMAIN-MODEL.md`, `BUSINESS-MODEL.md`, `ARCHITECTURE.md`, `SECURITY.md` y `UX-UI.md` cerrados, este documento define **cómo se construye** el MVP: en qué orden, qué incluye cada fase, cómo se prueba y cuándo se considera terminada.

## Flujo de trabajo (se repite en cada fase)

1. Rama nueva desde `main`: `feat/<nombre-de-la-fase>` (ej. `feat/auth-clientes`).
2. Desarrollo de la fase completa dentro de esa rama.
3. **Testing de la fase** (ver criterios de cada una más abajo) — no se avanza a la siguiente fase con tests rotos o criterios sin cumplir.
4. Si todo sale bien: commit(s) descriptivos, luego merge de la rama a `main` (PR o merge directo, como prefieras — pero siempre vía rama, nunca commiteando directo a `main`).
5. Si algo falla: se arregla dentro de la misma rama antes de mergear. No se mergea una fase a medias.
6. Recién ahí se arranca la rama de la fase siguiente.

Cada fase deja `main` en un estado funcional y deployable (aunque incompleto respecto del producto final) — nunca en un estado roto.

## Fase 0 — Esqueleto del proyecto

**Rama:** `feat/esqueleto-proyecto`

**Objetivo:** dejar correr el proyecto localmente con Supabase conectado y la identidad visual de `UX-UI.md` aplicada a nivel de estilos globales, sin pantallas funcionales todavía.

**Incluye:**
- Cliente de Supabase (`src/lib/supabase/`): cliente de browser y cliente de servidor (service role solo en server, nunca expuesto al cliente).
- Variables de entorno (`.env` local + documentadas, nunca commiteadas).
- Aplicación de la paleta/tipografía (Oswald, Courier Prime, PT Sans) y tokens de `UX-UI.md` como estilos base de Tailwind (colores `papel`/`tinta`/`sello`/`carbonico`/`kraft` como variables de tema).
- Layout base compartido (`src/layouts/`) con los componentes distintivos reutilizables: ficha circular, perforado, sello.
- Estructura de carpetas de `ARCHITECTURE.md` (`src/pages`, `src/lib`, `src/server/domain`, `src/server/notifications`, `supabase/migrations`).

**Testing de la fase:**
- `astro dev --background` levanta sin errores.
- Una página de prueba (`/dev/estilos`, se borra después) muestra los componentes base (ficha, botón sello, perforado) para verificar visualmente que coinciden con el canvas de diseño aprobado.
- Conexión a Supabase verificada con una query simple desde el server.

**Criterio de cierre:** el esqueleto corre, se ve como el diseño aprobado, y no hay credenciales ni secretos commiteados.

## Fase 1 — Autenticación de clientes y profesionales

**Rama:** `feat/auth`

**Objetivo:** cualquier persona (cliente final o staff de un negocio) puede registrarse e iniciar sesión. Es la base de todo lo demás, ya que el cliente requiere cuenta (decisión ya resuelta en `MVP-OPEN-DECISIONS.md`).

**Incluye:**
- Registro e inicio de sesión con Supabase Auth (email + contraseña).
- Trigger `handle_new_user` ya existe en el schema — verificar que crea la fila en `profiles` correctamente.
- Recuperación de contraseña.
- Middleware de sesión (rutas protegidas vs. públicas).
- Perfil mínimo del usuario (nombre, email).

**No incluye todavía:** roles de negocio (`business_memberships`) — eso se resuelve en la fase siguiente, ya que recién ahí existen negocios.

**Testing de la fase:**
- Registro, login, logout y recuperación de contraseña probados manualmente de punta a punta.
- Intentar acceder a una ruta protegida sin sesión redirige a login.
- RLS de `profiles`: un usuario no puede leer/editar el perfil de otro (probado con dos usuarios de prueba).

**Criterio de cierre:** un usuario nuevo se puede registrar, cerrar el navegador, volver y seguir logueado (o volver a loguearse), sin intervención manual en la base.

## Fase 2 — Alta de negocio y rol de administrador

**Rama:** `feat/alta-negocio`

**Objetivo:** un usuario logueado puede crear su negocio y queda como `owner`.

**Incluye:**
- Formulario de alta de negocio (nombre, slug único, rubro, zona horaria).
- Creación atómica de `business` + `business_membership` (role `owner`) en una sola transacción.
- Validación de slug único y disponible (chequeo en tiempo real mientras se escribe).
- Redirección al panel admin (`/admin/{business}`) vacío tras el alta.

**Testing de la fase:**
- Crear un negocio deja al usuario como `owner` y puede entrar a su panel.
- Dos negocios no pueden tener el mismo slug.
- RLS: un usuario sin membresía en un negocio no puede ver ni editar nada de `/admin/{otro-negocio}` (probado intentando acceder directo por URL).

**Criterio de cierre:** alta de negocio de punta a punta, con aislamiento multi-tenant verificado.

## Fase 3 — Profesionales, servicios e invitaciones

**Rama:** `feat/profesionales-servicios`

**Objetivo:** el admin puede armar la oferta real del negocio: a quién atiende y qué servicios ofrece.

**Incluye:**
- ABM de servicios (nombre, duración, buffer, precio).
- Alta de profesionales por invitación (token hasheado, expira a los 7 días, email con Resend).
- Aceptación de invitación (el invitado, logueado o no, termina con una `business_membership` role `professional` + `professional_profile`).
- Configuración por profesional: autonomía (`has_autonomy`), anticipación mínima/máxima, ventana de cancelación.
- Asignación de servicios a profesionales (N:M).
- Conteo de profesionales activos + invitaciones pendientes vs. límite del plan (sin pagos todavía — por ahora el límite es solo informativo, se bloquea de verdad en la fase de suscripciones).

**Testing de la fase:**
- Invitación enviada, aceptada, y el profesional termina con los permisos correctos.
- Un profesional sin autonomía no puede editar su disponibilidad ni cancelar turnos (se verifica en la fase 6, pero el flag ya debe estar funcionando a nivel de datos/RLS acá).
- Servicio sin profesional asignado no debería poder reservarse (validación para la fase 5).

**Criterio de cierre:** un negocio de prueba queda con servicios y al menos dos profesionales reales, uno con autonomía y otro sin.

## Fase 4 — Disponibilidad y bloqueos

**Rama:** `feat/disponibilidad`

**Objetivo:** cada profesional tiene horarios reales en los que puede atender, y el negocio/profesional puede bloquear franjas puntuales.

**Incluye:**
- Reglas recurrentes de disponibilidad (`availability_rules`) por profesional.
- Excepciones puntuales (`availability_exceptions`): bloqueo de un día/franja, a nivel negocio completo o de un profesional.
- Rechazo de un bloqueo si colisiona con turnos confirmados existentes (decisión #5), listando los turnos en conflicto.
- Cálculo de horarios disponibles a partir de reglas + excepciones + duración del servicio + buffer — esta lógica vive en `src/server/domain/` (sin imports de Astro/Supabase, testeable con Vitest de forma aislada).

**Testing de la fase:**
- Tests unitarios (Vitest) de la función de cálculo de disponibilidad: casos con reglas simples, con excepciones, con servicios de distinta duración.
- Intentar bloquear una franja con un turno confirmado adentro: debe rechazarse y listar el conflicto.
- Un profesional sin autonomía no puede crear sus propios bloqueos (ve la sección en modo lectura).

**Criterio de cierre:** dado un profesional con reglas y bloqueos cargados, la función de disponibilidad devuelve exactamente los horarios esperados — verificado con casos de test, no a ojo.

## Fase 5 — Flujo de reserva público (el corazón del producto)

**Rama:** `feat/flujo-reserva`

**Objetivo:** un cliente puede entrar a `/{slug}`, reservar un turno de punta a punta y recibir su ficha.

**Incluye:**
- Página pública del negocio (servicios, profesionales, contacto — según `UX-UI.md`).
- Los 4 pasos del flujo de reserva, incluyendo login/registro inline en el paso 4.
- Asignación "cualquier profesional disponible" con reparto equilibrado de carga, transaccional, con reintento ante colisión (algoritmo descrito en `ARCHITECTURE.md`).
- **El exclusion constraint de `bookings` es la garantía real de no-superposición** — se prueba con inserts concurrentes reales, no solo con la UI.
- Snapshot de datos del cliente/servicio en la reserva (para que cambios posteriores no rompan el historial).
- Pantalla final con el número de ficha (la confirmación "es" el ticket, no un modal genérico).

**Testing de la fase:**
- Test de integración contra Supabase local: dos inserts concurrentes para el mismo profesional y horario — uno debe ganar, el otro debe fallar limpio (o reintentar con otro profesional si era "cualquier profesional disponible").
- E2E con Playwright: flujo completo desde `/{slug}` hasta la ficha final, incluyendo registro de un cliente nuevo.
- Un cliente no puede reservar fuera de la ventana de anticipación mínima/máxima del profesional.

**Criterio de cierre:** 100 reservas simultáneas de prueba contra el mismo horario producen exactamente 1 turno confirmado y 99 rechazos/reasignaciones limpias, sin turnos duplicados ni datos corruptos.

## Fase 6 — Panel profesional y gestión de turnos

**Rama:** `feat/panel-profesional`

**Objetivo:** el profesional puede ver y gestionar su propia agenda; el admin puede ver y gestionar la agenda completa.

**Incluye:**
- Panel profesional (`/pro`): mi agenda, mis turnos, mi disponibilidad (condicionada a autonomía), mi perfil.
- Panel admin: calendario diario/semanal con todos los profesionales, gestión de clientes.
- Marcar turno completado/ausente (siempre permitido, independiente de autonomía).
- Cancelación de turno — dispara siempre el email al cliente (decisión ya resuelta).
- Cancelación de turno por el cliente desde `/mis-turnos`, respetando la ventana de cancelación del profesional.

**Testing de la fase:**
- Un profesional sin autonomía no puede cancelar un turno ajeno ni propio desde su panel (botón ausente o rechazado server-side, no solo oculto en el front).
- Cancelación dispara el email (verificado contra el sandbox de Resend).
- Cliente no puede cancelar fuera de la ventana permitida.

**Criterio de cierre:** ciclo de vida completo de un turno (reservado → completado / cancelado / ausente) probado desde los tres roles (cliente, profesional, admin).

## Fase 7 — Notificaciones por email

**Rama:** `feat/notificaciones`

**Objetivo:** las notificaciones no bloquean ninguna transacción de negocio y se reintentan si fallan.

**Incluye:**
- Tabla `notifications` ya existe — implementar el envío real post-commit.
- Templates de Resend: confirmación de turno, cancelación, recordatorio (si entra en el alcance del MVP).
- Cron de Vercel para reintentar notificaciones pendientes/fallidas cada 5-10 min.

**Testing de la fase:**
- Simular una falla de Resend (API key inválida temporalmente) y verificar que la reserva se confirma igual, y que la notificación queda en estado pendiente para reintento.
- El cron reintenta y eventualmente envía.

**Criterio de cierre:** una caída del proveedor de email nunca impide crear o cancelar un turno.

## Fase 8 — Suscripciones y pagos (Mercado Pago)

**Rama:** `feat/suscripciones`

**Objetivo:** el ciclo comercial completo: trial, pago, downgrade, vencimiento.

**Incluye:**
- Alta de suscripción en trial (14 días) al crear el negocio.
- Integración con Mercado Pago (preapproval), webhook con verificación de firma obligatoria.
- Idempotencia por `(provider, provider_event_id)`.
- Lógica de downgrade automático a plan gratuito limitado al vencer el trial sin pago, y tras 3 días de gracia ante un pago fallido.
- Desactivación automática de profesionales excedentes al hacer downgrade (sin borrar datos).
- Re-confirmación de eventos críticos contra la API de Mercado Pago, nunca confiando ciegamente en el payload del webhook.

**Testing de la fase:**
- Webhook con firma inválida: rechazado.
- Webhook duplicado (mismo `provider_event_id`): procesado una sola vez.
- Simulación de vencimiento de trial sin pago → downgrade automático, profesionales excedentes desactivados, ninguno eliminado.
- Simulación de pago fallido → 3 días de gracia → downgrade si no se resuelve.

**Criterio de cierre:** los cuatro escenarios de estado de suscripción (trial, activa, gracia, downgrade) se disparan y resuelven solos, sin intervención manual.

## Fase 9 — Panel superadministrador

**Rama:** `feat/panel-superadmin`

**Objetivo:** vos (Fran/Volk) podés operar la plataforma completa.

**Incluye:**
- Listado de negocios, usuarios, planes, suscripciones.
- Métricas generales (negocios activos, turnos totales, MRR estimado).
- Protección del flag `is_super_admin` ya implementada en el schema (trigger `protect_super_admin_flag`) — verificar que ningún endpoint la puentea.

**Testing de la fase:**
- Un usuario sin `is_super_admin` no puede acceder a `/superadmin` ni autopromoverse vía API directa.
- Las métricas coinciden con los datos reales de negocios de prueba cargados en las fases anteriores.

**Criterio de cierre:** acceso de superadmin verificado como imposible de escalar desde un rol inferior.

## Fase 10 — Hardening y lanzamiento

**Rama:** `feat/hardening-lanzamiento`

**Objetivo:** cerrar la checklist de `SECURITY.md` antes de abrir el producto a negocios reales.

**Incluye:**
- `mcp__Supabase__get_advisors` sin alertas críticas pendientes.
- Revisión completa de políticas RLS: para cada tabla, confirmar que una query cross-tenant devuelve cero filas (no un error — un error filtra existencia).
- Rate limiting en endpoints públicos (reserva, registro, login).
- Revisión de variables de entorno (ninguna en el repo, todas en Vercel).
- Test de sandbox del webhook de Mercado Pago contra el entorno real de producción antes de habilitar pagos reales.
- Responsive final de página pública y flujo de reserva en mobile real (no solo DevTools).

**Criterio de cierre:** checklist de `SECURITY.md` completa, sin pendientes críticos. A partir de acá, el MVP está listo para el primer negocio real.

## Fase 11 — Landing y accesos diferenciados

**Rama:** `feat/landing-accesos`

**Objetivo:** quien llega a `/` entiende en un vistazo si quiere reservar un turno o si tiene un negocio, y cada camino lo lleva directo a donde corresponde.

**Incluye:**
- Rediseño de la home: hero con jerarquía clara (hoy es un bloque angosto sin distribución pensada) y dos caminos separados: "Reservá un turno" (cliente) y "Tengo un negocio" (dueño de negocio).
- El camino cliente lleva a login/registro existente.
- El camino negocio lleva a login/registro y de ahí a `/negocios/crear`.
- No se crean tipos de cuenta nuevos en Supabase Auth — es solo separar la intención en la UI.

**Testing de la fase:**
- Los dos caminos llevan a donde corresponde, logueado y sin loguear.
- `astro check` / `vitest` / `astro build` limpios.

**Criterio de cierre:** la home comunica los dos caminos sin ambigüedad.

## Fase 12 — Aprobación de negocios y rol de superadmin real

**Rama:** `feat/aprobacion-negocios`

**Objetivo:** un negocio nuevo no queda visible públicamente hasta que el superadmin lo aprueba.

**Incluye:**
- Nuevo valor `pending` en el enum `business_status` (hoy `create_business` deja todo negocio como `active` desde el alta — se corrige acá).
- `create_business` inserta con `status = 'pending'` por defecto.
- Mientras está `pending`: el dueño puede loguearse y configurar todo (servicios, profesionales, horarios), pero `/{slug}` no es público ni reservable (ya lo bloquea la policy existente de "negocios activos", sin cambios adicionales).
- Sección "Pendientes de aprobación" en `/superadmin/negocios` con acciones Aprobar (→ `active`) y Rechazar (→ `suspended`, reversible).
- Asignación de `is_super_admin = true` a la cuenta real de Fran (`cuminifrancisco@gmail.com`).

**Testing de la fase:**
- Negocio recién creado queda `pending`, su `/{slug}` no es accesible para un visitante anónimo.
- Aprobar lo pasa a `active` y pasa a ser público; rechazar lo deja `suspended`.
- RLS cross-tenant re-verificada para el nuevo valor del enum (un negocio `pending` tampoco debe filtrarse a otro negocio).

**Criterio de cierre:** ningún negocio nuevo queda visible al público sin aprobación explícita del superadmin.

## Fase 13 — Datos de prueba

**Rama:** no aplica (carga de datos directa, sin cambios de código).

**Objetivo:** Fran puede entrar y ver las interfaces de cliente y de negocio con datos reales para seguir iterando.

**Incluye:**
- Un usuario cliente de prueba con al menos una reserva.
- Un negocio de prueba ya aprobado (`active`), con 2 profesionales y 2-3 servicios cargados.
- Credenciales de ambos entregadas a Fran al cierre de la fase (no se guardan en memoria).

**Criterio de cierre:** Fran puede loguearse con ambas cuentas de prueba y ver datos reales en cada panel.

## Fase 14 — Mobile-first en superficies de cliente

**Rama:** `feat/mobile-first-cliente`

**Objetivo:** las pantallas que usará el cliente final (y que eventualmente serán la app) se ven y usan bien primero en mobile.

**Incluye:**
- Revisión y ajuste mobile-first de: home (`/`), login/registro, `/{slug}` (página pública del negocio) y `/{slug}/reservar`, `/mis-turnos`.
- No incluye el panel admin ni superadmin — quedan como están (ya responsive desde la Fase 10; tendrán su propio rediseño desktop más adelante).

**Testing de la fase:**
- Revisión de cada pantalla incluida a ancho de mobile real (360-390px): sin scroll horizontal, controles con tamaño de toque adecuado, texto legible sin zoom.
- `astro check` / `vitest` / `astro build` limpios.

**Criterio de cierre:** las 5 pantallas de cliente funcionan y se ven bien a ancho de mobile sin necesitar zoom ni scroll horizontal.

## Fase 15 — Nueva identidad visual (iOS limpio)

**Rama:** `feat/identidad-ios-limpio`

**Contexto:** Fran pidió explícitamente reemplazar la identidad de "ficha de ticket" (perforado, mono, esquinas rectas) por el lenguaje visual de apps iOS modernas tipo Fresha/Booksy — cards redondeadas, degradados puntuales, botones píldora, tab bar inferior — manteniendo la paleta de marca (`papel`/`tinta`/`sello`/`carbonico`/`kraft`). Esto **reemplaza la decisión de `docs/UX-UI.md` §1.1** (evitar el "kit SaaS genérico"); el documento se actualizó para reflejar la nueva dirección.

**Objetivo:** rediseñar las superficies de cliente con el nuevo sistema de diseño, sin tocar el panel admin/superadmin (versión desktop de negocio, queda para otra fase).

**Incluye:**
- Tokens nuevos en `global.css`: esquinas grandes (`--radius-card`, `--radius-control`), superficie de card blanca, degradado `sello → sello-profundo`, tipografía Figtree (reemplaza Oswald/PT Sans/Courier Prime).
- Componentes nuevos: `.card`, `.hero-sello` (bloque con degradado, un único por pantalla), `.chip`, `.btn-ghost`, tab bar inferior (`TabBar.astro`).
- Rediseño de: home (`/`), `/{slug}`, `/{slug}/reservar` (incluye `BookingWizard.tsx`), `/mis-turnos`, login/registro/recuperar-actualizar contraseña, `/negocios/crear`, cancelación por token y aceptar invitación.
- `docs/UX-UI.md` §1 reescrito con la nueva identidad.

**No incluye:** panel `/admin/[business]` ni `/superadmin/*` — siguen con el sistema anterior hasta su rediseño desktop.

**Testing de la fase:**
- `astro check` / `vitest` / `astro build` limpios.
- Revisión visual de cada pantalla rediseñada.

**Criterio de cierre:** las superficies de cliente comparten el nuevo lenguaje visual de forma consistente, sin romper el flujo de reserva ni requerir sesión para ver negocios públicos.

---

## Bloque "App tipo marketplace" (Fases 16–20)

**Contexto:** Fran pidió convertir la experiencia de cliente en una app tipo Fresha: inicio con buscador, categorías, recomendados y cercanos; buscar con mapa; historial y perfil. Tab bar siempre visible con o sin sesión. El alta de negocio pasa a ser discreta (link en Perfil + términos y condiciones + aprobación). Decisiones tomadas (24/12/2026): reseñas en tabla real con datos demo, fotos de portada desde Unsplash, ubicación del negocio con dirección + pin en mapa. Mapa con Leaflet + OpenStreetMap (sin API key).

**Criterio transversal a todas las fases del bloque:** mínimo de datos en pantalla, mucho aire, intuitiva — todo dato que no aporta se quita (reglas concretas en `docs/UX-UI.md` §1.1). Cada fase se revisa contra esto antes de cerrar. Esto incluye repasar lo ya hecho en la Fase 15.

**Fuera de alcance de este bloque:** billetera, favoritos, mensajes, regalos, membresías, filtro de disponibilidad por día/hora en Buscar.

## Fase 16 — Datos de marketplace

**Rama:** `feat/datos-marketplace`

**Incluye:**
- Tabla `categories` (slug, nombre, ícono, orden), lectura pública.
- Columnas nuevas en `businesses`: `category_id`, `address`, `city`, `latitude`, `longitude`, `cover_image_url`, `is_featured`, `terms_accepted_at`.
- Tabla `reviews` (1 por turno completado, rating 1–5, comentario), lectura pública de reseñas de negocios activos; vista/función con promedio y cantidad por negocio.
- Seed demo: 12–15 negocios activos en Rosario (varias categorías, coordenadas reales), con servicios, profesionales, horarios, portada y reseñas.

**Testing:** RLS — anon lee categorías, negocios activos con ubicación y reseñas; no lee negocios `pending`/`suspended` ni datos de clientes de las reseñas. `astro check`/`vitest`/`build`.

**Criterio de cierre:** la base tiene datos suficientes para poblar Inicio, Buscar y el mapa sin nada hardcodeado en el código.

**Estado (24/12/2026): cerrada.** 14 negocios activos con ubicación (13 nuevos + Peluquería Lucía), 8 categorías, 5 destacados, 72 reseñas. Seed en `supabase/seed/demo_marketplace.sql`, borrado en `demo_marketplace_borrar.sql`. Hallazgos corregidos en esta fase:
- El dueño de un negocio `pending` podía activarlo él mismo vía API → trigger `protect_business_admin_fields` (migración 0017).
- `service_role` no tenía permisos DML sobre ninguna tabla de `public` → todo lo que usa el cliente admin fallaba en producción (aprobación de negocios, superadmin, rate limiting, crons, invitaciones) → migración 0018.
- Las cuentas demo de la Fase 13 tenían tokens en NULL y sin identidad email (el login podía fallar) → reparadas en el seed.

## Fase 17 — Shell de app + Inicio

**Rama:** `feat/inicio-marketplace`

**Incluye:**
- Tab bar de 4 ítems (Inicio, Buscar, Historial, Perfil), visible siempre.
- Inicio: ubicación, buscador píldora, grilla de categorías, "Volver a reservar" (solo con sesión e historial), carrusel "Recomendados" (`is_featured`), "Cerca tuyo" (geolocalización del navegador, fallback centro de Rosario).
- Se quita el bloque destacado de "¿Tenés un negocio?" del inicio.

**Criterio de cierre:** Inicio se ve completo sin sesión y personaliza "Volver a reservar" con sesión.

**Estado (24/12/2026): cerrada.** Además de lo planificado:
- Para que las 4 pestañas funcionen desde ya: `/buscar` en versión lista (texto + categoría; el mapa es la Fase 18), `/historial` y `/perfil` con el estado sin sesión definitivo y una versión básica con sesión (las completa la Fase 19).
- Página del negocio (`/{slug}`) rehecha: portada, valoración, dirección, servicios que llevan directo a reservar ese servicio, equipo, últimas reseñas y botón "Reservar" fijo.
- Bug corregido: `/{slug}` y `/{slug}/reservar` buscaban los profesionales vía `business_memberships`, que no tiene lectura pública → un visitante veía 0 profesionales. Ahora se llega por `professional_services` (`getProfesionalesPublicos`).
- "Reservar de nuevo" abre el wizard con el servicio ya elegido (arranca en el paso 2).

## Fase 18 — Buscar con mapa

**Rama:** `feat/buscar-mapa`

**Incluye:**
- `/buscar` con mapa Leaflet + OSM, pin por negocio, hoja inferior con la lista de resultados.
- Filtros: texto (`?q=`), categoría (chips, `?categoria=`), orden por cercanía o valoración.

**Criterio de cierre:** desde el buscador o una categoría del inicio se llega a `/buscar` filtrado, y cada pin/ítem lleva a la página del negocio.

**Estado (24/12/2026): cerrada.** Mapa a pantalla completa con buscador flotante y botón de ubicación; hoja inferior con tres alturas (arrastrar o tocar el asa) con chips de categoría, orden "Más cercanos / Mejor valorados" y la lista. Pines estilo Fresha: burbuja con el puntaje solo si no pisa a otra (si no, punto; al acercar aparecen más burbujas). Tocar un pin baja la hoja y muestra la tarjeta del negocio; tocar el mapa la cierra.

**Actualización (24/12/2026, revisando el deploy):** CARTO ahora exige API key (el mapa salía con marca de agua "API KEY REQUIRED"). Se pasó a las teselas estándar de OpenStreetMap, sin key, con un filtro CSS para que se vean sobrias (`.mapa-suave`).

**Pendiente antes de crecer:** la política de uso de las teselas de OSM no admite tráfico alto. Pasar a un proveedor con plan gratuito con key (por ejemplo MapTiler) cargando en Vercel `PUBLIC_MAPA_TESELAS` y `PUBLIC_MAPA_ATRIBUCION` — sin tocar código (ver `src/scripts/mapa-config.ts`).

## Fase 19 — Historial y Perfil

**Rama:** `feat/historial-perfil`

**Incluye:**
- `/historial`: con sesión, próximos y pasados con "Volver a reservar"; sin sesión, texto "no disponible" + link chico a iniciar sesión/registrarse. `/mis-turnos` redirige a `/historial`.
- `/perfil`: con sesión, datos del usuario, cerrar sesión y link discreto "¿Tenés un negocio? Registralo"; sin sesión, mismo tratamiento que Historial.

**Criterio de cierre:** las 4 pestañas funcionan con y sin sesión.

**Estado (24/12/2026): cerrada.** `/historial` con próximos (el más cercano destacado; "Cancelar" solo si todavía está dentro del plazo del profesional) y anteriores con "Reservar" del mismo servicio; estados solo cuando son excepción ("Cancelado", "No asististe"). `/mis-turnos` redirige (301) a `/historial`. `/perfil` con "Tus datos" (nombre y teléfono, endpoint `/api/perfil`), accesos a los paneles donde el usuario es miembro (y a `/superadmin` si corresponde), cerrar sesión, y el link discreto para registrar un negocio (solo si todavía no tiene uno propio).

**Bug corregido:** todas las fechas formateadas en el servidor (emails de confirmación y cancelación, agenda y bloqueos del panel, página de cancelación, superadmin) usaban la zona horaria del servidor — en Vercel, UTC: un turno de las 10:00 decía 13:00 en el email. Ahora todo pasa por `src/lib/fechas.ts`, siempre con la zona horaria del negocio (tests en `fechas.test.ts`, corriendo en UTC).

## Fase 20 — Alta de negocio discreta + términos

**Rama:** `feat/alta-negocio-terminos`

**Incluye:**
- Página `/terminos` (texto base, marcado como borrador a revisar por un abogado antes del lanzamiento).
- `/negocios/crear` con categoría, dirección + pin en mapa, checkbox obligatorio de términos (guarda `terms_accepted_at`), y pantalla de "en revisión" al crear.
- `create_business()` actualizada para recibir los campos nuevos.
- Reservar como slug las rutas propias de la app (`buscar`, `historial`, `perfil`, `terminos`, etc.): hoy un negocio podría registrarse con uno de esos slugs y su página quedaría inaccesible.

**Criterio de cierre:** un usuario común registra su negocio desde Perfil, acepta términos, el negocio queda `pending` y aparece en el mapa recién cuando el superadmin lo aprueba.

**Estado (24/12/2026): cerrada.** Formulario con nombre, rubro (chips con ícono), dirección + pin en el mapa (tocar o "Estoy ahí"; no se envía sin pin), descripción opcional y aceptación obligatoria de términos. `create_business()` (migración 0019) ahora exige términos, rubro, dirección y coordenadas, guarda `terms_accepted_at` y rechaza slugs reservados (`is_reserved_slug`); el backend reintenta con sufijo (`-2`, `-3`…) si el nombre ya existe. Al enviar, pantalla "en revisión" con acceso al panel para ir cargando servicios. En `/superadmin/negocios`, cada pendiente muestra rubro, dirección y un link para ver la ubicación.

**Pendiente antes del lanzamiento:**
- `/terminos` es un **borrador**: lo tiene que revisar un abogado.
- Confirmar el email de contacto que figura en los términos (`contacto@tuturno.app`, constante en `src/pages/terminos.astro`) y quién es el responsable de los datos.
- Hoy no se avisa por email al dueño cuando su negocio se aprueba o rechaza.

---

## Bloque "Panel del negocio" (Fases 21–24)

**Contexto:** el panel `/admin/{negocio}` funcionaba (Fases 2–9) pero era una sola página larga con la estética vieja, el negocio no podía editar sus datos ni subir una portada, no había agenda y el negocio no recibía avisos. Fran aprobó las 4 fases el 24/12/2026. La versión desktop para empresas sigue quedando para después: el panel se rediseña mobile-first.

## Fase 21 — Mi negocio

**Rama:** `feat/mi-negocio`

**Incluye:** pantalla Negocio del panel (`/admin/{negocio}/negocio`): nombre, rubro, descripción, dirección + pin en el mapa, teléfono/WhatsApp y email de contacto; portada subida a Supabase Storage (bucket `portadas`, migración 0020: lectura pública, escritura solo owner/admin en la carpeta `{business_id}/`), achicada en el navegador antes de subir; plan y clientes se mudan a esta pantalla. El slug no cambia aunque cambie el nombre. Los endpoints del panel vuelven a la pantalla desde donde se envió el formulario (`volverAlPanel`, `src/lib/panel.ts`).

**Criterio de cierre:** el dueño cambia sus datos y su portada, y se ven en la app.

## Fase 22 — Panel rediseñado

**Rama:** `feat/panel-negocio`

**Incluye:** el panel se divide en pantallas con tab bar propia y la estética de la app (`PanelLayout.astro`): Agenda (`/admin/{negocio}`), Servicios, Equipo y Negocio. El profesional sin rol admin ve Agenda y "Mi horario". Servicios: alta, edición y activar/desactivar; quién hace cada servicio. Equipo: invitar, configuración de cada profesional, horario semanal y bloqueos.

**Criterio de cierre:** todo lo que hacía el panel viejo se puede hacer desde el nuevo, cómodo en el celular.

**Estado (24/12/2026): cerrada.** Pantallas separadas con `PanelLayout` (encabezado con el negocio y tab bar propia). Servicios: cada uno se despliega para editarlo (endpoint nuevo `servicios/[id]/editar`), elegir quién lo hace con chips (reemplaza la tabla "quién hace qué") y activarlo/desactivarlo. Equipo: invitar, tarjeta por profesional con horario semanal (lunes primero), días libres/bloqueos y configuración (nombre visible, autonomía, anticipación, ventana de cancelación); cierres de todo el negocio. Agenda en versión básica (próximos turnos por día); la Fase 23 la completa. `/pro/{negocio}` lleva a la Agenda.

## Fase 23 — Agenda

**Rama:** `feat/agenda`

**Incluye:** vista por día (navegación día anterior / hoy / día siguiente) y por semana; turnos agrupados por horario con cliente, servicio y profesional; acciones completado / ausente / cancelar; filtro por profesional para owner/admin. Fechas siempre en la zona horaria del negocio.

**Criterio de cierre:** el negocio ve qué tiene hoy y en la semana, y registra qué pasó con cada turno.

**Estado (24/12/2026): cerrada.** Agenda con vista Día / Semana (`?vista=`, `?fecha=`, `?prof=`), navegación anterior/siguiente e "Ir a hoy", chips para filtrar por profesional (owner/admin con más de un profesional), y "Llamar" si el cliente dejó teléfono. La semana arranca el lunes y cada día lleva a su vista diaria. Fechas calculadas en la zona horaria del negocio (`src/lib/agenda.ts`, con tests corriendo en UTC). Las acciones vuelven al mismo día gracias a `volverAlPanel`.

## Fase 24 — Avisos al negocio

**Rama:** `feat/avisos-negocio`

**Incluye:** email al profesional del turno y a owner/admin cuando se reserva o se cancela un turno; email al dueño cuando su negocio se aprueba o se rechaza. Usa la misma cola de notificaciones (queda simulado mientras no esté Resend).

**Criterio de cierre:** cada evento importante deja una notificación encolada para el negocio.

**Estado (24/12/2026): cerrada.** `src/lib/avisos-negocio.ts` (`avisarAlNegocio`): busca owner/admin activos y, si se indica, al profesional del turno; deduplica emails y encola en la misma cola (nunca lanza). Se avisa cuando: un cliente reserva (con teléfono si lo dejó y link a la agenda), un cliente cancela desde Historial o desde el link del email, y el superadmin aprueba o rechaza el negocio (solo a los dueños). Las cancelaciones hechas por el propio negocio no se le avisan al negocio. Tests en `avisos-negocio.test.ts`. Mientras no esté Resend, los emails quedan simulados como el resto.

## Ajuste — Entrada según el tipo de usuario (24/12/2026)

**Rama:** `feat/entrada-por-tipo`

Pedido de Fran: quien tiene un negocio no tiene que pasar por Perfil cada vez; entra y ve su agenda. `src/lib/modo.ts`:
- Al iniciar sesión, si el usuario es owner/admin/profesional de un negocio, va directo a la Agenda de su panel (prioriza el negocio donde es owner/admin). Si venía de algo puntual (ej. terminar una reserva), vuelve ahí.
- Al abrir la app (`/`, incluido el ícono instalado en el celular), lo mismo — salvo que haya elegido "modo cliente".
- "Modo cliente": desde el panel (logo, o "Usar la app como cliente" en Negocio) pasa a la app para reservar como cliente; se recuerda en una cookie hasta que vuelva al panel desde Perfil o cierre sesión (`/api/modo`).
- Fix de seguridad: el destino después de login/registro aceptaba `//otro-sitio.com` (empieza con `/` pero el navegador lo trata como otro dominio). Ahora solo rutas internas (`destinoSeguro`, con tests).

## Resumen de ramas

```
main
 ├─ feat/esqueleto-proyecto         (Fase 0)
 ├─ feat/auth                       (Fase 1)
 ├─ feat/alta-negocio               (Fase 2)
 ├─ feat/profesionales-servicios    (Fase 3)
 ├─ feat/disponibilidad             (Fase 4)
 ├─ feat/flujo-reserva              (Fase 5)
 ├─ feat/panel-profesional          (Fase 6)
 ├─ feat/notificaciones             (Fase 7)
 ├─ feat/suscripciones              (Fase 8)
 ├─ feat/panel-superadmin           (Fase 9)
 ├─ feat/hardening-lanzamiento      (Fase 10)
 ├─ feat/landing-accesos            (Fase 11)
 ├─ feat/aprobacion-negocios        (Fase 12)
 │   (Fase 13: datos de prueba, sin rama de código)
 ├─ feat/mobile-first-cliente       (Fase 14)
 ├─ feat/identidad-ios-limpio       (Fase 15)
 ├─ feat/datos-marketplace          (Fase 16)
 ├─ feat/inicio-marketplace         (Fase 17)
 ├─ feat/buscar-mapa                (Fase 18)
 ├─ feat/historial-perfil           (Fase 19)
 ├─ feat/alta-negocio-terminos      (Fase 20)
 ├─ feat/mi-negocio                 (Fase 21)
 ├─ feat/panel-negocio              (Fase 22)
 ├─ feat/agenda                     (Fase 23)
 └─ feat/avisos-negocio             (Fase 24)
```

Cada rama sale de `main` actualizado (merge de la fase anterior ya hecho) y vuelve a mergearse ahí al cerrar. Ninguna fase arranca si la anterior no pasó su testing.
