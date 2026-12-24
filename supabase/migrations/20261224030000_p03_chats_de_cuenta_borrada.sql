-- P0-3 (chats de 1 a 1): borrar una cuenta ya no borra lo que la otra persona le escribió.
--
-- Antes: messages.receiver_id y contacts.contact_id eran ON DELETE CASCADE. Al irse una cuenta, la
-- otra persona perdía la conversación entera, incluido lo suyo.
--
-- Ahora (decisión de Alejandro, 2026-12-23), igual que en los grupos (SEC-12): los mensajes de la
-- cuenta borrada se van con ella y los de la otra persona quedan, en un chat a nombre de «Cuenta
-- eliminada» y sin foto. Si la otra persona nunca le escribió, no queda nada que mostrar y el
-- contacto se borra.
--
-- Se quitan las dos claves foráneas en vez de pasarlas a SET NULL: con el id en nulo, los chats de
-- todas las cuentas borradas se mezclarían en uno. Queda el uuid suelto, que ya no lleva a ningún
-- dato. No se puede insertar uno inventado: messages_insert exige can_message, y los contactos sólo
-- nacen de redeem_invite_code. Escribirle a una cuenta borrada da 42501 por lo mismo.
--
-- El trigger va en auth.users y no en la función de borrado de P0-3 para que valga también al borrar
-- desde el panel de Supabase o con la API de administración.
--
-- Idempotente. No se aplica sola al mergear: se aplica a propósito a la base remota, después de
-- pasar por el Supabase local.

ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_receiver_id_fkey;
ALTER TABLE public.contacts DROP CONSTRAINT IF EXISTS contacts_contact_id_fkey;

CREATE OR REPLACE FUNCTION public.soltar_contactos() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
    AS $$
BEGIN
    DELETE FROM public.contacts c
     WHERE c.contact_id = OLD.id
       AND NOT EXISTS (SELECT 1 FROM public.messages m
                        WHERE m.sender_id = c.user_id AND m.receiver_id = OLD.id);
    -- El EXISTS salta los contactos de quien se esté borrando en la misma sentencia.
    UPDATE public.contacts c SET custom_name = 'Cuenta eliminada', avatar_url = NULL
     WHERE c.contact_id = OLD.id AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = c.user_id);
    RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS soltar_contactos ON auth.users;
CREATE TRIGGER soltar_contactos AFTER DELETE ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.soltar_contactos();

-- Sólo la llama el trigger.
REVOKE ALL ON FUNCTION public.soltar_contactos() FROM PUBLIC, anon, authenticated;
