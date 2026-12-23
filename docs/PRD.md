# PRD — Requerimientos del producto

**Estado:** borrador inicial  
**Versión:** 0.1  
**Última actualización:** 2026-12-23

## 1. Objetivo

Definir el alcance funcional de la primera versión utilizable de la plataforma de turnos.

El MVP debe permitir que un profesional o pequeño negocio configure una agenda y reciba reservas online, mientras que sus clientes puedan consultar disponibilidad y solicitar turnos sin crear una cuenta.

## 2. Usuarios y permisos

### Administrador del negocio

Es el propietario de la cuenta. Puede:

- Gestionar los datos del negocio.
- Configurar servicios.
- Configurar horarios y disponibilidad.
- Consultar y administrar reservas.
- Consultar clientes.
- Gestionar su suscripción.

### Cliente final

No necesita registrarse para reservar. Puede:

- Consultar servicios.
- Consultar disponibilidad.
- Solicitar un turno.
- Consultar o cancelar una reserva mediante un mecanismo seguro definido por el producto.

En el MVP no se contempla un panel de cuenta para clientes.

## 3. Requerimientos funcionales

### RF-01 — Registro e inicio de sesión

El sistema debe permitir que un administrador cree una cuenta e inicie/cierre sesión de forma segura.

**Aceptación:**
- Los campos obligatorios se validan.
- Los errores se muestran de forma comprensible.
- Las rutas privadas requieren sesión.
- Un usuario no puede acceder a información de otra cuenta de negocio.

### RF-02 — Configuración del negocio

El administrador puede definir nombre comercial, descripción opcional, datos de contacto, zona horaria y slug público.

**Aceptación:**
- El slug es único.
- La página pública utiliza ese identificador.
- La zona horaria se guarda explícitamente; no se debe asumir que todos los usuarios están en la misma zona.

### RF-03 — Servicios

El administrador puede crear, editar, activar y desactivar servicios.

Cada servicio incluye como mínimo:
- Nombre.
- Descripción opcional.
- Duración en minutos.
- Estado activo/inactivo.

El precio del servicio queda como campo opcional y su tratamiento se definirá en el modelo de dominio.

**Aceptación:**
- No se puede reservar un servicio inactivo.
- La duración debe ser válida y mayor que cero.
- Los cambios no deben alterar retrospectivamente la información histórica de reservas ya creadas.

### RF-04 — Horarios y disponibilidad

El administrador puede configurar días y franjas horarias de atención, además de bloqueos o excepciones.

**Aceptación:**
- No se ofrecen horarios fuera de la disponibilidad configurada.
- No se ofrecen horarios pasados.
- Se respeta la duración del servicio.
- Se excluyen turnos existentes y bloqueos.
- Se considera la zona horaria del negocio.

### RF-05 — Página pública

Cada negocio dispone de una página pública accesible mediante un enlace único.

Debe mostrar:
- Nombre del negocio.
- Servicios activos.
- Información básica de atención.
- Disponibilidad reservable.

**Aceptación:**
- La página no expone información privada del negocio ni de sus clientes.
- Solo muestra servicios y horarios disponibles.
- Debe ser usable desde dispositivos móviles.

### RF-06 — Crear reserva

El cliente puede seleccionar servicio, fecha, horario e ingresar sus datos de contacto.

Datos mínimos:
- Nombre.
- Medio de contacto (email o teléfono; la regla exacta se definirá en UX).
- Servicio.
- Fecha y hora seleccionadas.

**Aceptación:**
- El servidor vuelve a validar la disponibilidad al confirmar.
- Dos solicitudes concurrentes no pueden reservar el mismo espacio.
- Se informa claramente si el horario dejó de estar disponible.
- Se genera una confirmación con identificador no predecible o token seguro.
- La reserva queda asociada al negocio correcto.

### RF-07 — Administrar reservas

El administrador puede consultar reservas y ver su estado.

Estados iniciales propuestos:
- Confirmada.
- Cancelada.
- Completada.
- Ausente.

**Aceptación:**
- Las reservas se pueden filtrar por fecha y estado.
- Una reserva cancelada no ocupa disponibilidad.
- Los cambios de estado quedan reflejados en la agenda.
- Se conserva un historial mínimo de cambios relevantes.

### RF-08 — Cancelación y reprogramación

