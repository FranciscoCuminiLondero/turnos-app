# MVP OPEN DECISIONS — Pendientes para cerrar el alcance

**Estado:** lista de decisiones abiertas  
**Última actualización:** 2026-12-23

Este documento reúne las decisiones que todavía faltan para congelar el MVP. Las recomendaciones son propuestas para discutir, no decisiones aprobadas. Los puntos marcados **✅ Resuelto** ya están decididos; el resto sigue abierto.

## Prioridad 1 — Reglas centrales de reservas

### 1. Anticipación para reservar — ✅ Resuelto
- **Configurable por profesional**, no por negocio: cada profesional define su propia anticipación mínima y máxima.
- Valores sugeridos por defecto al cargar un profesional nuevo: mínimo 2 horas, máximo 60 días. El admin puede editarlos desde el panel.

### 2. Cancelación y reprogramación — ✅ Resuelto
- **Configurable por profesional** (igual que el punto anterior). Valor sugerido por defecto: hasta 12 horas antes.
- Reprogramación queda **fuera del MVP**: el cliente cancela y vuelve a reservar.

### 3. Duración, intervalos y buffers — ✅ Resuelto
- Intervalos de 15 minutos.
- Buffer opcional, configurable por servicio.
- Horarios superpuestos nunca permitidos para un mismo profesional.

### 4. Asignación «Cualquier profesional disponible» — ✅ Resuelto
- Reparto equilibrado entre los profesionales disponibles en ese horario (se evita favorecer siempre al mismo).
- La asignación final ocurre en servidor dentro de una operación atómica (sigue siendo un requisito técnico, no cambia).

### 5. Bloqueos que afectan reservas existentes — ✅ Resuelto
- El sistema **rechaza** el bloqueo si hay turnos confirmados en ese rango. El admin debe cancelar/reprogramar esos turnos uno por uno antes de poder guardar el bloqueo.

## Prioridad 2 — Operación del negocio

### 6. Permisos de profesionales
Definir qué acciones pueden realizar:
- Ver datos de clientes de sus propios turnos.
- Marcar turno completado o ausente.
- Cancelar o reprogramar sus turnos.
- Crear bloqueos propios.
- Modificar su disponibilidad semanal.
- Ver calendario de otros profesionales.

✅ **Resuelto:**
- Crear bloqueos propios, modificar horarios propios y cancelar turnos se agrupan en **un único toggle por profesional** ("Profesional con autonomía"), desactivado por defecto al cargar un profesional nuevo.
- Marcar turno completado/ausente: **siempre permitido**, no depende del toggle de autonomía (es información operativa básica de su propia agenda).
- Ver su propia agenda y consultar clientes de sus turnos: siempre permitido.
- Gestionar servicios, invitar profesionales y configurar suscripción: nunca permitido al profesional.
- Ver calendario de otros profesionales: nunca permitido.

### 7. Conteo de profesionales por plan — ✅ Resuelto (conteo)
- Cuentan profesionales activos **+ invitaciones pendientes** (una invitación reserva una plaza para evitar sobreventa del límite).
- Límites tentativos de planes: 1, 5 y 15. **Siguen sin validar.**

### 8. Clientes y datos repetidos — ✅ Resuelto
- El cliente se identifica por **email exacto, y tiene un usuario creado** (cuenta propia, no solo un formulario de texto libre). Esto implica que el flujo de reserva requiere que el cliente tenga o cree una cuenta antes del paso 4 ("Datos y confirmación"), en vez de solo tipear sus datos cada vez.
- **Nota de impacto:** esto cambia el paso 4 del flujo de reserva progresiva — hay que definir si el login/registro del cliente ocurre como paso previo, o integrado dentro del mismo paso 4 (ej: "ingresá tu email" → si ya existe pide contraseña, si no existe pide crear cuenta).

### 9. Estados de reserva y acciones — ✅ Resuelto (estados) / ✅ Resuelto (email)
- Estados: **Confirmada, Cancelada, Completada, Ausente.**
- El cliente **siempre** recibe un email automático cuando el negocio cancela su turno (ver punto 12 para el proveedor de email).
- Reprogramación: no aplica, está fuera del MVP (ver punto 2).

