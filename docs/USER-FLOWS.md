# USER FLOWS — Flujos principales

**Estado:** borrador inicial

## Decisiones confirmadas
- Confirmación automática al validar y guardar la reserva en servidor.
- Nombre, teléfono y email obligatorios (asociados a la cuenta del cliente).
- Cancelación del cliente mediante enlace seguro.

> **Nota:** las secciones A–F que siguen a continuación describen el flujo original de una sola agenda por negocio, sin cuenta de cliente y con trial de 7 días. Quedan **reemplazadas** por la sección "Actualización de flujos — decisiones posteriores" más abajo (múltiples profesionales, cliente con cuenta, trial de 14 días). Se mantienen aquí solo como referencia histórica.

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


## Actualización de flujos — decisiones posteriores

Esta sección reemplaza el flujo anterior de una sola agenda por negocio.

### A. Administración del negocio y equipo
1. El dueño registra su cuenta y se crea un negocio con trial de 14 días sin tarjeta *(actualizado 2026-12-23, antes 7)*.
2. Configura datos, zona horaria, página pública y servicios.
3. Crea perfiles de profesionales, asigna servicios y envía invitaciones individuales.
4. Cada profesional acepta la invitación y accede con su propio usuario.
5. El administrador configura horarios, permisos y disponibilidad.
6. El administrador puede desactivar un profesional sin borrar historial.

### B. Página pública
La página funciona como vidriera digital con identidad, banner, descripción, servicios, profesionales, contacto y CTA «Reservar turno» visible inmediatamente. Desde el panel se personalizan logo, banner, colores, plantilla y distribución básica; se previsualiza en móvil/escritorio, se guarda borrador y se publica. Cada negocio obtiene URL pública, enlace directo a reservar y QR descargable. Dominios propios quedan para una fase posterior.

### C. Reserva progresiva de cuatro pasos
Se muestra una sola etapa por vez, con progreso y transiciones breves.

1. **Servicio:** mostrar servicios activos con duración y precio si existe. Al seleccionar, avanzar cuando sea natural.
2. **Profesional:** mostrar únicamente profesionales activos habilitados para el servicio y la opción «Cualquier profesional disponible».
3. **Fecha y horario:** consultar disponibilidad de la agenda elegida o del conjunto de profesionales elegibles. Excluir reservas, descansos, bloqueos individuales y bloqueos de todo el negocio.
4. **Datos y confirmación:** si el cliente no tiene sesión iniciada, pedir email → iniciar sesión (si ya existe cuenta) o crear cuenta (si es nuevo) → una vez autenticado, completar/confirmar nombre y teléfono si faltan; mostrar resumen final con servicio, profesional asignado, fecha, hora, duración y precio si existe. Confirmar. *(actualizado 2026-12-23: el cliente requiere cuenta propia, ver DOMAIN-MODEL.md)*

El cliente puede volver atrás sin perder selecciones. Si cambia servicio o profesional, recalcular disponibilidad y limpiar solo selecciones incompatibles. Mostrar estados de carga, error y falta de disponibilidad. El avance automático no debe sorprender ni impedir revisar la selección. Respetar teclado, lectores de pantalla y preferencia de movimiento reducido.

Para «Cualquier profesional», el servidor debe asignar un profesional elegible dentro de la operación de confirmación. Si el horario se ocupa antes de guardar, informar y permitir elegir otro. La reserva solo queda confirmada después de validación final y escritura atómica.

### D. Panel del administrador
Al entrar, mostrar listado de solicitudes/próximos turnos y acceso inmediato a calendario. Permitir alternar entre ambas vistas y filtrar por fecha, estado y profesional. Desde navegación se accede a equipo, servicios, disponibilidad/bloqueos, página pública y suscripción.

### E. Panel del profesional
El profesional inicia sesión y ve su propia agenda y turnos. Puede consultar los datos de cliente necesarios y gestionar sus reservas o bloqueos solo según los permisos otorgados. No accede a facturación, configuración global ni agendas ajenas.

### F. Bloqueos
El administrador selecciona un profesional o todo el negocio, define día completo o rango horario y agrega un motivo opcional. El sistema detecta reservas afectadas y exige resolverlas antes de aplicar el bloqueo. Los bloqueos guardados desaparecen de la disponibilidad pública.

### G. Suscripción — actualizado 2026-12-23
Una sola suscripción por negocio, pagada por el dueño. Los planes tienen límites tentativos de 1, 5 y 15 profesionales (cuenta activos + invitaciones pendientes); precios y límites definitivos pendientes. Profesionales y clientes no pagan individualmente. Al intentar superar el límite del plan vigente se impiden nuevas altas hasta cambiar de plan o liberar capacidad, sin borrar datos. Si el negocio **baja de plan** y queda con más profesionales activos que el nuevo límite, los excedentes se desactivan automáticamente (reactivables manualmente si vuelve a subir de plan). Trial de 14 días sin tarjeta; al vencer sin pago, downgrade automático a plan gratuito limitado; pago fallido da 3 días de gracia antes del mismo downgrade.
