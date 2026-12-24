# UX-UI — Tu Turno

*Última actualización: 2026-12-23*

Este documento define la experiencia de usuario y la identidad visual de **Tu Turno**, a partir de las decisiones ya cerradas en `MVP-OPEN-DECISIONS.md`, `DOMAIN-MODEL.md` y `USER-FLOWS.md`. Es el último documento de base antes de empezar a escribir código funcional: con esto cerrado, el MVP queda "congelado" y el próximo paso es desarrollo.

## 1. Identidad visual

### 1.1 El concepto

**Tu Turno es, literalmente, la ficha numerada que uno saca para esperar su turno** — la del banco, la panadería, la obra social, el locutorio, la fotocopiadora de la esquina. Es un objeto que cualquier persona de la región reconoce al instante, y que ningún producto de turnos está usando como lenguaje visual propio: la categoría entera (Calendly, Booksy, Fresha, Treatwell) usa el mismo kit de tarjetas redondeadas y degradados que usa cualquier SaaS, en cualquier rubro, en cualquier país.

La decisión de diseño es tomar ese objeto en serio y construir toda la interfaz alrededor de él, en vez de disfrazar un SaaS genérico con un logo distinto. Esto resuelve además un problema real: el producto cubre rubros muy distintos (peluquerías, psicólogos, gimnasios, profesionales de la salud), y la ficha de papel es el único lenguaje visual que atraviesa a todos ellos por igual — no es "para peluquerías" ni "para consultorios", es el gesto universal de "esperá tu turno, ya te vamos a atender".

Esto se traduce en decisiones concretas:
- El número de turno/ficha no es un dato más: es el elemento con más jerarquía visual de toda la interfaz, siempre en tipografía monoespaciada (como el rollo de una impresora térmica de ticket).
- Las divisiones entre secciones usan líneas punteadas ("perforado"), no bordes sólidos ni sombras.
- La confirmación de una reserva se siente como el gesto de arrancar un ticket de un taco — no como un modal de "¡éxito!" con un ícono de check verde.
- El acento de color se usa como un sello de goma: puntual, deliberado, nunca como fondo ni como decoración de cada card.

### 1.2 Paleta

| Token | Hex | Uso |
|---|---|---|
| `papel` | `#EDEAE1` | Fondo base. Gris cálido, no beige-crema genérico. |
| `tinta` | `#17221C` | Texto principal, casi negro verdoso (ledger antiguo). |
| `sello` | `#B23A2E` | Acento. Rojo bermellón de sello de goma. Uso puntual: número de ficha activo, alertas suaves, estados "urgentes". Nunca como color de fondo masivo. |
| `carbonico` | `#D7E4D9` | Superficie secundaria. Verde pálido de papel carbónico (la copia de un formulario de 3 hojas). Usado para destacar una fila/opción seleccionada. |
| `kraft` | `#C9BFA6` | Bordes, líneas de perforado, divisores. |
| `tinta-60` | `#17221C99` | Texto secundario (60% opacidad sobre tinta). |

Modo oscuro: se invierte la relación papel/tinta (`tinta` pasa a ser el fondo, `papel` el texto), el `sello` se aclara levemente para mantener contraste AA sobre fondo oscuro, y el `carbonico` se oscurece a un verde más apagado. El objetivo es que de noche se sienta como mirar el ticket bajo una luz tenue, no como un modo "oscuro de SaaS" sin relación con el resto.

### 1.3 Tipografía

- **IBM Plex Mono** — números de ficha, códigos de turno, horarios, precios. Es el elemento con más personalidad de la interfaz; se usa con intención, no como "fuente de datos" genérica.
- **IBM Plex Sans** — títulos y navegación. Elegida junto con la mono (son la misma familia tipográfica, diseñadas para convivir) en vez de una grotesca más estilizada, para que el conjunto se sienta sobrio y no "diseñado de más".
- **Inter** — texto de cuerpo y formularios, por su neutralidad y legibilidad en tamaños chicos.

Escala tipográfica: títulos de sección 20–24px/500, subtítulos 15px/500, cuerpo 14–15px/400 con line-height 1.6, números de ficha 15–18px/600 en mono. Mayúsculas sostenidas solo para el estado de un sello ("CONFIRMADO", "FICHA PENDIENTE DE EMITIR") — nunca como decoración de un título.

### 1.4 Componentes distintivos

