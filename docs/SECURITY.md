# SECURITY — Seguridad

**Estado:** borrador inicial
**Versión:** 0.1
**Última actualización:** 2026-12-23

Complementa `ARCHITECTURE.md`. Mientras ese documento explica *cómo* se construye cada pieza, este documento define las reglas de seguridad que esa construcción debe cumplir.

## 1. Modelo de permisos (resumen operativo)

| Rol | Alcance |
|---|---|
| Superadmin | Global. Aprueba/rechaza negocios, gestiona planes, ve métricas agregadas. Nunca accede a datos de clientes de un negocio salvo lo estrictamente necesario para soporte (y eso debe quedar en `AuditLog`). |
| Admin de negocio | Todo su negocio: servicios, profesionales, agenda completa, clientes, facturación. Nunca otros negocios. |
| Profesional | Su propia agenda y los clientes de sus propios turnos. Con `has_autonomy = true`: además puede crear bloqueos propios, modificar sus horarios y cancelar sus turnos. Marcar completado/ausente siempre permitido, no depende de `has_autonomy`. Nunca ve otros profesionales, facturación, ni puede invitar gente. |
| Cliente | Su propia cuenta y sus propias reservas. Nunca ve datos de otros clientes ni información interna del negocio más allá de lo público. |

Cada acción sensible (listada en la tabla de `MVP-OPEN-DECISIONS.md` punto 6) se valida **en servidor**, nunca confiando en que la UI oculte un botón. Ocultar un botón en el cliente es UX, no seguridad.

## 2. Row Level Security — principio rector

RLS es la **última línea de defensa**, no la única. Toda policy sigue este patrón: nadie puede leer o escribir una fila de una tabla con `business_id` salvo que exista una `BusinessMembership` activa de `auth.uid()` sobre ese negocio (o, para lectura pública, que el negocio esté en estado que lo permite — ej. aprobado — y la fila sea de las explícitamente públicas: servicios activos, perfiles de profesionales activos, página pública).

Regla dura: **ninguna policy de RLS debe confiar en un valor enviado por el cliente** (como un `business_id` en el body del request) para decidir acceso — siempre se deriva de `auth.uid()` contra las tablas de membresía/propiedad.

## 3. Tokens y secretos

- El `cancellation_token_hash` de `Booking` y el `token_hash` de `invitations` siguen el mismo patrón: se genera un valor aleatorio criptográficamente seguro (`crypto.randomBytes` o equivalente, nunca `Math.random()`), se envía por email, y solo se guarda su hash (SHA-256) en la base. El ID de la fila **nunca** se usa como secreto — son predecibles o enumerables.
- `SUPABASE_SERVICE_ROLE_KEY` (si se llega a necesitar para alguna operación administrativa que deba saltarse RLS, como el conteo de profesionales a nivel plataforma) vive solo en funciones serverless del lado del servidor, nunca en código que corra en el navegador, nunca en un commit.
- `MERCADOPAGO_WEBHOOK_SECRET` y `RESEND_API_KEY`: mismo tratamiento — solo variables de entorno en Vercel.

## 4. Webhooks de Mercado Pago

Un webhook es, por definición, un endpoint público que cualquiera puede golpear. **Antes de confiar en el contenido de un evento**, el handler debe:

1. Verificar la firma del request según el mecanismo de Mercado Pago (header de firma + secret compartido). Un request sin firma válida se descarta con 401, sin procesar nada.
2. Verificar que `(provider, provider_event_id)` no fue procesado antes (constraint único en `PaymentEvent`) — idempotencia ante reintentos del proveedor.
3. Nunca derivar el estado final de la suscripción del cuerpo del webhook a ciegas: para eventos críticos (activación, cancelación), confirmar contra la API de Mercado Pago (consulta directa por ID) antes de aplicar el cambio, en vez de confiar 100% en el payload del webhook.

## 5. Protección de endpoints públicos

La reserva pública (`/api/bookings/crear` o equivalente) no requiere estar logueado como admin, pero sí requiere que el cliente tenga su cuenta (ver `DOMAIN-MODEL.md`). Igual necesita protección contra abuso:

