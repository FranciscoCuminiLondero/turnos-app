-- Fase 7 (docs/MVP-PHASES.md): envío real de notificaciones + reintentos.
-- La tabla notifications ya traía recipient/template_key/status/attempt_count,
-- pero no el contenido a enviar. Si el cron reintenta horas después, ya no
-- tenemos a mano el token en texto plano de un link de cancelación (solo
-- queda su hash en bookings) ni el resto del contexto con el que se generó
-- el email originalmente. En vez de reconstruir el contenido en el momento
-- del reintento, se guarda un snapshot del asunto/cuerpo ya armados al
-- encolar la notificación — mismo criterio que los demás *_snapshot de
-- bookings.
alter table notifications
  add column if not exists subject text not null default '',
  add column if not exists body text not null default '';
