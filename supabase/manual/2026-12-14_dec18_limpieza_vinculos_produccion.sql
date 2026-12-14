-- DEC-18, limpieza de producción: borra los vínculos que nacieron sin consentimiento.
--
-- Por qué: la migración 20261214120000_dec18_vinculos_por_codigo.sql impide los vínculos nuevos
-- sin código, pero no borra los viejos, y esos siguen sirviendo para escribir (can_message). Antes
-- de DEC-18 todo contacto se agregaba de un solo lado (o lo agendaba el trigger) y toda membresía
-- ajena entraba por id o por correo: ninguno tuvo consentimiento del otro lado. Se borran todos y
-- se rehacen por código.
--
-- Medido en producción el 2026-12-14 (solo lectura): 22 contactos (5 del trigger), 7 membresías
-- que no son del creador en 6 grupos; último mensaje 2026-07-29. Decidido por Alejandro el mismo día.
--
-- NO es una migración: no corre en el CI ni en bases limpias. Se corre a mano, una vez, en el SQL
-- Editor de producción, DESPUÉS de la migración (con el trigger vivo, el primer mensaje volvería a
-- agendar). Quedan: los grupos, sus creadores como miembros y los mensajes.

BEGIN;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'on_message_auto_contact')
       OR to_regclass('public.invite_codes') IS NULL THEN
        RAISE EXCEPTION 'Primero la migración 20261214120000_dec18_vinculos_por_codigo.sql';
    END IF;
END $$;

SELECT (SELECT count(*) FROM public.contacts) AS contactos_antes,
       (SELECT count(*) FROM public.group_members gm JOIN public.groups g ON g.id = gm.group_id
         WHERE gm.user_id <> g.created_by) AS membresias_ajenas_antes;

DELETE FROM public.contacts;
DELETE FROM public.group_members gm USING public.groups g
 WHERE g.id = gm.group_id AND gm.user_id <> g.created_by;

SELECT (SELECT count(*) FROM public.contacts) AS contactos_despues,
       (SELECT count(*) FROM public.group_members gm JOIN public.groups g ON g.id = gm.group_id
         WHERE gm.user_id <> g.created_by) AS membresias_ajenas_despues,
       (SELECT count(*) FROM public.group_members gm JOIN public.groups g ON g.id = gm.group_id
         WHERE gm.user_id = g.created_by) AS creadores_que_quedan;

COMMIT;