- **Ficha circular**: círculo con borde (no relleno sólido salvo estado activo), número en mono al centro. Se usa para el número de orden en el flujo de reserva y para los números de servicio/paso.
- **Perforado**: línea punteada horizontal entre ítems de una lista (turnos del día, servicios), en vez de bordes sólidos o tarjetas con sombra.
- **Sello**: pastilla de texto con borde, usada para estados (nombre del negocio en el flujo de reserva, badges de estado de turno). Se gira ligeramente (1–2°) en los estados confirmados, como un sello real estampado a mano — un único momento "lúdico" controlado, no un recurso repetido en cada elemento.
- **Línea de corte**: borde derecho con guiones verticales en los botones de acción principal del flujo de reserva, evocando el borde perforado de un ticket que se arranca.

### 1.5 Tono de voz

Cálido pero no informal: "tu turno ya está" en vez de "¡Reserva confirmada! 🎉". Los rubros van de peluquerías a psicólogos y profesionales de la salud, así que el copy evita el entusiasmo de e-commerce y apunta a la calma de un trámite bien resuelto. Los errores explican qué pasó y qué hacer, sin disculparse ("ese horario ya no está disponible — elegí otro" en vez de "¡Lo sentimos mucho!").

## 2. Inventario de pantallas

### 2.1 Página pública (`/{slug}`)

Sin autenticación. Es la vidriera del negocio y el punto de entrada al flujo de reserva.

| Sección | Contenido | Notas |
|---|---|---|
| Encabezado | Logo o banner, nombre del negocio, rubro | Configurable en "Personalización de página" |
| Navegación | Anclas a Servicios / Profesionales / Contacto, botón "Sacar turno" siempre visible | Botón fijo en mobile (sticky) |
| Servicios | Lista o grilla de servicios con duración y precio | Click lleva directo al paso 1 del flujo con el servicio preseleccionado |
| Profesionales | Avatar, nombre, especialidad breve por profesional | Opcional: el negocio puede ocultar esta sección si prefiere no exponer profesionales individuales |
| Franja de reserva destacada | Bloque con estilo "ficha" que resume duración/precio promedio y lleva al flujo | Es el CTA principal de la página, visualmente distinto del resto (ver wireframe) |
| Contacto y ubicación | Dirección, mapa embebido, teléfono/WhatsApp si el negocio lo cargó | — |
| Pie | Atribución discreta "hecho con Tu Turno" con link, según lo definido en PRODUCT.md (marca independiente de Volk) | — |

Wireframe de referencia: `docs/wireframes/wireframe-pagina-publica.svg`

### 2.2 Flujo de reserva (4 pasos, progresivo)

Mismo contenedor para los 4 pasos, con barra de progreso superior (no numérica tipo "25%", sino el indicador de ficha 01→04). Atrás siempre disponible sin perder lo ya elegido.

