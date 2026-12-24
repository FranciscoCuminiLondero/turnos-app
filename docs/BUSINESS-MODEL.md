# BUSINESS MODEL — Modelo de negocio

**Estado:** borrador inicial  
**Última actualización:** 2026-12-23

## 1. Modelo

SaaS por suscripción mensual. Cada negocio crea una cuenta, configura su agenda y recibe reservas a través de una página pública.

El modelo inicial será:

- Prueba gratuita de 14 días *(actualizado 2026-12-23, antes 7)*.
- Sin tarjeta de crédito al registrarse.
- Suscripción mensual para continuar utilizando el servicio.
- Sin comisión por turno en el plan inicial.

## 2. Cliente y unidad de cobro

- **Cliente (del negocio de software):** negocio o profesional que administra una agenda. (No confundir con "Customer" del dominio — el cliente final que reserva turnos, que sí requiere cuenta propia pero no paga, ver sección 7.)
- **Unidad de cobro:** una cuenta de negocio.
- **Responsable del pago:** propietario o administrador de la cuenta.

El MVP soporta múltiples profesionales con agenda propia por negocio, cada uno con su propio límite de anticipación/cancelación configurable *(actualizado 2026-12-23, reemplaza el supuesto anterior de una sola agenda principal por negocio; ver DOMAIN-MODEL.md)*. Sucursales quedan fuera de alcance y se evaluarán después de validar la demanda.

## 3. Prueba gratuita

- Duración: 14 días corridos desde la activación de la cuenta *(actualizado 2026-12-23)*.
- No requiere tarjeta ni medio de pago al comenzar.
- Durante la prueba se habilitan las funcionalidades del plan inicial.
- La fecha y hora de inicio y finalización deben almacenarse de forma consistente.
- La interfaz debe informar claramente cuánto tiempo de prueba queda.

### Al finalizar la prueba

Si el negocio no activa una suscripción:

- Se bloquea la creación de nuevas reservas.
- Se conserva la cuenta y su información durante un período de gracia que deberá definirse antes del lanzamiento.
- El administrador puede acceder a la pantalla de suscripción y recuperar el servicio al pagar.
- La página pública debe informar que temporalmente no acepta nuevas reservas.
- No se deben eliminar datos de forma inmediata ni silenciosa.

La política definitiva de conservación y eliminación de datos debe quedar documentada en Seguridad y Privacidad.

## 4. Plan inicial

El primer plan pago deberá cubrir las necesidades esenciales:

- Un negocio.
- Una agenda principal.
- Perfil y página pública de reservas.
- Configuración de servicios, duración y horarios.
- Gestión de reservas y clientes.
- Panel de agenda.
- Acciones básicas de cancelación y reprogramación.

Los límites exactos (por ejemplo, cantidad de servicios o reservas) quedan pendientes de validación. Evitar límites artificiales que perjudiquen el uso normal del producto.

## 5. Precio

El precio mensual todavía no está definido.

Como hipótesis comercial inicial se evaluará un precio bajo y simple, expresado en pesos argentinos para el mercado local. Cualquier cifra tentativa debe validarse con negocios reales y revisarse periódicamente por inflación, costos de infraestructura, comisiones de pago e impuestos.

No publicar un precio definitivo hasta completar esa validación.

## 6. Cobros y suscripciones

La integración de pagos debe estar desacoplada del resto de la aplicación.

- Evaluar Mercado Pago como primera alternativa para Argentina.
- La aplicación debe distinguir entre estado de prueba, suscripción activa, pago pendiente, cancelación y vencimiento.
- La confirmación de pagos debe provenir de una notificación verificada del proveedor, no solamente del retorno del navegador.
- Los eventos repetidos del proveedor deben procesarse de forma idempotente.
- Nunca almacenar datos sensibles de tarjetas.

Los detalles técnicos y comerciales se definirán en el documento BILLING.md.

## 7. Adquisición inicial

La primera etapa comercial priorizará contacto directo con profesionales y pequeños negocios.