El administrador puede cancelar o reprogramar una reserva. El cliente podrá cancelar mediante un enlace seguro si esa opción queda habilitada en el flujo público.

**Aceptación:**
- Se valida que la reserva pertenezca al negocio autenticado.
- La reprogramación vuelve a validar disponibilidad.
- Una operación inválida no deja la reserva en un estado inconsistente.

### RF-09 — Panel de agenda

El administrador dispone de una vista de agenda para consultar los turnos del negocio.

El MVP puede comenzar con una vista diaria y una lista cronológica. La vista semanal/calendario avanzado no es requisito de lanzamiento.

### RF-10 — Prueba gratuita y suscripción

El sistema debe registrar el inicio y finalización de una prueba gratuita de 7 días sin requerir tarjeta.

**Aceptación:**
- La prueba comienza al activar la cuenta según la regla de negocio definida.
- El estado de acceso se valida en el servidor.
- Al vencer la prueba sin suscripción activa, se bloquean nuevas reservas.
- Se conserva el acceso necesario para gestionar la suscripción y consultar la información permitida.
- La activación paga debe reflejarse solo después de verificar el evento del proveedor de pagos.

### RF-11 — Notificaciones básicas

El sistema podrá enviar un email de confirmación de reserva y mensajes operativos esenciales.

**Aceptación:**
- Los errores de envío no duplican reservas.
- El usuario recibe feedback si el envío falla.
- El envío debe ejecutarse de forma desacoplada del proceso crítico de reserva cuando sea posible.

El proveedor de email y el alcance exacto quedan pendientes.

## 4. Requerimientos no funcionales

- **Aislamiento:** cada consulta y mutación privada debe estar limitada al negocio autorizado.
- **Seguridad:** validar entradas en servidor; no confiar en datos enviados por el navegador.
- **Concurrencia:** prevenir reservas dobles incluso ante solicitudes simultáneas.
- **Privacidad:** recopilar solo los datos personales necesarios.
- **Accesibilidad:** formularios y navegación utilizables con teclado y etiquetas claras.
- **Responsive:** priorizar experiencia móvil para la reserva pública.
- **Mantenibilidad:** separar reglas del dominio de la presentación y de proveedores externos.
- **Observabilidad:** registrar errores relevantes sin volcar datos personales sensibles en logs.

## 5. Fuera de alcance del MVP

- Múltiples profesionales o sucursales por negocio.
- Señas, pagos por reserva y cobros parciales.
- WhatsApp automático y bots.
- Recordatorios multicanal.
- Aplicación móvil nativa.
- Marketplace o búsqueda pública de negocios.
- Reportes avanzados y analítica de ingresos.
- Integraciones con calendarios externos.
- Funciones específicas de un rubro que no hayan sido validadas.

## 6. Restricciones y supuestos

- El producto es multipropósito, pero el MVP prioriza una agenda principal por negocio.
- La reserva pública no requiere crear una cuenta de cliente.
- La prueba dura 7 días y no requiere tarjeta.
- La marca es independiente de Volk.
- El producto se desarrollará inicialmente para validar el mercado argentino; internacionalización y múltiples monedas quedan fuera del primer alcance.
- La tecnología existente debe evaluarse antes de definir la arquitectura definitiva.

## 7. Criterios de salida del MVP

El MVP estará listo para una prueba controlada cuando:

1. Un negocio pueda registrarse y configurar su agenda sin intervención técnica.
2. Un cliente pueda reservar desde un teléfono.
3. No sea posible generar dos reservas para el mismo espacio.
4. El administrador pueda consultar, cancelar y reprogramar reservas.
5. Los datos de distintos negocios estén aislados y existan pruebas que lo verifiquen.
6. La prueba gratuita y el vencimiento se comporten correctamente.
7. Existan backups y un procedimiento básico de recuperación.
8. El flujo principal haya sido probado de punta a punta en un entorno de staging.

## 8. Preguntas pendientes

- ¿Qué datos de contacto serán obligatorios al reservar?
- ¿La reserva se confirma automáticamente o requiere aprobación del negocio?
- ¿Se permitirá cancelar o reprogramar desde un enlace público?
- ¿Qué política de anticipación mínima y máxima tendrá una reserva?
- ¿Se permitirán descansos, feriados y excepciones por fecha desde el primer lanzamiento?
- ¿Qué proveedor de email se utilizará?
- ¿Cuál será la política exacta de conservación de datos al vencer el trial?
