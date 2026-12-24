# DOMAIN MODEL — Modelo de dominio

**Estado:** borrador inicial  
**Versión:** 0.1

## 1. Objetivo y criterios

Este documento define los conceptos y reglas del negocio, sin fijar todavía un esquema SQL ni un ORM.

- Plataforma multipropósito: modelar conceptos comunes a negocios que trabajan con reservas.
- Una agenda por negocio en el MVP.
- Aislamiento estricto entre negocios.
- Reservas confirmadas automáticamente por el servidor.
- Nombre, teléfono y email obligatorios para el cliente.
- Instantes de reserva inequívocos y zona horaria IANA por negocio.
- La lógica de dominio no depende de Astro, React ni de un proveedor de pagos o email.

## 2. Entidades

### User
Identidad autenticada de quien administra el negocio.

Campos conceptuales: `id`, `email`, referencia al proveedor de autenticación, `created_at`, `updated_at`.

Las credenciales deben gestionarse mediante un proveedor de autenticación confiable. No duplicar contraseñas si el proveedor ya las administra.

### Business
Negocio que publica servicios y recibe reservas.

Campos: `id`, `owner_user_id`, `name`, `slug`, `description` (opcional), `contact_email` (opcional), `contact_phone` (opcional), `timezone`, `status`, timestamps.

Reglas:
- Un negocio tiene un propietario en el MVP.
- El slug es único en la plataforma.
- La zona horaria es un identificador IANA válido, por ejemplo `America/Argentina/Buenos_Aires`.
- El negocio no debe tener un rubro obligatorio de una lista cerrada.
- Toda operación privada valida en servidor que el usuario tenga acceso al negocio.

### Service
Servicio reservable de un negocio.

Campos: `id`, `business_id`, `name`, `description` (opcional), `duration_minutes`, `buffer_minutes` (opcional, default 0), `price_amount` (opcional), `price_currency` (opcional), `is_active`, timestamps.

Reglas:
- Pertenece a un solo negocio.
- La duración es un entero positivo.
- Un servicio inactivo no admite nuevas reservas.
- Desactivarlo no elimina reservas históricas.
- Si existe precio, la moneda debe ser explícita.

### Customer — **actualizado (2026-12-23): requiere cuenta**
Persona que reserva. **Decisión definitiva:** el cliente debe tener una cuenta propia (`user_id`, autenticado) antes de completar el paso 4 del flujo de reserva. Ya no es un registro anónimo por negocio.

Campos: `id`, `user_id` (referencia a la identidad autenticada, única en toda la plataforma), `full_name`, `phone`, `email`, timestamps.

Reglas:
- La identidad del cliente (`user_id`) es **global a la plataforma**, no por negocio: la misma persona usa la misma cuenta para reservar en distintos negocios.
- Se identifica por **email exacto** al crear/iniciar sesión en la cuenta.
- Nombre y teléfono se completan una vez en el perfil de la cuenta; no se piden de nuevo en cada reserva (aunque igual se guarda un snapshot en `Booking`, ver abajo).
- Nunca exponer datos de clientes en la página pública.
- Impacto en el flujo de reserva: el paso 4 ("Datos y confirmación") pasa a ser "ingresá tu email → si ya tenés cuenta, iniciá sesión; si no, creala" en vez de un formulario de texto libre. Esto va en detalle en `USER-FLOWS.md`.

### Booking
Reserva de un servicio en un intervalo concreto.

Campos: `id`, `business_id`, `service_id`, `customer_id`, `professional_id`, `starts_at`, `ends_at`, `status` (enum: `confirmada` | `cancelada` | `completada` | `ausente`), snapshots de nombre/teléfono/email del cliente, snapshot del nombre y duración del servicio, snapshot de precio/moneda si aplica, `cancellation_token_hash`, timestamps y `cancelled_at` opcional.

Reglas:
- Pertenece a un negocio, servicio y cliente; los tres deben corresponder al mismo negocio.
- `ends_at` debe ser posterior a `starts_at`.
- Los instantes se almacenan de forma inequívoca (por ejemplo UTC) y se muestran en la zona horaria del negocio.
- Los snapshots conservan los datos relevantes del momento de la reserva, aunque luego cambien el cliente o servicio.
- La reserva se confirma automáticamente solo después de la validación final en servidor.
- Una reserva cancelada no ocupa disponibilidad.
- No borrar físicamente reservas para representar cancelaciones o ausencias.
- La creación debe ser atómica frente a solicitudes concurrentes.
- El token de cancelación debe ser aleatorio, no predecible y almacenarse como hash; no usar el ID de reserva como secreto.

### AvailabilityRule
Regla recurrente de disponibilidad semanal de la agenda única.

