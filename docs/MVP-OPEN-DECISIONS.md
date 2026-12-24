# MVP OPEN DECISIONS — Pendientes para cerrar el alcance

**Estado:** lista de decisiones abiertas  
**Última actualización:** 2026-12-23

Este documento reúne las decisiones que todavía faltan para congelar el MVP. Las recomendaciones son propuestas para discutir, no decisiones aprobadas.

## Prioridad 1 — Reglas centrales de reservas

### 1. Anticipación para reservar
- ¿Con cuánta anticipación mínima se puede reservar?
- ¿Hasta cuántos días/semanas hacia adelante?
- Propuesta inicial: mínimo 2 horas y máximo 60 días, configurable por negocio.

### 2. Cancelación y reprogramación
- ¿Hasta cuánto tiempo antes puede cancelar el cliente desde el enlace?
- ¿Puede reprogramar desde ese mismo enlace o solo cancelar?
- Propuesta MVP: permitir cancelar hasta 12 horas antes; reprogramación solo desde el negocio. El valor debe ser configurable por negocio o plan.

### 3. Duración, intervalos y buffers
- ¿Los horarios se ofrecen en intervalos fijos (por ejemplo cada 15 minutos) o se calculan según duración del servicio?
- ¿Se permite tiempo de preparación/limpieza entre turnos?
- Propuesta: intervalos configurables por negocio, con valor inicial de 15 minutos; buffer opcional por servicio o profesional si se valida como necesario.

### 4. Asignación «Cualquier profesional disponible»
- Si varios profesionales pueden atender el mismo horario, ¿cómo se elige?
- Propuesta: asignar al primer profesional elegible según una regla estable de distribución; evitar siempre favorecer al mismo profesional. Puede definirse round-robin o menor carga diaria.
- La asignación final debe ocurrir en servidor dentro de una operación atómica.

### 5. Bloqueos que afectan reservas existentes
- ¿El administrador puede crear un bloqueo sobre turnos ya confirmados?
- Propuesta: advertir y exigir cancelar/reprogramar las reservas afectadas antes de guardar el bloqueo. Nunca ocultarlas silenciosamente.

## Prioridad 2 — Operación del negocio

### 6. Permisos de profesionales
Definir qué acciones pueden realizar:
- Ver datos de clientes de sus propios turnos.
- Marcar turno completado o ausente.
- Cancelar o reprogramar sus turnos.
- Crear bloqueos propios.
- Modificar su disponibilidad semanal.
- Ver calendario de otros profesionales.

Propuesta: permisos mínimos por defecto; el profesional ve solo su agenda, puede marcar estados y gestionar bloqueos propios si el administrador lo habilita. No ve otros profesionales ni facturación.

### 7. Conteo de profesionales por plan
- ¿Cuenta profesionales activos, perfiles creados o invitaciones pendientes?
- Propuesta: cuentan perfiles activos; invitaciones pendientes reservan una plaza para evitar sobreventa del límite.
- Límites tentativos de planes: 1, 5 y 15. Deben validarse.

### 8. Clientes y datos repetidos
- Si una persona vuelve a reservar, ¿se reutiliza el cliente por email/teléfono dentro del mismo negocio?
- Propuesta: buscar coincidencia exacta de email normalizado dentro del negocio y permitir actualizar teléfono/nombre, sin fusionar automáticamente registros ambiguos.

### 9. Estados de reserva y acciones
Confirmar si los estados iniciales serán:
- Confirmada.
- Cancelada.
- Completada.
- Ausente.

Definir si el cliente recibe email cuando el negocio cancela o reprograma.

## Prioridad 3 — Suscripción y comunicaciones

### 10. Vencimiento del trial y período de gracia
- ¿Cuántos días se conservan los datos tras vencer?
- ¿Durante cuánto tiempo puede el negocio reactivar?
- Propuesta: al vencer se bloquean nuevas reservas, pero el administrador mantiene acceso de lectura y facturación durante 30 días antes de cualquier proceso de eliminación/anónimo. La retención definitiva requiere revisión legal y de privacidad.

### 11. Cobros
- Confirmar Mercado Pago como proveedor inicial o evaluar otra opción.
- Definir mensual/anual, factura, mora, reintentos, cancelación y reembolsos.
- Los precios de los tres planes todavía no están aprobados. Mantenerlos configurables desde superadmin.

### 12. Emails
- Elegir proveedor de email transaccional.
- Definir remitente y plantillas mínimas: invitación profesional, confirmación de reserva, cancelación, cambio de turno y avisos de trial/suscripción.
- Los emails no deben ser requisito para completar la transacción de reserva; un fallo de envío no debe perder el turno.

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

### 15. Dominio y marca
- Definir nombre y dominio del producto.
- El MVP tendrá URL pública bajo el dominio de la plataforma y QR descargable.
- Dominios personalizados se dejan para una fase posterior.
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