1. **Servicio** — lista de servicios del negocio (duración, precio). Selección única. Si se llegó desde un servicio específico en la página pública, viene preseleccionado y este paso se saltea.
2. **Profesional** — grilla de profesionales habilitados para ese servicio, más la opción "cualquier profesional disponible" (asignación con reparto equilibrado, resuelta en `MVP-OPEN-DECISIONS.md` #4). Si el negocio tiene un solo profesional, este paso se saltea automáticamente.
3. **Fecha y horario** — calendario mensual + grilla de horarios disponibles para el día elegido, ya filtrados por los márgenes de anticipación/cancelación del profesional y por la regla de no superposición (exclusion constraint del lado del servidor es la garantía real; el front solo evita mostrar horarios que ya sabe que están ocupados).
4. **Datos y confirmación** — como el cliente requiere cuenta (decisión #8), este paso incluye:
   - Si no hay sesión: formulario de login o registro (email + contraseña + nombre), inline, sin salir del flujo.
   - Si ya hay sesión: datos precargados, solo pide confirmar.
   - Resumen de la reserva en formato "ficha": número de orden que tendrá el turno, servicio, profesional, fecha/hora, precio.
   - Botón "Confirmar turno" — al confirmar, se muestra la ficha final con su número, como el ticket ya "emitido" (micro-interacción de éxito propia del sistema, no un ícono de check genérico).

Wireframe de referencia: `docs/wireframes/wireframe-reserva.svg`

### 2.3 Panel administrativo (`/admin/{business}`)

Accesible para roles `owner`/`admin` de un negocio. Navegación lateral fija.

| Pantalla | Contenido principal |
|---|---|
| Inicio | Métricas rápidas del día (turnos de hoy, próximos, cancelaciones), lista de próximos turnos, vista rápida de la semana |
| Calendario | Vista diaria y semanal de todos los profesionales en simultáneo (columnas por profesional), con color por estado (confirmado/cancelado/completado/ausente) |
| Profesionales | Alta/edición de profesionales, invitación por email (token hasheado, expira a los 7 días), configuración de autonomía (`has_autonomy`), anticipación y cancelación por profesional |
| Servicios | ABM de servicios: nombre, duración, buffer, precio, asignación a profesionales (N:M) |
| Disponibilidad y bloqueos | Reglas recurrentes de disponibilidad + excepciones puntuales (bloqueo de un día/franja). Si un bloqueo colisiona con turnos confirmados, el sistema lo rechaza y lista los turnos en conflicto para que el admin decida primero (decisión #5) |
| Clientes | Listado de clientes que reservaron en el negocio, historial de turnos por cliente |
| Personalización de página | Editor de la página pública: logo, banner, colores dentro de un set permitido, textos, visibilidad de secciones |
| Suscripción y facturación | Plan actual, uso (profesionales activos + invitaciones pendientes vs. límite), botón de upgrade/downgrade, estado de pago (Mercado Pago), historial de facturas |

Wireframe de referencia: `docs/wireframes/wireframe-panel-admin.svg`

### 2.4 Panel profesional (`/pro`)

Accesible para el rol `professional`. Es un subconjunto del panel admin, acotado a su propia agenda.

| Pantalla | Contenido |
|---|---|
| Mi agenda | Vista diaria/semanal de sus propios turnos únicamente |
| Mis turnos | Listado con filtros por estado; marcar completado/ausente siempre permitido, cancelar solo si tiene autonomía habilitada |
| Mi disponibilidad | Editar sus propias reglas de disponibilidad y crear bloqueos — solo si tiene autonomía habilitada; si no, ve esta sección en modo lectura con un aviso de que debe pedírselo al admin |
| Mi perfil | Foto, bio breve, especialidad, servicios que ofrece |

### 2.5 Panel superadministrador (`/superadmin`)

Accesible solo para `is_super_admin = true`. Es interno, sin pretensión de identidad de marca para terceros — prioriza densidad de información sobre estética.

| Pantalla | Contenido |
|---|---|
| Negocios | Listado de todos los negocios, estado (activo/suspendido), fecha de alta |
| Usuarios | Búsqueda global de usuarios, sus membresías |
| Planes | ABM de planes (límites de profesionales, precios — hoy sin validar) |
| Suscripciones | Estado de cada suscripción (trial/activa/gracia/downgrade/cancelada), filtros por estado |
| Métricas generales | Negocios activos, turnos totales por período, MRR estimado |

### 2.6 Área de cliente (`/mis-turnos`)

Mínima por ahora, ya que el cliente no tiene un "panel" propiamente dicho fuera de gestionar sus propias reservas.

| Pantalla | Contenido |
|---|---|
| Mis turnos | Lista de turnos propios (futuros y pasados) across todos los negocios donde reservó, con opción de cancelar (si está dentro de la ventana permitida) |

## 3. Principios de interacción

- **Nada de pasos ocultos**: el flujo de reserva siempre muestra en qué paso está y qué falta, con el indicador de ficha 01→04, nunca una barra de progreso abstracta.
- **El número de turno es la confirmación**: en vez de un mensaje genérico de éxito, la pantalla final del flujo *es* la ficha con su número — eso es lo que el usuario se lleva.
- **Los errores explican y resuelven**: "ese horario se ocupó mientras elegías — estos son los disponibles ahora" en vez de un error técnico o un mensaje vacío.
- **Confirmación destructiva explícita**: cancelar un turno (desde cualquier panel) siempre pide confirmación, porque dispara el email de cancelación de forma irreversible desde la perspectiva del cliente.
- **Mobile-first en la página pública y el flujo de reserva**: son las pantallas que el cliente final va a usar, probablemente desde el celular. Los paneles admin/profesional priorizan desktop pero deben ser usables en tablet.

## 4. Pendiente para una siguiente iteración

- Sistema de componentes completo (Figma o equivalente) a partir de esta base — este documento define la dirección, no cada pixel.
- Ilustraciones o iconografía propia para estados vacíos ("todavía no tenés turnos", "no hay profesionales cargados") — hoy fuera de alcance del MVP.
- Validar la paleta en modo oscuro con un profesional de accesibilidad antes de lanzar (contraste AA en `sello` sobre `tinta` oscuro).