Objetivos iniciales:

1. Entrevistar entre 5 y 10 potenciales usuarios de segmentos distintos.
2. Conseguir entre 3 y 5 negocios para probar el MVP.
3. Observar si pueden configurar su agenda sin ayuda.
4. Medir si reciben reservas reales.
5. Entrevistar a quienes terminan la prueba para entender por qué pagarían o no.

No invertir inicialmente en campañas pagas ni en automatizaciones de marketing complejas.

## 8. Costos a controlar

- Hosting y despliegue.
- Base de datos y almacenamiento.
- Envío de emails.
- Dominio y servicios externos.
- Comisiones del proveedor de pagos.
- Impuestos y costos administrativos.
- Herramientas de monitoreo y soporte.

Durante el MVP, priorizar servicios con planes gratuitos o de bajo costo, pero sin comprometer seguridad, backups ni confiabilidad.

## 9. Indicadores comerciales

- Registros nuevos por semana.
- Porcentaje que completa la configuración.
- Porcentaje que recibe su primera reserva.
- Conversión de prueba a pago.
- Ingreso recurrente mensual (MRR).
- Cancelaciones y bajas.
- Retención mensual.
- Costo de adquisición, cuando haya inversión comercial medible.

## 10. Decisiones pendientes

- Nombre y dominio comercial.
- Precio y moneda de referencia.
- Período de gracia posterior al trial.
- Proveedor y modalidad de cobro.
- Política de reembolsos y cancelación.
- Límites del plan inicial.
- Política de conservación y eliminación de datos.


## Actualización del modelo comercial — decisión confirmada

Esta sección reemplaza cualquier referencia anterior a una suscripción por profesional o a una agenda única por negocio.

### Unidad de cobro
Una única suscripción por negocio, pagada por el dueño/administrador. Esa suscripción cubre al equipo completo hasta el límite de profesionales del plan elegido. Los profesionales no pagan individualmente. Los clientes que reservan no pagan, no generan comisión por turno, pero sí requieren una cuenta propia *(actualizado 2026-12-23, ver DOMAIN-MODEL.md)*.

### Tres planes iniciales propuestos
| Plan | Límite tentativo | Perfil |
|---|---:|---|
| Básico | 1 profesional | Profesional independiente |
| Profesional | Hasta 5 profesionales | Equipo pequeño |
| Negocio | Hasta 15 profesionales | Equipo más amplio |

Los límites son una propuesta inicial, pendientes de validación. Los importes ilustrativos sugeridos anteriormente (ARS 8.900, ARS 16.900 y ARS 29.900 por mes) no están aprobados y no deben publicarse como precios definitivos. El superadmin podrá configurar precios, límites y estado de cada plan.

Los tres planes incluyen las funciones esenciales: página pública, personalización básica, servicios, profesionales, agendas individuales, bloqueos, panel listado/calendario, reservas progresivas, gestión básica y enlaces/QR. La diferenciación inicial será principalmente la cantidad de profesionales.

### Reglas de trial y límites — ✅ resuelto 2026-12-23
- Trial de **14 días** sin tarjeta por negocio.
- El trial permite probar el flujo completo del plan.
- Al vencer sin pago, el negocio pasa automáticamente a un **plan gratuito limitado** (no se bloquea ni se borra nada). El dueño conserva acceso.
- Pago de suscripción fallido: 3 días de gracia con reintento automático; si sigue fallando, mismo tratamiento que el trial vencido.
- Si se intenta agregar un profesional por encima del límite del plan vigente, se impide la nueva alta y se ofrece cambio de plan (no se borra nada). Si el negocio **baja de plan** y queda con más profesionales activos que el nuevo límite, los excedentes **sí se desactivan automáticamente** (el admin los reactiva manualmente si vuelve a subir de plan) — este caso es distinto al anterior.
- Cuentan profesionales **activos + invitaciones pendientes** (una invitación reserva una plaza para evitar sobreventa del límite).
