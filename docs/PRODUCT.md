# PRODUCT — Visión del producto

**Estado:** borrador inicial  
**Última actualización:** 2026-12-23

## 1. Resumen

Una plataforma SaaS independiente para que profesionales y pequeños negocios puedan publicar su disponibilidad, recibir reservas online y administrar sus turnos desde un único lugar.

El producto será multipropósito: no estará ligado a un único rubro ni utilizará la marca Volk. La experiencia inicial se diseñará alrededor de una necesidad común a distintos servicios: organizar agendas y permitir que sus clientes reserven sin depender de intercambios manuales.

## 2. Problema

Muchos profesionales y pequeños negocios coordinan sus turnos mediante mensajes, llamadas, redes sociales o agendas manuales. Esto puede generar:

- Intercambios repetitivos para encontrar un horario.
- Dificultad para visualizar la agenda.
- Reservas duplicadas o información desactualizada.
- Cambios y cancelaciones difíciles de seguir.
- Dependencia de que el profesional responda personalmente cada consulta.

La plataforma busca reducir esa fricción. No se asume que todos estos problemas tengan la misma importancia en todos los rubros: deberán validarse con usuarios reales.

## 3. Público

### Público general

Profesionales independientes y pequeños negocios que trabajan con citas o reservas programadas.

Ejemplos de segmentos posibles:

- Belleza y cuidado personal.
- Salud y bienestar.
- Entrenamiento y clases particulares.
- Consultoría y servicios profesionales.
- Servicios técnicos que trabajan con agenda.

Estos ejemplos describen el mercado potencial, no una promesa de que cada segmento estará completamente cubierto en el MVP.

### Usuario comprador

La persona responsable de configurar y administrar la agenda. En general será el dueño, profesional independiente o administrador del negocio.

### Usuario final

La persona que consulta la disponibilidad y solicita un turno.

## 4. Propuesta de valor

**Para el negocio:** una forma sencilla de organizar su agenda y recibir reservas online sin coordinar cada turno manualmente.

**Para el cliente:** consultar horarios disponibles y solicitar un turno de manera clara, desde un enlace público.

## 5. Posicionamiento e identidad

- El producto tendrá una marca independiente.
- No se presentará como un producto oficial de Volk.
- Volk podrá participar como desarrollador o empresa responsable, sin condicionar la identidad pública del producto.
- El nombre comercial y la identidad visual quedan pendientes de definición.

## 6. Principios del producto

1. **Simplicidad primero:** resolver muy bien la reserva y administración básica antes de sumar módulos.
2. **Multipropósito sin complejidad innecesaria:** modelar conceptos comunes a distintos servicios; evitar personalizaciones por rubro hasta validarlas.
3. **Autonomía:** el negocio debe poder configurar su agenda sin asistencia técnica.
4. **Claridad:** mostrar disponibilidad, duración, estado y condiciones del turno sin ambigüedades.
5. **Confiabilidad:** impedir reservas superpuestas y proteger los datos de cada negocio.
6. **Diseño adaptable:** la experiencia debe funcionar bien en teléfonos y computadoras.
7. **Viabilidad económica:** mantener costos operativos bajos y validar disposición de pago antes de ampliar infraestructura.

## 7. Alcance conceptual del MVP

El MVP debe permitir que un negocio:

- Cree una cuenta y configure su perfil.
- Defina servicios y duración.
- Configure una agenda y sus horarios disponibles.
- Comparta una página pública para reservar.
- Consulte, cancele y reprograme turnos.
- Administre su agenda desde un panel privado.
- Pruebe el producto durante 14 días sin ingresar una tarjeta *(actualizado 2026-12-23, antes 7)*.

*Nota: el párrafo original de esta sección limitaba el MVP a "una agenda principal por negocio"; esa definición queda reemplazada por la sección 11 ("Alcance actualizado del MVP"), que sí incluye múltiples profesionales desde el MVP.*

## 8. Fuera del enfoque inicial

