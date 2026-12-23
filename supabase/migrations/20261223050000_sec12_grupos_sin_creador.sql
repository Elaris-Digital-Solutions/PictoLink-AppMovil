-- SEC-12: borrar una cuenta ya no destruye los grupos que creó ni los mensajes de los demás.
--
-- Antes: groups.created_by era ON DELETE CASCADE. Al irse el creador, el grupo entero desaparecía.
--
-- Ahora (decisión de Alejandro, 2026-12-22): el grupo pasa al cuidador o la institución
-- (companion, institution) que lleva más tiempo en él. Si no queda ninguno, sigue sin administrador
-- (created_by nulo): se lee y se escribe, pero nadie lo edita ni genera códigos. Si no queda nadie,
-- se borra. Los mensajes de la cuenta borrada se van con ella, como antes.
--
-- Va en triggers y no en la futura función de borrado (P0-3) para que valga también al borrar desde
-- el panel de Supabase o con la API de administración.
--
-- Idempotente. No se aplica sola al mergear: se aplica a propósito a la base remota, después de
-- pasar por el Supabase local.

ALTER TABLE public.groups ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.groups DROP CONSTRAINT IF EXISTS groups_created_by_fkey;
ALTER TABLE public.groups ADD CONSTRAINT groups_created_by_fkey
    FOREIGN KEY (created_by) REFERENCES auth.users (id) ON DELETE SET NULL;

-- El SET NULL de la clave foránea es un UPDATE: acá se cambia ese nulo por el heredero.
-- El JOIN con auth.users descarta a quien se esté borrando en la misma sentencia.
CREATE OR REPLACE FUNCTION public.heredar_grupo() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
    AS $$
BEGIN
    SELECT gm.user_id INTO NEW.created_by
      FROM public.group_members gm
      JOIN public.profiles p ON p.id = gm.user_id
      JOIN auth.users u ON u.id = gm.user_id
     WHERE gm.group_id = NEW.id AND gm.user_id <> OLD.created_by
       AND p.user_type IN ('companion', 'institution')
     ORDER BY gm.joined_at, gm.id
     LIMIT 1;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS heredar_grupo ON public.groups;
CREATE TRIGGER heredar_grupo BEFORE UPDATE OF created_by ON public.groups
    FOR EACH ROW WHEN (OLD.created_by IS NOT NULL AND NEW.created_by IS NULL)
    EXECUTE FUNCTION public.heredar_grupo();

-- Un grupo sin administrador ni miembros no lo ve nadie. Va en las dos tablas porque al borrar una
-- cuenta no está garantizado si se vacía antes groups.created_by o group_members.
CREATE OR REPLACE FUNCTION public.borrar_grupo_vacio() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
    AS $$
DECLARE
    v_id uuid;
BEGIN
    IF TG_TABLE_NAME = 'groups' THEN v_id := OLD.id; ELSE v_id := OLD.group_id; END IF;
    DELETE FROM public.groups g
     WHERE g.id = v_id AND g.created_by IS NULL
       AND NOT EXISTS (SELECT 1 FROM public.group_members gm WHERE gm.group_id = g.id);
    RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS borrar_grupo_vacio ON public.groups;
CREATE TRIGGER borrar_grupo_vacio AFTER UPDATE OF created_by ON public.groups
    FOR EACH ROW WHEN (NEW.created_by IS NULL)
    EXECUTE FUNCTION public.borrar_grupo_vacio();
DROP TRIGGER IF EXISTS borrar_grupo_vacio ON public.group_members;
CREATE TRIGGER borrar_grupo_vacio AFTER DELETE ON public.group_members
    FOR EACH ROW EXECUTE FUNCTION public.borrar_grupo_vacio();

-- Sólo las llaman los triggers.
REVOKE ALL ON FUNCTION public.heredar_grupo() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.borrar_grupo_vacio() FROM PUBLIC, anon, authenticated;
