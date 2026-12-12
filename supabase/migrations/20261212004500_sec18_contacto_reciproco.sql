-- SEC-18: un mensaje directo sólo se puede mandar entre contactos mutuos.
--
-- Antes: messages_insert sólo exigía sender_id = auth.uid(), así que A le escribía a cualquiera, y
-- el trigger on_message_auto_contact (SECURITY DEFINER) agendaba a A en los contactos de B. El
-- primer mensaje creaba el contacto recíproco: exigirlo no frenaba nada.
--
-- Ahora: sin trigger, y el insert exige que A tenga a B y B tenga a A. Agregarse mutuamente hace
-- de aceptación hasta que el Bloque C traiga solicitud y aceptación con UI (decisión 2026-11-21).
--
-- is_mutual_contact es SECURITY DEFINER porque contacts_select sólo deja ver las filas propias:
-- desde la política no se vería la fila B→A. Toma un solo id y compara contra auth.uid(), así
-- nadie pregunta por un par ajeno. Lo que sí revela (si el otro me tiene agendado) ya se deduce
-- de que el mensaje entre o no. La usa también /api/push/send para el caso P2P.
--
-- Idempotente. No se aplica sola al mergear: se aplica a propósito a la base remota, después de
-- pasar por el Supabase local.

CREATE OR REPLACE FUNCTION public.is_mutual_contact(other uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = ''
    AS $$
        SELECT EXISTS (SELECT 1 FROM public.contacts WHERE user_id = auth.uid() AND contact_id = other)
           AND EXISTS (SELECT 1 FROM public.contacts WHERE user_id = other AND contact_id = auth.uid());
    $$;

-- Las funciones nuevas en public nacen ejecutables por anon (privilegios por defecto de Supabase).
REVOKE EXECUTE ON FUNCTION public.is_mutual_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_mutual_contact(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "messages_insert" ON public.messages;
CREATE POLICY "messages_insert" ON public.messages FOR INSERT TO authenticated
    WITH CHECK (sender_id = auth.uid() AND public.is_mutual_contact(receiver_id));

DROP TRIGGER IF EXISTS on_message_auto_contact ON public.messages;
DROP FUNCTION IF EXISTS public.auto_create_reverse_contact();
