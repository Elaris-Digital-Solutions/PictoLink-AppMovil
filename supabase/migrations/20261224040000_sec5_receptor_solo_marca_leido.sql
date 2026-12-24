-- SEC-5: quien recibe un mensaje sólo puede marcarlo como leído.
--
-- Antes: messages_update_read deja al receptor actualizar la fila sin restringir columnas, así que
-- podía reescribir el texto que le mandaron o atribuírselo a otra cuenta.
--
-- Se vuelve urgente con 20261224030000 (P0-3): los mensajes que recibió una cuenta borrada ya no se
-- van con ella. Uno alterado quedaría para siempre en el chat de quien lo escribió, que no puede
-- borrarlo (SEC-13), y el token de la cuenta borrada sigue valiendo hasta que vence. Aplicarla antes
-- que aquélla, o las dos juntas.
--
-- Permiso por columna: la app sólo hace UPDATE de `read`. La política sigue decidiendo qué filas.
--
-- Idempotente. No se aplica sola al mergear: se aplica a propósito a la base remota, después de
-- pasar por el Supabase local.

REVOKE UPDATE ON public.messages FROM PUBLIC, anon, authenticated;
GRANT UPDATE (read) ON public.messages TO authenticated;