## Prioridad 3 — Suscripción y comunicaciones

### 10. Vencimiento del trial y período de gracia — ✅ Resuelto (duración y qué pasa al vencer)
- Duración del trial: **14 días**.
- Al vencer sin método de pago cargado: el negocio **pasa automáticamente a un plan gratuito limitado** (no se bloquea ni se borra nada). No se pierde acceso ni datos.
- Pago de suscripción fallido (tarjeta rechazada, etc.): **3 días de gracia con reintento automático**; si sigue fallando, mismo tratamiento que el trial vencido (downgrade a plan gratuito limitado).
- **Sigue abierto:** qué incluye exactamente el "plan gratuito limitado" (cuántos profesionales, si mantiene la página pública activa, etc.) — depende de que primero se definan los límites de los 3 planes (ver punto 7).

### 11. Cobros — ✅ Resuelto (proveedor)
- Proveedor de pagos: **Mercado Pago**.
- **Sigue abierto:** mensual/anual, factura, reintentos más allá de los 3 días de gracia, cancelación y reembolsos. Los precios de los tres planes todavía no están aprobados; se mantienen configurables desde superadmin.

### 12. Emails — ✅ Resuelto (proveedor)
- Proveedor: **Resend**.
- **Sigue abierto:** remitente y plantillas mínimas (invitación profesional, confirmación de reserva, cancelación, avisos de trial/suscripción). El requisito de que un fallo de envío no pierda el turno se mantiene como regla técnica, ya acordada.

## Prioridad 4 — Experiencia visual y publicación

### 13. Página pública
Confirmar:
- Qué plantillas iniciales se ofrecen.
- Campos opcionales de negocio y profesional.
- Si el precio del servicio se muestra siempre que exista.
- Si se permite ocultar un profesional de la página sin desactivar su agenda.
- Reglas de tamaño/formato para logo y banner.

Propuesta: 3 o 4 plantillas, campos opcionales, precios visibles cuando estén configurados y controles de imagen con tamaño/formato limitado.

### 14. Panel administrativo
Definir:
- Vista inicial: listado, calendario o ambas en una composición.
- Calendario por día/semana y si existe vista mensual.
- Qué significa «solicitados» si las reservas se confirman automáticamente.
- Acciones rápidas disponibles en cada turno.

Propuesta: inicio con listado de próximos turnos y selector claro a calendario semanal; usar «Próximos turnos» en lugar de «Solicitudes pendientes» mientras no haya aprobación manual.

### 15. Dominio y marca — ✅ Resuelto (nombre)
- Nombre del producto: **Tu Turno**.
- **Sigue abierto:** dominio concreto a registrar (ej. tuturno.com.ar / tuturno.app).
- El MVP tendrá URL pública bajo el dominio de la plataforma y QR descargable. Dominios personalizados se dejan para una fase posterior.
- Incluir atribución discreta «Desarrollado por Francisco Cumini · Volk» con enlace a https://volk-softwares.com.

## Prioridad 5 — Decisiones técnicas antes de implementar

Estas decisiones se toman después de inspeccionar el repositorio y dependencias actuales:
- Base de datos, migraciones y estrategia de concurrencia.
- Autenticación e invitaciones de profesionales.
- Autorización multi-tenant y políticas de fila.
- Almacenamiento seguro de logos y banners.
- Proveedor de email y pagos.
- Hosting, variables de entorno, backups, logs y monitoreo.
- Estrategia de pruebas unitarias, integración y end-to-end.

## Criterio para considerar el MVP definido

El MVP se considera suficientemente definido cuando:
1. Las reglas de reserva, cancelación, disponibilidad y bloqueos están cerradas.
2. Los permisos de administrador y profesional están definidos.
3. Los límites comerciales y comportamiento del trial están acordados (los precios pueden seguir configurables).
4. Las pantallas y estados principales están descritos en UX-UI.md.
5. La arquitectura y seguridad son compatibles con el repositorio real.
6. Existe una lista explícita de funcionalidades fuera del MVP.
