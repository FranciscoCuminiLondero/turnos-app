# ARCHITECTURE — Arquitectura técnica

**Estado:** borrador inicial
**Versión:** 0.1
**Última actualización:** 2026-12-23

Este documento traduce `DOMAIN-MODEL.md` y `MVP-OPEN-DECISIONS.md` a decisiones técnicas concretas. No vuelve a discutir reglas de negocio ya cerradas; asume que están resueltas.

## 1. Stack

- **Astro** (`output: 'server'`) + islands de React para las partes interactivas (flujo de reserva progresiva, calendario, formularios de disponibilidad).
- **Tailwind** para estilos.
- **Supabase**: Postgres + Auth + Storage.
- **Vercel** como hosting (adapter `@astrojs/vercel/serverless`).
- **Mercado Pago** para suscripciones.
- **Resend** para email transaccional.

Justificación del stack ya quedó registrada en el historial de decisiones del proyecto; este documento no la repite.

## 2. Multi-tenancy y aislamiento de datos

Cada entidad operativa lleva `business_id` (directo o vía relación verificable), tal como exige `DOMAIN-MODEL.md`. El aislamiento se aplica en **dos capas independientes**, ninguna sustituye a la otra:

1. **Capa de aplicación**: toda query y mutación en las API routes de Astro valida explícitamente que `locals.user` tiene una `BusinessMembership` activa sobre el `business_id` en cuestión, antes de tocar la base. Esta es la capa que decide *qué puede hacer* cada rol (admin/profesional/superadmin).
2. **Row Level Security (RLS) en Postgres**: refuerza lo anterior como última línea de defensa si un bug de aplicación se saltea el chequeo. Las políticas de RLS se basan en `auth.uid()` contra `BusinessMembership`, nunca confían en datos enviados por el cliente.

El superadmin es un rol **global**, no una membresía de negocio: se modela como un flag `is_super_admin` en el perfil del usuario (seguimos el patrón ya usado para la aprobación de negocios), nunca asignable por un admin de negocio.

## 3. Prevención de reservas simultáneas (el punto más delicado)

`DOMAIN-MODEL.md` exige que la validación y escritura de una reserva sean atómicas. La solución a nivel de aplicación (leer disponibilidad, decidir, luego insertar) tiene una condición de carrera: dos clientes pueden leer el mismo slot libre antes de que cualquiera de los dos inserte.

**Decisión: constraint de exclusión a nivel de base de datos**, no solo lógica de aplicación:

```sql
create extension if not exists btree_gist;

alter table bookings
  add constraint no_overlapping_bookings
  exclude using gist (
    professional_id with =,
    tstzrange(starts_at, ends_at) with &&
  )
  where (status = 'confirmada');
```

Esto hace que Postgres **rechace** a nivel de motor cualquier inserción que se superponga en tiempo para el mismo profesional, sin importar cuántas requests concurrentes lleguen. La aplicación no necesita locks manuales para esto — solo necesita capturar el error de constraint violation (código `23P01`) y responder con un conflicto recuperable ("ese horario ya no está disponible, elegí otro").

### Asignación de "Cualquier profesional disponible"

Esto sí requiere una transacción explícita, porque hay que elegir *cuál* profesional antes de insertar:

1. Abrir transacción.
2. `SELECT` de profesionales elegibles para ese servicio y horario, ordenados por carga (cantidad de reservas confirmadas en la ventana reciente, menor primero) — esto implementa el reparto equilibrado ya decidido.
3. Por cada candidato en orden, intentar el `INSERT` del `Booking`. Si falla por el constraint de exclusión (alguien más tomó ese profesional en otro hilo concurrente), probar el siguiente candidato dentro de la misma transacción.
4. Si ningún candidato funciona, hacer rollback y responder conflicto ("ya no hay profesionales disponibles en ese horario, actualizá la búsqueda").
5. Si alguno funciona, commit.

Esto se implementa como una función de Postgres (`plpgsql`) o como lógica de aplicación dentro de una transacción explícita vía el cliente de Supabase — **no** como dos pasos separados (leer disponibilidad del lado del cliente, luego reservar).

## 4. Autenticación e identidades

Todas las identidades (admin de negocio, profesional, cliente, superadmin) son usuarios de **Supabase Auth**; no hay un sistema de login paralelo. Los roles se derivan de tablas de relación, no de un campo plano en el usuario:

- **Admin/Profesional**: vía `BusinessMembership` (user_id, business_id, role, status).
- **Cliente**: la cuenta de `auth.users` referenciada desde `Customer.user_id` (ver actualización en `DOMAIN-MODEL.md` del 2026-12-23). Misma tabla `auth.users` que admins y profesionales — una persona podría en teoría ser cliente de un negocio y dueño de otro con la misma cuenta, lo cual es deseable (coherente con la decisión de que la identidad del cliente es global a la plataforma).
- **Superadmin**: flag `is_super_admin` en `profiles`, nunca asignable desde el panel de negocio (solo editable directamente en la base, o desde un panel de superadmin ya logueado como superadmin).

### Invitaciones de profesionales

Tabla `invitations`: `id`, `business_id`, `email`, `role`, `token_hash`, `expires_at`, `accepted_at` opcional, `invited_by`, `created_at`.

Flujo:
1. El admin invita por email. Se genera un token aleatorio (no predecible), se guarda su hash (nunca el token en texto plano, mismo patrón que `cancellation_token_hash` de `Booking`), y se envía por Resend un link con el token en la URL.
2. Al abrir el link, si la persona no tiene cuenta, se le pide crearla; si ya tiene cuenta (login), se verifica el token contra el hash y se crea la `BusinessMembership` en estado activo.
3. El token expira (propuesta: 7 días). Una invitación expirada no cuenta para el límite de profesionales del plan una vez vencida (revisar contra la decisión de conteo del punto 7 de `MVP-OPEN-DECISIONS.md`).

