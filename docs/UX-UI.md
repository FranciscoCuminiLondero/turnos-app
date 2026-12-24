# UX-UI — Tu Turno

*Última actualización: 2026-12-23*

Este documento define la experiencia de usuario y la identidad visual de **Tu Turno**, a partir de las decisiones ya cerradas en `MVP-OPEN-DECISIONS.md`, `DOMAIN-MODEL.md` y `USER-FLOWS.md`. Es el último documento de base antes de empezar a escribir código funcional: con esto cerrado, el MVP queda "congelado" y el próximo paso es desarrollo.

## 1. Identidad visual

> **Actualizado en la Fase 15 (dic 2026).** Las secciones 1.1–1.4 originales describían una identidad de "ficha de ticket" (mono, perforado punteado, esquinas rectas, sello de goma). Fran pidió explícitamente reemplazarla por el lenguaje visual limpio de apps iOS modernas (tipo Fresha/Booksy) para las superficies de cliente, manteniendo la paleta de marca. Esta sección documenta la identidad vigente. El panel admin/negocio (desktop) todavía no se rediseñó y puede conservar restos del sistema anterior hasta su propia fase.

### 1.1 El concepto

Tu Turno sigue siendo, en esencia, la ficha numerada que uno saca para esperar su turno — eso no cambia en el modelo de datos ni en el producto (el `ticket_number` sigue siendo el dato con más jerarquía de la confirmación). Lo que cambia es la decisión de *no* diferenciarse por oposición al lenguaje visual de la categoría (cards redondeadas, degradados, tab bar), sino por ejecutarlo con calidad y con la paleta propia, porque es el lenguaje que el usuario final ya reconoce de las apps de reserva que usa (Booksy, Fresha) y que mejor se adapta a mobile-first.

Esto se traduce en decisiones concretas:
- Esquinas grandes y consistentes en toda la interfaz — ningún elemento con esquina recta (cards, botones, inputs, chips).
- Un único bloque con degradado vivo por pantalla (la franja destacada del negocio, el "próximo turno"), nunca como fondo masivo ni decoración repetida en cada card.
- Sombras casi imperceptibles en vez de bordes duros — las cards se despegan del fondo por luz, no por líneas.
- El número de ficha/turno sigue siendo el dato con más jerarquía, ahora con numerales tabulares y peso alto, integrado a la tipografía general en vez de aislado en una fuente monoespaciada.
- Botones de acción principal en forma de píldora (full rounded).

**Principio rector: mínimo de datos en pantalla** (definido por Fran, 24/12/2026). Mucho aire, intuitiva, y todo dato que no le sirva al usuario para decidir o actuar en esa pantalla se quita. Reglas prácticas:
- Cada pantalla tiene **una** acción principal evidente; el resto es secundario o no está.
- Card de negocio en listas: foto, nombre, estrellas y distancia. Nada más (ni dirección, ni descripción, ni teléfono — eso vive en la página del negocio).
- Servicio: nombre, duración y precio. La descripción solo si el negocio la cargó y en la página del negocio, no en listas.
- Fechas cortas ("jue 26 dic · 10:30"), nunca el formato largo completo.
- Estados solo cuando son excepción (mostrar "Cancelado", no mostrar "confirmada" en cada ítem).
- Sin badges, etiquetas ni contadores decorativos (se quita el chip "Tu Turno" de las pantallas internas).
- Espaciado generoso: preferir menos ítems visibles con aire antes que más ítems apretados.
- Ante la duda de si un dato va, no va.

### 1.1b Logo

- Símbolo: una "T" en dos tonos — barra izquierda y tronco en bordó (`sello-profundo`, #602342), y una cinta roja (`sello`, #B23A2E) que baja curvándose por el tronco, con una sombra bordó más oscura (#511A35). Fondo `papel` (#EDEAE1).
- Nombre: "Tu Turno" en Figtree SemiBold, al lado del símbolo.
- Archivos: `public/logo.svg` (símbolo), `public/favicon.svg` / `favicon.ico`, `public/apple-touch-icon.png`, `public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (PWA, `manifest.webmanifest`). Componente `src/components/Logo.astro` (símbolo inline + nombre opcional).
- Dónde aparece: encabezado del Inicio, login/registro, términos, páginas de enlaces por email (cancelar turno, aceptar invitación). No se repite en pantallas internas (Buscar, Historial, Perfil): ahí la tab bar ya da contexto.

### 1.2 Paleta

Misma paleta de marca; se agregan dos tokens de superficie/degradado para esta identidad.

| Token | Hex | Uso |
|---|---|---|
| `papel` | `#EDEAE1` | Fondo base de página. Gris cálido, no blanco/gris genérico de SaaS. |
| `superficie` | `#FFFFFF` | Fondo de las cards, para que se despeguen del `papel` sin borde duro. |
| `tinta` | `#17221C` | Texto principal, casi negro verdoso. |
| `sello` | `#B23A2E` | Acento vivo. Extremo claro del degradado destacado; botones y estados "urgentes". |
| `sello-profundo` | `#602342` | Extremo oscuro del degradado (`sello → sello-profundo`, 135°) — vino/berenjena, no el violeta-azul genérico de cualquier app de turnos. |
| `carbonico` | `#D7E4D9` | Superficie secundaria / fila u opción seleccionada / chips. |
| `kraft` | `#C9BFA6` | Bordes sutiles, divisores entre ítems de una lista. |
| `tinta-60` | `#17221C99` | Texto secundario (60% opacidad sobre tinta). |

Modo oscuro: pendiente de definir para esta identidad (no implementado aún en código).

### 1.3 Tipografía

- **Figtree** — única familia. SemiBold (600) para el nombre "Tu Turno" y los títulos; Medium (500) y Regular (400) para textos. Sans redondeada, terminaciones suaves cercanas al espíritu de SF Rounded, sin ser una familia sobre-usada en el ecosistema. Se eligió una sola familia (no mono + sans separadas) para que la interfaz se sienta coherente y moderna.
- Números (precio, horario, ficha) usan `font-variant-numeric: tabular-nums` + peso 600, nunca una fuente monoespaciada aislada.

Escala tipográfica: títulos de sección 20–24px/600, subtítulos 15–18px/600, cuerpo 14–15px/400 con line-height 1.6.

### 1.4 Componentes distintivos

- **Card**: superficie blanca (`superficie`), esquina grande (24px), sombra casi imperceptible (`.card`). Contenedor por defecto para cualquier bloque de contenido agrupado.
- **Hero con degradado**: bloque con `sello → sello-profundo` a 135°, texto blanco, un único por pantalla (`.hero-sello`) — la franja del negocio en `/{slug}`, el "próximo turno" en `/mis-turnos`, la pantalla de confirmación del wizard de reserva.
- **Tab bar inferior**: navegación fija de 3 ítems (Inicio / Mis turnos / Perfil) en las superficies de cliente (`TabBar.astro`). No reemplaza la navegación del panel admin/negocio.
- **Chip**: pastilla de texto sólida (fondo `carbonico`), usada para badges de marca y estado (`.chip`).
- **Botón píldora**: `border-radius: 999px` en toda acción principal (`.btn-tinta`, `.btn-sello`, `.btn-ghost`).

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