No son objetivos del primer lanzamiento:

- Convertirse en un ERP o CRM completo.
- Resolver inventario, facturación fiscal o nómina.
- Ofrecer una solución distinta y altamente personalizada para cada rubro.
- Automatizaciones complejas con IA.
- Bots de WhatsApp y mensajería omnicanal.
- Marketplace o directorio público de profesionales.
- Aplicaciones móviles nativas.

## 9. Métrica principal

**Negocios activos que reciben al menos una reserva válida por semana.**

Métricas complementarias:

- Negocios que completan la configuración inicial.
- Tiempo desde el registro hasta la primera reserva.
- Reservas creadas por negocio.
- Conversión de prueba gratuita a suscripción paga.
- Retención de negocios a 30 y 60 días.

## 10. Hipótesis a validar

- Los negocios valoran disponer de una página pública de reservas.
- Una agenda sencilla de configurar es suficiente para iniciar en más de un rubro.
- Una prueba gratuita de 14 días sin tarjeta reduce la fricción de registro.
- Los negocios están dispuestos a pagar una suscripción mensual fija.
- El producto puede aportar valor sin cobrar comisión por cada turno.

Estas hipótesis no deben tratarse como hechos hasta validarlas con entrevistas, pruebas y uso real.


## 11. Alcance actualizado del MVP — decisión posterior

Esta sección reemplaza cualquier definición anterior que limitara el MVP a una agenda por negocio o excluyera múltiples profesionales.

### Equipo y cuentas
- Cada negocio tiene un administrador/dueño con control completo.
- Cada profesional tiene un usuario individual con permisos limitados y una agenda propia.
- Existe un superadministrador global de la plataforma.
- Los clientes son usuarios finales con cuenta propia (global a la plataforma, identificados por email); reservan gratis *(actualizado 2026-12-23: antes eran sin cuenta obligatoria)*.
- Una única suscripción paga por negocio, cuyo plan limita la cantidad de profesionales.

### Página pública y reserva
Cada negocio tendrá una página pública tipo vidriera digital, con identidad, logo, banner, descripción, servicios, profesionales, ubicación/contacto y un CTA de reserva muy visible. La página será minimalista, profesional, moderna y mobile-first, con identidad visual independiente de Volk.

La personalización MVP incluirá logo, banner, colores, plantillas prediseñadas, distribución básica, vista previa, borrador y publicación. No habrá editor libre ni CSS personalizado.

El proceso de reserva será un asistente progresivo de cuatro pasos, mostrando una sola etapa por vez: servicio, profesional, fecha/horario y datos/confirmación. Incluirá progreso, transiciones breves, navegación atrás conservando selecciones, avance automático cuando sea natural, resumen final, estados de carga/error/sin disponibilidad y accesibilidad. «Cualquier profesional disponible» buscará entre los profesionales habilitados para el servicio.

Cada negocio tendrá URL pública y enlace directo para reservar, además de QR descargable. Los dominios propios quedan para una fase posterior; el MVP usará URL bajo el dominio de la plataforma.

### Panel
Al entrar, el administrador verá una vista de listado de solicitudes/próximos turnos y podrá cambiar a una vista calendario. Podrá filtrar por profesional, fecha y estado. El profesional verá solo su agenda y datos necesarios para sus turnos.

### Disponibilidad
Cada profesional tendrá horarios, descansos y bloqueos propios. El administrador podrá bloquear también a todo el negocio. Los bloqueos deben excluirse de la disponibilidad pública y no podrán invalidar reservas existentes sin resolverlas primero.

### Monetización
Tres planes por negocio, con límites tentativos de 1, 5 y 15 profesionales. Los importes sugeridos anteriormente son hipótesis, no precios aprobados. Una sola suscripción cubre al negocio; profesionales y clientes no pagan individualmente.

La atribución «Desarrollado por Francisco Cumini · Volk» aparecerá discretamente con enlace a https://volk-softwares.com.