Campos: `id`, `business_id`, `weekday`, `start_time`, `end_time`, `is_active`.

Reglas:
- Las horas se interpretan en la zona horaria del negocio.
- Debe admitir más de una franja por día (por ejemplo mañana y tarde).
- El inicio debe ser anterior al fin.
- La convención de numeración de días debe documentarse y aplicarse consistentemente.

### AvailabilityException
Excepción puntual a la disponibilidad habitual.

Campos: `id`, `business_id`, `starts_at`, `ends_at`, `type` (bloqueo o disponibilidad especial), `reason` opcional, `created_at`.

Reglas:
- Puede representar cierre, bloqueo o una disponibilidad especial.
- Se interpreta según la zona horaria del negocio.
- No puede habilitar intervalos que se superpongan con reservas confirmadas.
- El alcance exacto de excepciones en el MVP queda pendiente.

### Subscription
Estado comercial que habilita el acceso al servicio.

Campos: `id`, `business_id`, `provider`, `provider_customer_id` opcional, `provider_subscription_id` opcional, `plan_code`, `status`, `trial_started_at`, `trial_ends_at`, período actual opcional, `cancel_at_period_end` opcional y timestamps.

Reglas:
- La prueba inicial dura **14 días** y no requiere tarjeta (actualizado 2026-12-23; reemplaza el valor anterior de 7 días).
- Al vencer sin método de pago cargado, el negocio pasa automáticamente a un plan gratuito limitado (no se suspende ni se borra nada).
- Pago fallido: 3 días de gracia con reintento automático; si sigue fallando, mismo tratamiento que trial vencido.
- El estado de acceso se valida en servidor.
- Los IDs externos no reemplazan al ID interno.
- El modelo debe permitir cambiar de proveedor de pagos.
- Proveedor de pagos: Mercado Pago. Proveedor de email transaccional: Resend.
- Los estados y el período de gracia se detallarán en BILLING.md.

### PaymentEvent
Evento recibido de un proveedor de pagos.

Campos: `id`, `business_id`, `provider`, `provider_event_id`, `event_type`, `processing_status`, `received_at`, `processed_at` opcional.

Reglas:
- La combinación de proveedor e ID de evento es única.
- Eventos repetidos no producen efectos duplicados.
- No guardar datos de tarjetas ni secretos del proveedor.
- Guardar solo información necesaria para auditoría y conciliación.

### Notification
Mensaje operativo pendiente o enviado.

Campos: `id`, `business_id`, `booking_id` opcional, `channel` (email en MVP), `recipient`, `template_key`, `status`, `attempt_count`, `created_at`, `sent_at` opcional.

Reglas:
- El envío no forma parte de la transacción crítica de reserva.
- Reintentos no crean reservas duplicadas.
- Evitar conservar contenido personal innecesario.

## 3. Relaciones

- User 1:N Business (la interfaz del MVP puede limitar a un negocio por usuario).
- Business 1:N Service.
- Business 1:N Customer.
- Business 1:N Booking.
- Business 1:N AvailabilityRule.
- Business 1:N AvailabilityException.
- Business 1:N Subscription (para conservar historial si se decide).
- Business 1:N PaymentEvent.
- Service 1:N Booking.
- Customer 1:N Booking.
- Booking 1:N Notification.

## 4. Diagrama conceptual

```mermaid
erDiagram
    USER ||--o{ BUSINESS : owns
    BUSINESS ||--o{ SERVICE : offers
    BUSINESS ||--o{ CUSTOMER : has
    BUSINESS ||--o{ BOOKING : receives
    BUSINESS ||--o{ AVAILABILITY_RULE : defines
    BUSINESS ||--o{ AVAILABILITY_EXCEPTION : overrides
    BUSINESS ||--o{ SUBSCRIPTION : has
    BUSINESS ||--o{ PAYMENT_EVENT : records
    SERVICE ||--o{ BOOKING : booked_as
    CUSTOMER ||--o{ BOOKING : makes
    BOOKING ||--o{ NOTIFICATION : triggers
```

## 5. Integridad y reglas críticas

### Aislamiento de datos
Toda entidad operativa debe estar asociada a `business_id`, directamente o mediante una relación verificable. Toda consulta y mutación privada debe comprobar en servidor que el usuario tiene acceso al negocio. Si se usa seguridad por fila en la base de datos, debe reforzar el control, no sustituir la validación de dominio.

### Prevención de reservas superpuestas
Antes de confirmar, el servidor comprueba:
1. El negocio acepta reservas.
2. El servicio pertenece al negocio y está activo.
3. La fecha y hora son válidas.
4. El intervalo cae dentro de la disponibilidad.
5. No existe un bloqueo superpuesto.
6. No existe otra reserva activa que ocupe ese intervalo.

