# USER FLOWS — Flujos principales

**Estado:** borrador inicial

## Decisiones confirmadas
- Confirmación automática al validar y guardar la reserva en servidor.
- Nombre, teléfono y email obligatorios.
- Cancelación del cliente mediante enlace seguro.
- Una agenda por negocio en el MVP.

## A. Registro del negocio
1. El administrador crea una cuenta e inicia sesión.
2. Se crea el negocio asociado a esa identidad.
3. Comienza la prueba gratuita de 7 días sin tarjeta.
4. El usuario accede a la configuración inicial.

El email debe ser válido y único para la identidad. Si falla la creación del negocio, el sistema debe permitir retomar el proceso sin duplicar cuentas.

## B. Configuración de la agenda
1. El administrador define nombre, descripción y contacto del negocio.
2. Confirma la zona horaria IANA.
3. Crea al menos un servicio con nombre y duración.
4. Define horarios habituales de atención.
5. Revisa y publica la página pública.

La configuración puede guardarse incompleta. Sin servicio activo y disponibilidad válida, no se ofrecen turnos.

## C. Reserva pública
1. El cliente abre el enlace público del negocio.
2. Selecciona un servicio y una fecha.
3. El sistema muestra los horarios disponibles.
4. El cliente selecciona un horario.
5. Completa nombre, teléfono y email.
6. Confirma la reserva.
7. El servidor valida nuevamente negocio, servicio, disponibilidad y ausencia de superposición.
8. Si todo es válido, registra la reserva atómicamente y la confirma automáticamente.
9. Se muestra una confirmación y se envía un email con los datos del turno y un enlace seguro de cancelación.

La disponibilidad mostrada previamente no garantiza el turno hasta que el servidor confirma. Dos solicitudes simultáneas no pueden generar reservas incompatibles. Un fallo de email no debe deshacer ni duplicar la reserva.

## D. Cancelación por el cliente
1. El cliente abre el enlace seguro recibido por email.
2. El servidor valida el token asociado a la reserva.
3. Se muestran los datos mínimos del turno.
4. El cliente confirma la cancelación.
5. El servidor valida la política de cancelación y cambia el estado a cancelado.
6. Se informa el resultado y se libera el horario si corresponde.

El token debe ser aleatorio, no predecible, limitado a esa reserva y almacenado de forma segura (preferentemente como hash). Repetir una cancelación no debe causar estados inconsistentes. La anticipación mínima permitida para cancelar queda pendiente.

## E. Gestión diaria
1. El administrador inicia sesión y abre la agenda.
2. Consulta turnos por fecha.
3. Abre una reserva para ver sus detalles.
4. Puede cancelarla, reprogramarla o marcarla completada/ausente.
5. El servidor valida que la reserva pertenezca a su negocio.

La reprogramación debe validar el nuevo horario antes de liberar el anterior. Los cambios relevantes deben conservar actor y fecha para auditoría básica.

## F. Prueba y suscripción
1. La prueba comienza al activar la cuenta y dura 7 días.
2. Al vencer, si no existe suscripción activa, el servidor bloquea nuevas reservas.
3. El administrador conserva acceso a cuenta, suscripción e historial permitido.
4. La página pública informa que no acepta nuevas reservas.
5. Una suscripción confirmada restablece la posibilidad de reservar.

La activación paga depende de una notificación verificada del proveedor, no del retorno del navegador. Los eventos repetidos deben procesarse de forma idempotente. La retención de datos y el período de gracia quedan pendientes.

## Estados de reserva
- `confirmed`: confirmada automáticamente.
- `cancelled`: cancelada por cliente o negocio.
- `completed`: servicio realizado.
- `no_show`: cliente ausente.

## Decisiones pendientes
- Anticipación mínima y máxima para reservar.
- Anticipación mínima para cancelar.
- Si la reprogramación por el cliente entra en el MVP.
- Bloqueos y excepciones de disponibilidad en la primera entrega.
- Política de retención después del vencimiento.
- Comportamiento ante fallos de email o del proveedor de pagos.