## 5. Almacenamiento de imágenes (logos, banners, fotos de profesional)

Supabase Storage, con esta convención de paths:

```
business-assets/{business_id}/logo.{ext}
business-assets/{business_id}/banner.{ext}
business-assets/{business_id}/professionals/{professional_id}.{ext}
```

Políticas de Storage:
- Lectura pública (son imágenes de la página pública del negocio).
- Escritura solo si `auth.uid()` tiene `BusinessMembership` activa con rol admin sobre ese `business_id` (profesionales no suben su propia foto en el MVP, la sube el admin — a revisar si se vuelve fricción real).

Límites: tamaño máximo de archivo (propuesta: 2MB) y tipos permitidos (`image/jpeg`, `image/png`, `image/webp`) validados tanto en el cliente como en la policy/función de Storage.

## 6. Emails transaccionales

Resend, llamado desde las API routes de Astro (no desde el cliente). Patrón:

1. Dentro de la misma transacción que crea/cancela una reserva, se inserta una fila en `Notification` con `status = 'pending'`.
2. Después del commit, la API route intenta enviar el email vía Resend. Si falla, se captura el error, se marca `status = 'failed'` con `attempt_count` incrementado — **nunca se revierte la reserva por un fallo de email**, tal como exige `DOMAIN-MODEL.md`.
3. Un cron de Vercel (`vercel.json` → `crons`) golpea una API route cada 5-10 minutos que reintenta las notificaciones en `pending` o `failed` con pocos intentos, para cubrir fallos transitorios de red sin depender de que el usuario recargue la página.

Plantillas mínimas para el MVP: invitación de profesional, confirmación de reserva, cancelación por parte del negocio, aviso de trial por vencer (a 3 días), aviso de downgrade a plan gratuito.

## 7. Pagos (Mercado Pago)

- Suscripciones recurrentes vía la API de "preapproval" de Mercado Pago.
- Webhook en `src/pages/api/webhooks/mercadopago.ts` que recibe eventos y los guarda en `PaymentEvent` con `(provider, provider_event_id)` como constraint único — así un evento reenviado (Mercado Pago reintenta si no responde 200 rápido) nunca se procesa dos veces.
- **Verificación de firma obligatoria** antes de procesar cualquier webhook (ver `SECURITY.md`).
- El webhook actualiza el estado de `Subscription` del negocio; la lógica de negocio (trial vencido, pago fallido con 3 días de gracia, downgrade automático) vive en una función de dominio separada de la ruta HTTP, para poder testearla sin mockear HTTP.

## 8. Entornos, variables y despliegue

- Un proyecto de Supabase por entorno (producción) con **branches** de Supabase para previews de features que tocan el esquema (evita migraciones manuales duplicadas entre dev/staging).
- Variables de entorno nunca committeadas: `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` (públicas, van al cliente), `SUPABASE_SERVICE_ROLE_KEY` (solo servidor, nunca expuesta), `RESEND_API_KEY`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` — todas configuradas en Vercel, no en `.env` committeado.
- Migraciones de base de datos versionadas como archivos SQL en `supabase/migrations/`, aplicadas con el CLI de Supabase (`supabase db push` o `mcp__Supabase__apply_migration`), nunca editando tablas manualmente desde el dashboard en producción.

## 9. Backups y recuperación

Point-in-time recovery de Supabase (según el plan contratado — a confirmar el tier necesario una vez que haya datos reales de negocios pagos). Mínimo aceptable para el MVP: backups automáticos diarios del plan Pro de Supabase.

## 10. Estrategia de testing

- **Unitarios**: lógica de dominio pura (generación de slots a partir de `AvailabilityRule`, detección de solapamiento, selección de profesional por carga) aislada de Astro/Supabase, testeable con Vitest sin levantar base de datos.
- **Integración**: contra una instancia local de Supabase (`supabase start`), verificando que las políticas de RLS y el constraint de exclusión se comportan como se espera — incluyendo un test que dispare inserciones concurrentes reales para confirmar que el constraint de exclusión rechaza la segunda.
- **End-to-end**: Playwright cubriendo el flujo completo de reserva progresiva (los 4 pasos) como camino crítico, más el flujo de aprobación de negocio por superadmin.

## 11. Estructura de carpetas propuesta

```
src/
  pages/
    (público)          -- catálogo, página de negocio, flujo de reserva
    admin/[business]/  -- panel de administrador
    pro/                -- panel de profesional
    superadmin/         -- panel de superadmin
    api/
      auth/
      bookings/
      invitations/
      webhooks/
  lib/
    supabase.ts
    supabase-server.ts
  server/
    domain/             -- lógica de dominio pura, sin Astro ni Supabase
      availability.ts
      booking-assignment.ts
      subscription-rules.ts
    notifications/
supabase/
  migrations/
```

La carpeta `server/domain/` es la que permite el testing unitario sin infraestructura: ninguna función ahí importa `astro:*` ni el cliente de Supabase directamente, reciben los datos ya cargados y devuelven decisiones.

## 12. Pendiente

- Definir si se necesita un `AuditLog` consultable desde el panel de superadmin en el MVP, o si alcanza con los logs de Supabase/Vercel para esta primera versión (`DOMAIN-MODEL.md` ya define la entidad, falta decidir si se construye UI para ella ahora).
- Confirmar tier de Supabase necesario (afecta backups y branches).
- Definir rate limiting en endpoints públicos (ver `SECURITY.md`).