La validación y escritura deben ser atómicas. Consultar disponibilidad desde el navegador no es suficiente. La estrategia concreta (transacción, bloqueo o restricción de exclusión) se definirá en ARCHITECTURE.md.

### Fechas y zonas horarias
- Guardar instantes de reserva en formato inequívoco.
- Guardar la zona horaria IANA del negocio.
- Interpretar reglas semanales en hora local.
- Convertir al mostrar datos.
- Probar límites de día, cambios estacionales y horas ambiguas cuando correspondan.

### Historial
Mantener reservas canceladas, completadas y ausentes mediante estados y marcas temporales. Los snapshots permiten interpretar el historial aunque se modifiquen servicios o datos del cliente.

## 6. Índices y restricciones conceptuales

La implementación debería contemplar:
- Índice único para `Business.slug`.
- Índices por `business_id` en entidades operativas.
- Índice de reservas por negocio y rango de fechas.
- Índice de reservas por cliente.
- Índice único por proveedor e ID de evento de pago.
- Duración positiva y fin posterior al inicio.
- Mecanismo transaccional o restricción para impedir reservas superpuestas.

Los tipos y nombres concretos se definirán con la base de datos elegida.

## 7. Fuera del MVP

No implementar anticipadamente entidades completas para:
- Múltiples profesionales o staff.
- Sucursales.
- Recursos compartidos (salas, equipos, vehículos).
- Cupones y promociones.
- Pagos por reserva.
- Mensajería omnicanal.
- Integraciones con calendarios externos.
- Facturación fiscal.

La arquitectura puede evolucionar para soportarlos, pero no agregar abstracciones sin un caso de uso validado.

## 8. Decisiones pendientes

- Base de datos y estrategia de migraciones.
- Proveedor de autenticación.
- Si habrá un historial de auditoría independiente.
- Regla para reutilizar clientes existentes.
- Política de retención y anonimización.
- Anticipación mínima/máxima para reservar y cancelar.
- Si AvailabilityException entra en la primera entrega.
- Tratamiento exacto de precios opcionales.
- Ciclo de vida definitivo de suscripciones.


## Actualización del modelo de dominio — decisiones posteriores

Esta sección reemplaza el modelo previo de una agenda única por negocio y la exclusión de múltiples profesionales.

### Entidades y relaciones nuevas/actualizadas

**User:** identidad autenticada. Puede ser administrador, profesional o superadmin. El rol superadmin es global y nunca puede asignarlo un administrador de negocio.

**BusinessMembership:** vincula User con Business y define rol de negocio (owner/admin/professional), estado e invitación. El dueño tiene control completo; los profesionales acceden solo al alcance autorizado.

**ProfessionalProfile:** perfil público y operativo asociado a una membresía profesional. Incluye nombre visible, biografía/foto opcionales, estado y orden. Desactivar impide nuevas reservas, pero conserva historial. Incluye además:
- `has_autonomy` (boolean, default `false`): toggle único que habilita crear bloqueos propios, modificar sus propios horarios y cancelar sus turnos. Marcar un turno como completado/ausente **no** depende de este toggle, siempre está permitido.
- `min_advance_hours`, `max_advance_days`, `cancellation_window_hours`: configurables por profesional (no por negocio). Valores sugeridos al crear el perfil: 2 horas, 60 días, 12 horas respectivamente; el admin puede editarlos.

**ProfessionalService:** relación entre profesional y servicio. Solo profesionales activos asignados a un servicio aparecen como opciones.

**Booking:** ahora requiere professional_id. La reserva se asigna a una agenda profesional concreta. Para «Cualquier profesional disponible», el sistema encuentra y asigna, mediante **reparto equilibrado de carga** (no siempre el mismo profesional), un profesional elegible durante la confirmación; nunca persiste una reserva sin profesional asignado.

**AvailabilityRule:** regla semanal asociada a professional_id, con varias franjas por día.

**AvailabilityException:** bloqueo o disponibilidad especial con professional_id opcional. Nulo significa que afecta a todo el negocio; informado significa que afecta solo a esa agenda. Debe registrar quién creó la excepción. Antes de bloquear, detectar reservas afectadas y exigir resolución.

**BookingPage:** configuración de página pública por negocio: plantilla, logo, banner, colores, opciones de distribución, estado borrador/publicado. Solo admite opciones validadas; no HTML/CSS arbitrario.

**Plan:** catálogo configurable por superadmin con código, nombre, precio, moneda, máximo de profesionales, funcionalidades y estado.

**Subscription:** una suscripción comercial por negocio; puede conservar historial, pero como máximo una activa/trial. Los profesionales no tienen suscripción propia y los clientes no pagan.