- **Rate limiting** por IP y por cuenta de cliente en el endpoint de creación de reservas y en el de creación de cuenta/login, para frenar scripts que reserven en loop o intenten fuerza bruta sobre contraseñas. Propuesta: Upstash Ratelimit (se integra fácil en funciones serverless de Vercel) o el rate limiting nativo de Supabase Auth para intentos de login.
- Validación de todos los inputs del lado del servidor con un schema (ej. Zod), nunca confiar en la validación HTML del formulario (`required`, `type="email"`) como única barrera.
- El endpoint de creación de bloqueos y de disponibilidad (acciones de escritura del admin/profesional) valida la membresía igual que cualquier otra ruta protegida — no hay rutas "semi-públicas".

## 6. Datos personales y retención

- Datos de clientes (`Customer`): nombre, teléfono, email. Nunca expuestos en la página pública del negocio (ya establecido en `DOMAIN-MODEL.md`).
- Los *snapshots* de `Booking` (nombre/teléfono/email del cliente al momento de la reserva) existen para preservar el historial aunque el cliente edite su perfil después — esto es intencional, no una duplicación a limpiar, pero implica que un pedido de borrado de datos personales (ej. derecho al olvido) debe decidir explícitamente qué pasa con esos snapshots históricos. **Pendiente de definir**: política de anonimización cuando un cliente pide eliminar su cuenta — no puede implicar borrar físicamente reservas históricas de un negocio (rompe su historial de facturación/operación), así que la propuesta es anonimizar el snapshot (reemplazar nombre/teléfono/email por un marcador) manteniendo la fila de `Booking` intacta en todo lo demás.
- Retención tras vencimiento del trial/downgrade: ya resuelto en `MVP-OPEN-DECISIONS.md` punto 10 — no se borra nada automáticamente, el negocio pasa a plan gratuito limitado. No hay proceso de borrado automático por falta de pago en el MVP.

## 7. Contenido generado por el usuario (XSS)

Campos de texto libre que el negocio controla y que se muestran en la página pública (descripción del negocio, biografía del profesional) se renderizan siempre **escapados** por defecto (el comportamiento estándar de los templates de Astro/React ya lo hace) — no se permite HTML/CSS arbitrario, tal como ya establece `DOMAIN-MODEL.md` para `BookingPage` ("solo admite opciones validadas, no HTML/CSS arbitrario"). Esto es una decisión de seguridad además de una de producto: HTML libre en un campo de negocio sería un vector de XSS persistente contra cualquier visitante de esa página pública.

## 8. Auditoría

`AuditLog` (ya definido en `DOMAIN-MODEL.md`) registra como mínimo: cambios de permisos de profesional, bloqueos que afectaron reservas existentes, acciones de superadmin (aprobar/rechazar negocio, cambios de plan), y cambios de estado de suscripción. Se decide en `ARCHITECTURE.md` (pendiente) si tiene UI propia en el MVP o si por ahora alcanza con poder consultarlo directamente en la base para soporte.

## 9. Checklist antes de cada release a producción

- `mcp__Supabase__get_advisors` corrido y sin hallazgos de seguridad sin resolver (RLS faltante, políticas demasiado permisivas, extensiones innecesarias).
- Ninguna policy nueva probada solo "a mano" — cada tabla con `business_id` tiene al menos un test de integración que confirma que un usuario de otro negocio recibe cero filas, no un error (un error podría filtrar que la fila existe).
- Variables de entorno de producción revisadas (ninguna apuntando a credenciales de desarrollo).
- Webhook de Mercado Pago probado con un evento real de sandbox antes de ir a producción con dinero real.

## 10. Pendiente

- Elegir proveedor de rate limiting concreto (Upstash vs. nativo de Supabase vs. Vercel Firewall) y confirmarlo en `ARCHITECTURE.md`.
- Definir la política de anonimización de snapshots ante borrado de cuenta de cliente (punto 6).
- Revisión legal/privacidad de la retención de datos (ya señalada como pendiente en el documento original de decisiones abiertas).
