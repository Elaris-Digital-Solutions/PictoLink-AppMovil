-- P0-2: el usuario ya no puede cambiarse el plan ni el tipo de cuenta.
--
-- Antes: profiles_update sólo pide id = auth.uid(), sin restringir columnas. Con una llamada a la API
-- cualquiera se ponía plan_type = 'premium', o pasaba de communicator a companion, que es lo que
-- decide quién genera códigos, crea grupos (DEC-18) y hereda uno (SEC-12).
--
-- Ahora: el plan lo cambia sólo el servidor. El tipo se elige una vez, al crear el perfil (o después,
-- si es un perfil viejo sin tipo). Se rechaza con un error en vez de restaurar el valor en silencio:
-- si no, la app creería que el cambio entró.
--
-- No impide registrarse como cuidador desde el principio: el tipo lo declara cada uno.
--
-- Trigger y no permisos por columna: el alta es un upsert del perfil entero y repetirlo con los
-- mismos valores tiene que seguir funcionando.
--
-- Idempotente. No se aplica sola al mergear: se aplica a propósito a la base remota, después de
-- pasar por el Supabase local.

-- Sin SECURITY DEFINER a propósito: current_user tiene que ser el rol de quien llama. Quedan fuera
-- service_role, postgres y las funciones SECURITY DEFINER.
CREATE OR REPLACE FUNCTION public.proteger_tipo_y_plan() RETURNS trigger
    LANGUAGE plpgsql SET search_path = ''
    AS $$
BEGIN
    IF current_user NOT IN ('anon', 'authenticated') THEN
        RETURN NEW;
    END IF;
    IF TG_OP = 'INSERT' THEN
        IF NEW.plan_type <> 'free' THEN
            RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501';
        END IF;
    ELSIF NEW.plan_type IS DISTINCT FROM OLD.plan_type
       OR (OLD.user_type IS NOT NULL AND NEW.user_type IS DISTINCT FROM OLD.user_type) THEN
        RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS proteger_tipo_y_plan ON public.profiles;
CREATE TRIGGER proteger_tipo_y_plan BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.proteger_tipo_y_plan();

-- Sólo la llama el trigger.
REVOKE ALL ON FUNCTION public.proteger_tipo_y_plan() FROM PUBLIC, anon, authenticated;