**AuditLog:** registra acciones sensibles, actor, negocio cuando corresponda, entidad afectada, metadatos mínimos y fecha. Incluir cambios de permisos, bloqueos que afectan reservas, operaciones de superadmin y cambios de suscripción.

### Relaciones actualizadas
- User N:M Business mediante BusinessMembership.
- Business 1:N ProfessionalProfile.
- ProfessionalProfile N:M Service mediante ProfessionalService.
- ProfessionalProfile 1:N Booking.
- ProfessionalProfile 1:N AvailabilityRule.
- Business 1:N AvailabilityException, con profesional opcional.
- Business 1:1 BookingPage.
- Business 1:N Subscription para historial, con una sola activa/trial.
- Plan 1:N Subscription.
- User 1:N AuditLog.

### Invariantes actualizadas
1. Cada reserva pertenece a un negocio, profesional, servicio y cliente del mismo negocio.
2. El profesional debe estar activo y habilitado para el servicio.
3. La prevención de solapamientos se aplica por agenda profesional, no globalmente al negocio.
4. Un bloqueo global excluye disponibilidad de todos los profesionales; un bloqueo individual afecta solo al profesional correspondiente.
5. Una reserva confirmada nunca queda sin profesional asignado.
6. El administrador accede a todo su negocio; el profesional solo a su alcance; superadmin tiene rol global separado.
7. El plan limita profesionales del negocio. El conteo incluye profesionales activos **+ invitaciones pendientes** (una invitación reserva una plaza). Los límites tentativos son 1, 5 y 15 y todavía no son definitivos. Si un negocio baja de plan y supera el nuevo límite, los profesionales excedentes se desactivan automáticamente (el admin los reactiva manualmente si vuelve a subir de plan).
8. **Actualizado (2026-12-23):** el cliente requiere cuenta propia (`user_id`), identificada por email exacto. Los datos personales solo se exponen en el contexto seguro de su reserva y a usuarios autorizados.

### Disponibilidad y concurrencia
La validación final debe verificar servicio activo, relación ProfessionalService activa, profesional activo, reglas semanales, excepciones, bloqueos globales e individuales, y ausencia de reservas superpuestas. La comprobación y escritura deben ser atómicas por profesional. Para «Cualquier profesional», se debe seleccionar y bloquear/validar una agenda elegible dentro de la misma operación transaccional; si ninguna sigue libre, responder con conflicto recuperable.

### Modelo comercial
Una única suscripción por Business. Plan define límite de profesionales y precio. El usuario profesional no paga individualmente. **Customer sí requiere User** (ver actualización de la entidad Customer arriba). El estado de suscripción se aplica al negocio completo.

### Decisiones técnicas pendientes
Proveedor de autenticación e invitaciones; política exacta de permisos; conteo de profesionales para límites; tamaño de intervalos y buffers; reglas de anticipación; retención; proveedor de pagos/email; estrategia transaccional para asignación de «cualquier profesional».

## Actualización — Fase 16 (24/12/2026): datos de marketplace

### Category (nueva)
- `slug`, `name`, `icon` (clave que el front mapea a un ícono), `sort_order`. Lectura pública.
- Categorías iniciales: peluquería, barbería, uñas, estética, masajes, psicología, salud, entrenamiento.

### Business (campos nuevos)
- `category_id` → Category (una categoría principal por negocio).
- `address`, `city`, `latitude`, `longitude` — ubicación para el mapa y "cerca tuyo". Un negocio sin coordenadas no aparece en el mapa.
- `cover_image_url` — portada de la card y de la página pública.
- `is_featured` — aparece en "Recomendados". Solo lo decide el superadmin.
- `terms_accepted_at` — cuándo el dueño aceptó términos y condiciones al registrar el negocio.

### Review (nueva)
- Una por turno completado (`booking_id` único), con `rating` 1–5, `comment` opcional y `reviewer_name` (snapshot "Nombre I.", nunca el nombre completo).
- Lectura pública solo de reseñas de negocios activos y solo de las columnas no sensibles (anon/authenticated no ven `customer_id` ni `booking_id`). Escritura desde la app: pendiente (fase futura).
- `business_rating_summary` (vista, security invoker): promedio y cantidad por negocio.

### Invariantes nuevas
- `status`, `is_featured` y `owner_user_id` de un negocio solo los cambia el superadmin o el backend con service role (trigger `protect_business_admin_fields`). Corrige un hueco de la Fase 12: el dueño de un negocio `pending` podía activarlo él mismo llamando a la API.
- El rol `service_role` necesita permisos DML explícitos sobre las tablas de `public` (migración 0018); sin ellos, todo lo que corre en el servidor con la service role key falla.
