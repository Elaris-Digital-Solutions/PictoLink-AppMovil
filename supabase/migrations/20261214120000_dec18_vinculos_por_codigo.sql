-- DEC-18: todo vínculo (contacto o grupo) nace de un código de un solo uso. Cierra SEC-18 y SEC-10.
--
-- Antes: cualquier autenticado agendaba a cualquiera (contacts_insert), le escribía (messages_insert
-- sólo miraba sender_id, y el trigger on_message_auto_contact lo agendaba del otro lado) y lo metía
-- en grupos por id o por correo (create/update_group_with_members), lo que de paso enumeraba correos.
--
-- Ahora: una cuenta genera un código (create_invite_codes) y otra lo canjea (redeem_invite_code).
-- El canje crea las dos filas de contacto o la membresía. Mensaje directo sólo si can_message:
-- contacto mutuo o grupo compartido. Generan códigos y crean grupos sólo companion e institution:
-- la persona (communicator) sólo canjea, y lo hace quien la acompaña en su dispositivo.
-- Diseño: docs/superpowers/specs/2026-12-14-circulo-de-confianza-design.md
--
-- Reemplaza a 20261212004500_sec18_contacto_reciproco.sql, que nunca salió del Supabase local.
-- Idempotente. No se aplica sola al mergear: se aplica a propósito a la base remota, después de
-- pasar por el Supabase local.

-- ── Códigos ─────────────────────────────────────────────────────────────────────────────────────
-- Usado = used_at no nulo (no used_by: si quien lo canjeó borra su cuenta, el código no revive).
CREATE TABLE IF NOT EXISTS public.invite_codes (
    code text PRIMARY KEY CHECK (code ~ '^[A-HJKMNP-Z2-9]{10}$'),
    created_by uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    group_id uuid REFERENCES public.groups (id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days',
    used_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
    used_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS invite_codes_select ON public.invite_codes;
CREATE POLICY invite_codes_select ON public.invite_codes FOR SELECT TO authenticated
    USING (created_by = auth.uid());
-- Sin políticas de escritura: sólo las funciones de abajo escriben.
REVOKE ALL ON public.invite_codes FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.invite_codes FROM authenticated;

-- 10 caracteres de 31 sin ambiguos (sin 0 O 1 I L). Rechazo de bytes >= 248 (= 31 * 8) para que
-- todos los caracteres salgan con la misma probabilidad.
CREATE OR REPLACE FUNCTION public.create_invite_codes(p_group_id uuid DEFAULT NULL, p_count int DEFAULT 1)
    RETURNS TABLE (code text, expires_at timestamptz)
    LANGUAGE plpgsql VOLATILE SECURITY DEFINER
    SET search_path = ''
    AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    v_code text;
    v_byte int;
BEGIN
    IF v_uid IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.profiles p WHERE p.id = v_uid AND p.user_type IN ('companion', 'institution')
    ) THEN
        RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501';
    END IF;
    IF p_group_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.groups g WHERE g.id = p_group_id AND g.created_by = v_uid
    ) THEN
        RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501';
    END IF;
    IF p_count IS NULL OR p_count < 1 OR p_count > 50 THEN
        RAISE EXCEPTION 'cantidad fuera de rango' USING ERRCODE = '22023';
    END IF;

    FOR i IN 1..p_count LOOP
        LOOP
            v_code := '';
            WHILE length(v_code) < 10 LOOP
                v_byte := get_byte(extensions.gen_random_bytes(1), 0);
                IF v_byte < 248 THEN
                    v_code := v_code || substr(v_alfabeto, v_byte % 31 + 1, 1);
                END IF;
            END LOOP;
            BEGIN
                INSERT INTO public.invite_codes AS ic (code, created_by, group_id)
                    VALUES (v_code, v_uid, p_group_id)
                    RETURNING ic.code, ic.expires_at INTO code, expires_at;
                EXIT;
            EXCEPTION WHEN unique_violation THEN
                NULL; -- colisión con un código existente: el LOOP genera otro
            END;
        END LOOP;
        RETURN NEXT;
    END LOOP;
END;
$$;

-- Inexistente, usado, vencido o propio dan el MISMO error: no se distingue cuál, para no
-- convertir el canje en un oráculo. FOR UPDATE: de dos canjes simultáneos entra uno.
CREATE OR REPLACE FUNCTION public.redeem_invite_code(p_code text) RETURNS json
    LANGUAGE plpgsql VOLATILE SECURITY DEFINER
    SET search_path = ''
    AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_ic public.invite_codes;
    v_nombre text;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO v_ic FROM public.invite_codes ic
        WHERE ic.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
        FOR UPDATE;
    IF NOT FOUND OR v_ic.used_at IS NOT NULL OR v_ic.expires_at <= now() OR v_ic.created_by = v_uid THEN
        RAISE EXCEPTION 'codigo invalido' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.invite_codes SET used_by = v_uid, used_at = now() WHERE code = v_ic.code;

    IF v_ic.group_id IS NULL THEN
        SELECT coalesce(nullif(p.display_name, ''), 'Contacto') INTO v_nombre
            FROM public.profiles p WHERE p.id = v_ic.created_by;
        INSERT INTO public.contacts (user_id, contact_id, custom_name)
            VALUES (v_uid, v_ic.created_by, coalesce(v_nombre, 'Contacto')),
                   (v_ic.created_by, v_uid, coalesce(
                       (SELECT nullif(p.display_name, '') FROM public.profiles p WHERE p.id = v_uid), 'Contacto'))
            ON CONFLICT (user_id, contact_id) DO NOTHING;
        RETURN json_build_object('kind', 'contact', 'contact_id', v_ic.created_by,
                                 'display_name', coalesce(v_nombre, 'Contacto'));
    END IF;

    INSERT INTO public.group_members (group_id, user_id) VALUES (v_ic.group_id, v_uid)
        ON CONFLICT (group_id, user_id) DO NOTHING;
    SELECT g.name INTO v_nombre FROM public.groups g WHERE g.id = v_ic.group_id;
    RETURN json_build_object('kind', 'group', 'group_id', v_ic.group_id, 'name', v_nombre);
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_invite_code(p_code text) RETURNS void
    LANGUAGE sql VOLATILE SECURITY DEFINER
    SET search_path = ''
    AS $$
        DELETE FROM public.invite_codes
         WHERE code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
           AND created_by = auth.uid() AND used_at IS NULL;
    $$;

