# PRD — Requerimientos del producto

**Estado:** borrador inicial  
**Versión:** 0.1  
**Última actualización:** 2026-12-23

## 1. Objetivo

Definir el alcance funcional de la primera versión utilizable de la plataforma de turnos.

El MVP debe permitir que un profesional o pequeño negocio configure una agenda y reciba reservas online, mientras que sus clientes puedan consultar disponibilidad y solicitar turnos desde su propia cuenta de cliente *(actualizado 2026-12-23: el cliente requiere cuenta, ver DOMAIN-MODEL.md)*.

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

Se registra o inicia sesión con su email antes de completar una reserva (cuenta global a la plataforma, no por negocio). Puede:

- Consultar servicios.
- Consultar disponibilidad.
- Solicitar un turno.
- Consultar o cancelar una reserva mediante un mecanismo seguro definido por el producto.

El MVP sí contempla un panel mínimo de cuenta para clientes: ver "Mis turnos" (próximos y pasados) y cancelar desde ahí, además del enlace seguro por email.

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

El cliente selecciona servicio, profesional (o "cualquier profesional disponible"), fecha y horario; si no tiene sesión iniciada, se le pide iniciar sesión o crear su cuenta antes de confirmar *(actualizado 2026-12-23)*.

Datos mínimos (ya asociados a la cuenta del cliente, no se piden de nuevo en cada reserva salvo que falten):
- Nombre.
- Teléfono.
- Email (identifica la cuenta).
- Servicio y profesional elegidos.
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

El sistema debe registrar el inicio y finalización de una prueba gratuita de 14 días sin requerir tarjeta.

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

- El producto es multipropósito; el MVP soporta múltiples profesionales con agenda propia por negocio *(actualizado: ya no se limita a una agenda principal, ver DOMAIN-MODEL.md)*.
- La reserva pública requiere que el cliente tenga o cree una cuenta propia *(actualizado 2026-12-23)*.
- La prueba dura 14 días y no requiere tarjeta. Al vencer sin método de pago, el negocio pasa automáticamente a un plan gratuito limitado (no se suspende ni se borra nada).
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


## 9. Actualización del alcance — decisiones posteriores

Esta sección sustituye las referencias anteriores a una agenda única por negocio, a un solo administrador y a la exclusión de múltiples profesionales.

### RF-12 — Roles y membresías
- Superadministrador: control global de negocios, planes, suscripciones y suspensiones.
- Administrador/dueño: control completo de su negocio, equipo, servicios, agendas, página y suscripción.
- Profesional: usuario individual con acceso limitado a su propia agenda y datos necesarios para sus turnos.
- Cliente: no paga; reserva desde la página pública con su propia cuenta *(ya no es anónimo, actualizado 2026-12-23)*.
- Un administrador puede invitar, activar, desactivar y gestionar permisos de profesionales.
- Un profesional no puede acceder a otros profesionales, facturación ni configuración global salvo permiso explícito.

### RF-13 — Profesionales y servicios
Cada profesional tendrá perfil, usuario individual, estado activo/inactivo, servicios habilitados y agenda propia. Un servicio podrá estar asociado a uno o varios profesionales. Solo se ofrecerán combinaciones activas. Desactivar un profesional no elimina el historial ni sus reservas pasadas.

### RF-14 — Disponibilidad y bloqueos
Cada profesional tendrá reglas recurrentes por día y múltiples franjas, además de excepciones. El administrador podrá crear bloqueos individuales o para todo el negocio; un profesional podrá gestionar sus propios bloqueos solo si tiene permiso. Los bloqueos por vacaciones, enfermedad, pausas o trámites se aplican a rangos horarios o días completos. Si afectan reservas existentes, el sistema debe exigir resolverlas antes de confirmar el bloqueo.

### RF-15 — Página pública personalizable
La página de cada negocio incluirá identidad, logo, banner, descripción, servicios, profesionales, información de contacto y un CTA de reserva destacado. En MVP se podrá elegir una plantilla prediseñada, logo, banner, colores y variantes simples de distribución. Debe haber previsualización móvil/escritorio, guardar borrador y publicar. No se admite HTML/CSS arbitrario ni personalización que oculte o altere el flujo de reserva.

### RF-16 — Reserva progresiva
El cliente verá una sola etapa por vez:
1. Servicio.
2. Profesional o «Cualquier profesional disponible».
3. Fecha y horario.
4. Nombre, teléfono, email y confirmación.

Incluir indicador de progreso, transiciones breves, volver atrás conservando selecciones, avance automático cuando sea natural, resumen final y estados de carga/error/sin disponibilidad. Al cambiar servicio o profesional se recalculan los horarios. «Cualquier profesional» busca disponibilidad entre todos los profesionales activos habilitados y asigna uno al confirmar. Respetar teclado, lectores de pantalla y movimiento reducido.

### RF-17 — Panel listado/calendario
Al ingresar, el administrador ve listado de solicitudes/próximos turnos y puede alternar a calendario. Ambas vistas representan las mismas reservas y admiten filtros por fecha, estado y profesional. Los profesionales ven su agenda individual.

### RF-18 — Enlaces y QR
Cada negocio tendrá URL pública, enlace directo a reservar y QR descargable. Los dominios personalizados quedan fuera del MVP; se evaluarán en fase posterior.

### RF-19 — Suscripción por negocio y planes
Una sola suscripción por negocio, pagada por el dueño. Tres planes con límites de profesionales tentativos de 1, 5 y 15; precios y límites definitivos aún no aprobados. Los profesionales y clientes no pagan individualmente. Los límites deben configurarse desde superadmin. El conteo incluye profesionales activos más invitaciones pendientes. Al intentar agregar un profesional por encima del límite del plan actual, se bloquea la nueva alta sin borrar datos. Si el negocio **baja de plan** y queda con más profesionales activos que el nuevo límite permite, los excedentes se desactivan automáticamente (el admin los reactiva manualmente si vuelve a subir de plan) *(actualizado 2026-12-23: este caso de downgrade sí desactiva automáticamente, a diferencia de simplemente intentar superar el límite en el mismo plan)*.

### RF-20 — Atribución
Incluir de forma discreta «Desarrollado por Francisco Cumini · Volk» con enlace a https://volk-softwares.com. La marca del producto debe seguir siendo independiente de Volk.

### Fuera del MVP actualizado
- Varias sucursales por negocio.
- Editor libre, CSS/HTML personalizado.
- Dominios propios con configuración DNS autoservicio.
- Pagos o señas por reserva.
- Marketplace, app nativa, integraciones externas y automatizaciones avanzadas.
- Reprogramación autónoma por el cliente, salvo decisión posterior.

### Criterios de salida actualizados
Además de los criterios anteriores, debe poder invitarse a profesionales, asignarles servicios, administrar agendas individuales y bloqueos; reservar eligiendo profesional o cualquier disponible; visualizar listado y calendario; publicar una página personalizable; compartir enlace/QR; y probar que los roles y el aislamiento entre negocios funcionan.

Los datos del cliente obligatorios quedan confirmados: nombre, teléfono y email. La reserva se confirma automáticamente después de validación y guardado atómico. La cancelación del cliente se realiza mediante enlace seguro.