-- ── Grupos: se crean vacíos y se entra sólo por código ──────────────────────────────────────────
DROP FUNCTION IF EXISTS public.create_group_with_members(text, uuid[], text[]);
DROP FUNCTION IF EXISTS public.update_group_with_members(uuid, text, text, text, uuid[], text[], uuid[]);

CREATE OR REPLACE FUNCTION public.create_group(p_name text) RETURNS json
    LANGUAGE plpgsql VOLATILE SECURITY DEFINER
    SET search_path = ''
    AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_id uuid;
BEGIN
    IF v_uid IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.profiles p WHERE p.id = v_uid AND p.user_type IN ('companion', 'institution')
    ) THEN
        RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501';
    END IF;
    IF nullif(trim(coalesce(p_name, '')), '') IS NULL THEN
        RAISE EXCEPTION 'falta el nombre' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.groups (name, created_by) VALUES (trim(p_name), v_uid) RETURNING id INTO v_id;
    INSERT INTO public.group_members (group_id, user_id) VALUES (v_id, v_uid);
    RETURN (SELECT row_to_json(g) FROM public.groups g WHERE g.id = v_id);
END;
$$;

-- Lo mismo que antes sin las altas. Grupo inexistente o ajeno dan el mismo error.
CREATE OR REPLACE FUNCTION public.update_group_with_members(
    p_group_id uuid, p_name text, p_description text DEFAULT NULL, p_avatar_url text DEFAULT NULL,
    p_remove_ids uuid[] DEFAULT NULL
) RETURNS json
    LANGUAGE plpgsql VOLATILE SECURITY DEFINER
    SET search_path = ''
    AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    IF v_uid IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.groups g WHERE g.id = p_group_id AND g.created_by = v_uid
    ) THEN
        RAISE EXCEPTION 'no autorizado' USING ERRCODE = '42501';
    END IF;
    UPDATE public.groups
       SET name = coalesce(nullif(trim(p_name), ''), name), description = p_description, avatar_url = p_avatar_url
     WHERE id = p_group_id;
    IF p_remove_ids IS NOT NULL THEN
        DELETE FROM public.group_members
         WHERE group_id = p_group_id AND user_id = ANY (p_remove_ids) AND user_id <> v_uid;
    END IF;
    RETURN (SELECT row_to_json(g) FROM public.groups g WHERE g.id = p_group_id);
END;
$$;

-- ── Quién le escribe a quién ────────────────────────────────────────────────────────────────────
-- SECURITY DEFINER porque contacts_select y group_members sólo dejan ver las filas propias. Toman
-- un solo id y comparan contra auth.uid(): nadie pregunta por un par ajeno.
CREATE OR REPLACE FUNCTION public.is_mutual_contact(other uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = ''
    AS $$
        SELECT EXISTS (SELECT 1 FROM public.contacts WHERE user_id = auth.uid() AND contact_id = other)
           AND EXISTS (SELECT 1 FROM public.contacts WHERE user_id = other AND contact_id = auth.uid());
    $$;

CREATE OR REPLACE FUNCTION public.can_message(other uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = ''
    AS $$
        SELECT public.is_mutual_contact(other)
            OR EXISTS (SELECT 1 FROM public.group_members mio
                         JOIN public.group_members suyo ON suyo.group_id = mio.group_id
                        WHERE mio.user_id = auth.uid() AND suyo.user_id = other);
    $$;

DROP POLICY IF EXISTS "messages_insert" ON public.messages;
CREATE POLICY "messages_insert" ON public.messages FOR INSERT TO authenticated
    WITH CHECK (sender_id = auth.uid() AND public.can_message(receiver_id));

-- Los contactos nacen sólo de redeem_invite_code.
DROP POLICY IF EXISTS "contacts_insert" ON public.contacts;
DROP TRIGGER IF EXISTS on_message_auto_contact ON public.messages;
DROP FUNCTION IF EXISTS public.auto_create_reverse_contact();
-- Sin búsqueda por correo no hay nada que traducir (SEC-4, SEC-10).
DROP FUNCTION IF EXISTS public.get_user_id_by_email(text);

-- Las funciones nuevas en public nacen ejecutables por anon (privilegios por defecto de Supabase).
REVOKE EXECUTE ON FUNCTION public.create_invite_codes(uuid, int) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.redeem_invite_code(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.revoke_invite_code(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.create_group(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.update_group_with_members(uuid, text, text, text, uuid[]) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_mutual_contact(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_message(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_invite_codes(uuid, int) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.redeem_invite_code(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_invite_code(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_group(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_group_with_members(uuid, text, text, text, uuid[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_mutual_contact(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_message(uuid) TO authenticated, service_role;
