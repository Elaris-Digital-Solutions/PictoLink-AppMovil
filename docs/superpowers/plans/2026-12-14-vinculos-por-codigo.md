# Vínculos por código (DEC-18) — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que contactos y membresías de grupo nazcan solo de un código de un solo uso, generado por
una cuenta e ingresado por otra, y que mensajes y push solo pasen entre cuentas vinculadas.

**Architecture:** una migración reemplaza la de `9a457ac`: tabla `invite_codes`, funciones
`SECURITY DEFINER` para generar, canjear y anular códigos, `create_group` sin miembros,
`update_group_with_members` sin altas, y `can_message` como regla única de `messages_insert` y de
`push/send`. La app pierde la búsqueda por correo y gana «Ingresar código» (ajustes) y «Generar
códigos» (cuidador e institución).

**Tech Stack:** Supabase (Postgres 15, RLS, CLI 3.1.0 local en Docker), Next.js 16 (`web/`, solo
API), Vite + React + Capacitor (`mobile/`), Vitest, `test:auth` (`web/tests/auth/flujo-autenticado.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-14-circulo-de-confianza-design.md`

## Global Constraints

- Nada se sube: ni push, ni PR. Commit local solo con OK de Alejandro **por commit**; sin autoría
  de Claude; mensaje sin acentos.
- La migración **no** se aplica a producción (`xxbvzvoglnxrgcwhkktc`). Solo el Supabase local:
  puertos 5452x, contenedor `supabase_db_PictoLink-AppMovil` (nombrarlo siempre; nunca 5432x ni
  5442x). `npx supabase@3.1.0 db reset` antes de medir. Nunca `db push` ni `db pull`.
- Ningún error crudo de la base al usuario: la app muestra textos fijos; la API responde
  `{ error: 'Forbidden' | 'Internal error' | … }`.
- Códigos: 10 caracteres de `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, de un solo uso, vencen a los
  7 días, se muestran `XXXXX-XXXXX`, se aceptan con minúsculas, espacios y guiones.
- Generan códigos y crean grupos solo `user_type` `companion` o `institution` (nulo se rechaza).
  Lote: 1 a 50 códigos por llamada.
- El tablero AAC no se toca.
- `mobile`: `npm run lint` con `--max-warnings=86` (techo actual), sin avisos nuevos.
- Antes de concluir algo de `test:auth`: `netstat -ano | grep ":3000 .*LISTENING"` y comprobar
  que el PID es el `next dev` de esta corrida (en la sesión anterior respondió uno viejo).

## Review Focus

1. **Código escrito «a mano»** (`abcde fghjk`, `ABCDE-FGHJK`): se canjea igual. Test en Task 1 (SQL)
   y Task 3 (normalización en la app).
2. **Dos cuentas canjean el mismo código a la vez**: entra exactamente una. Test en Task 1.
3. **Código de contacto entre dos que ya son contactos**: no falla ni duplica filas. Test en Task 1.
4. **Unirse a un grupo del que ya es miembro**: no falla ni duplica. Test en Task 1.
5. **El creador borra el grupo con códigos vivos**: los códigos dejan de servir. Test en Task 1.

---

### Task 1: Migración y comprobaciones de base en `test:auth`

**Files:**
- Delete: `supabase/migrations/20261212004500_sec18_contacto_reciproco.sql` (`git rm`; nunca salió del local)
- Create: `supabase/migrations/20261214120000_dec18_vinculos_por_codigo.sql`
- Modify: `web/tests/auth/flujo-autenticado.mjs`

**Interfaces:**
- Produces (SQL, todo en `public`, todas con `REVOKE EXECUTE … FROM PUBLIC, anon` y `GRANT … TO authenticated, service_role`):
  - tabla `invite_codes(code text PK CHECK (code ~ '^[A-HJKMNP-Z2-9]{10}$'), created_by uuid NOT NULL → auth.users ON DELETE CASCADE, group_id uuid NULL → groups ON DELETE CASCADE, expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days', used_by uuid NULL → auth.users ON DELETE SET NULL, used_at timestamptz, created_at timestamptz NOT NULL DEFAULT now())`. RLS activo; una sola política: `SELECT` con `created_by = auth.uid()`. Sin políticas de escritura.
  - `create_invite_codes(p_group_id uuid DEFAULT NULL, p_count int DEFAULT 1) RETURNS TABLE(code text, expires_at timestamptz)` — `42501` si el tipo no es `companion`/`institution` o si `p_group_id` no es de `auth.uid()`; `22023` si `p_count` no está en 1..50. Aleatoriedad: `extensions.gen_random_bytes`.
  - `redeem_invite_code(p_code text) RETURNS json` — `{"kind":"contact","contact_id":uuid,"display_name":text}` o `{"kind":"group","group_id":uuid,"name":text}`. Normaliza con `upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g'))`. `SELECT … FOR UPDATE`. Inexistente, usado, vencido o propio → **el mismo** `RAISE EXCEPTION 'codigo invalido' USING ERRCODE = 'P0002'`. Contacto: dos filas en `contacts` (`custom_name` = `display_name` del otro, `role` `'Familia'`), `ON CONFLICT (user_id, contact_id) DO NOTHING`. Grupo: `group_members` `ON CONFLICT DO NOTHING`.
  - `revoke_invite_code(p_code text) RETURNS void` — borra el código si es de `auth.uid()` y no se usó; si no, no hace nada.
  - `create_group(p_name text) RETURNS json` — `row_to_json` del grupo, como la vieja; `42501` por tipo; inserta solo al creador.
  - `update_group_with_members(p_group_id uuid, p_name text, p_description text DEFAULT NULL, p_avatar_url text DEFAULT NULL, p_remove_ids uuid[] DEFAULT NULL) RETURNS json` — el cuerpo actual sin la parte de altas.
  - `can_message(other uuid) RETURNS boolean` — `is_mutual_contact(other)` o comparten un grupo. `STABLE SECURITY DEFINER SET search_path = ''`.
  - `is_mutual_contact(other uuid)` — igual que en `9a457ac`.
  - Política `messages_insert`: `sender_id = auth.uid() AND public.can_message(receiver_id)`.
  - Se borran: política `contacts_insert`; `create_group_with_members(text, uuid[], text[])`; `update_group_with_members(uuid, text, text, text, uuid[], text[], uuid[])`; `get_user_id_by_email(text)`; trigger `on_message_auto_contact` y `auto_create_reverse_contact()`. La migración es idempotente (`IF EXISTS` / `IF NOT EXISTS` / `CREATE OR REPLACE`).

- [ ] **Step 1: Reescribir el armado de `main()` en `flujo-autenticado.mjs`**

Cuatro usuarios con `crearUsuario` y perfil insertado con `admin.from('profiles').insert({ id, display_name, user_type })`:
`a` companion, `b` communicator, `c` companion (desconocido), `i` institution. Un cliente por
usuario: `const como = (token) => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } })`.
Ningún contacto ni miembro se crea con `admin`: solo perfiles y, en la comprobación de vencido,
`admin.from('invite_codes').update({ expires_at: '2000-01-01' })`. Se quitan los inserts de
`contacts` y `group_members` con `admin` que hay hoy. El `finally` borra los cuatro usuarios.

- [ ] **Step 2: Escribir las comprobaciones de base** (todas con `record(nombre, ok, detalle)`; `rpc` = `cliente.rpc`)

```js
// sin vínculo
record('C→B mensaje sin vínculo → 42501', (await comoC.from('messages').insert({ sender_id: c.id, receiver_id: b.id, content: 'x' })).error?.code === '42501');
record('C inserta contacto directo → 42501', (await comoC.from('contacts').insert({ user_id: c.id, contact_id: b.id, custom_name: 'B' })).error?.code === '42501');
record('C inserta en invite_codes → 42501', (await comoC.from('invite_codes').insert({ code: 'ABCDEFGHJK', created_by: c.id })).error?.code === '42501');
record('create_group_with_members ya no existe', (await comoC.rpc('create_group_with_members', { p_name: 'x' })).error?.code === 'PGRST202');
// contacto por código
const [{ code: kAB }] = (await comoA.rpc('create_invite_codes')).data;          // /^[A-HJKMNP-Z2-9]{10}$/
const conGuion = `${kAB.slice(0, 5).toLowerCase()}-${kAB.slice(5)}`;
const rAB = await comoB.rpc('redeem_invite_code', { p_code: conGuion });
record('B canjea con minúsculas y guion → contacto de A', rAB.data?.kind === 'contact' && rAB.data?.contact_id === a.id);
record('quedan las dos filas de contacto', (await admin.from('contacts').select('id').or(`and(user_id.eq.${a.id},contact_id.eq.${b.id}),and(user_id.eq.${b.id},contact_id.eq.${a.id})`)).data?.length === 2);
record('A→B mensaje tras el canje → aceptado', !(await comoA.from('messages').insert({ sender_id: a.id, receiver_id: b.id, content: 'hola' })).error);
const usado = await comoC.rpc('redeem_invite_code', { p_code: kAB });
record('segundo canje → P0002', usado.error?.code === 'P0002');
// vencido, anulado, propio: mismo error y mismo texto que «usado»
// (A genera k2 → admin lo vence → C canjea; A genera k3 → revoke → C canjea; A genera k4 → A canjea)
//   cada uno: error.code === 'P0002' && error.message === usado.error.message
// Review Focus 3: A genera k5, B lo canjea → ok, y siguen siendo 2 filas
// Review Focus 2: A genera k6; Promise.all de B y C canjeándolo → exactamente uno sin error
// tipos de cuenta
record('B (communicator) genera código → 42501', (await comoB.rpc('create_invite_codes')).error?.code === '42501');
record('B crea grupo → 42501', (await comoB.rpc('create_group', { p_name: 'x' })).error?.code === '42501');
// grupo institucional
const g = (await comoI.rpc('create_group', { p_name: '4B' })).data;              // g.id
record('I genera 3 códigos del grupo', (await comoI.rpc('create_invite_codes', { p_group_id: g.id, p_count: 3 })).data?.length === 3);
record('I pide 51 → 22023', (await comoI.rpc('create_invite_codes', { p_group_id: g.id, p_count: 51 })).error?.code === '22023');
record('C genera códigos del grupo de I → 42501', (await comoC.rpc('create_invite_codes', { p_group_id: g.id })).error?.code === '42501');
// B canjea uno → kind 'group'; I→B mensaje directo aceptado (comparten grupo); C→B sigue 42501
// Review Focus 4: B canjea otro código del mismo grupo → sin error, 1 sola fila en group_members
// C llama update_group_with_members sobre g con p_remove_ids [b.id] → error; I lo hace → B ya no es miembro
// Review Focus 5: I genera k7 de g, llama delete_group(g.id); C canjea k7 → P0002
```

Lo comentado se escribe con el mismo patrón que lo de arriba: cada línea, un `record`.

- [ ] **Step 3: Correr contra la base actual y ver que falla**

Supabase local arriba (cómo levantarlo: cabecera de `flujo-autenticado.mjs`), `npx supabase@3.1.0 db reset`,
`next dev --port 3000` con las variables pisadas, y en `web/`: `npm run test:auth`.
Expected: exit 1; fallan como mínimo `create_invite_codes`, `redeem_invite_code`, `create_group` (no existen).
Anotar el `n/m` exacto: es el primer control negativo.

- [ ] **Step 4: Escribir la migración** con las interfaces de arriba y `git rm` la vieja.

- [ ] **Step 5: `db reset` y correr `test:auth`**

Run: `npx supabase@3.1.0 db reset` y después `npm run test:auth` en `web/`.
Expected: todas las comprobaciones de base en ✓ (las de rutas de Task 2 todavía pueden fallar: anotarlas).
Verificar por el efecto, en el contenedor nombrado:
`docker exec supabase_db_PictoLink-AppMovil psql -U postgres -tAc "select count(*) from pg_trigger where tgname='on_message_auto_contact'"` → `0`.

- [ ] **Step 6: Commit** (con OK de Alejandro)

```bash
git add -A supabase/migrations web/tests/auth/flujo-autenticado.mjs
git commit -m "feat(dec-18): vinculos por codigo de un solo uso en la base"
```

### Task 2: API web — `push/send` con `can_message` y sin `contacts/search`

**Files:**
- Modify: `web/app/api/push/send/route.ts:59-65`
- Delete: `web/app/api/contacts/search/route.ts`
- Modify: `web/tests/smoke/smoke.mjs:62,70` (quitar la ruta y su comentario)
- Modify: `web/tests/auth/flujo-autenticado.mjs`

**Interfaces:**
- Consumes: `can_message(other uuid) → boolean` (Task 1).

- [ ] **Step 1: Comprobaciones de ruta en `test:auth`**

- `push/send` C→B → `403`; A→B (contactos por código) → `200` y `json.ok === true`.
- `push/send` de grupo: I→B con `groupId: g.id` → `200`; C→B con `groupId: g.id` → `403`
  (hacerlo antes de que I saque a B y antes de `delete_group`).
- `/api/contacts/search` → `404`.
- El preflight CORS pasa a `/api/cloudinary/sign` (hoy usa `contacts/search`).
- Se borran las tres comprobaciones de `contacts/search` y la de SEC-4 pasa a: `get_user_id_by_email`
  con y sin sesión → `!ok` (ahora porque no existe).

- [ ] **Step 2: Correr y ver fallar** — Expected: `contacts/search → 404` falla (hoy responde).
- [ ] **Step 3: `push/send`:** cambiar la RPC `is_mutual_contact` por `can_message` (mismo manejo de error: log y `500 Internal error`, `403 Forbidden` si es `false`). Borrar la ruta de búsqueda y su entrada en el humo.
- [ ] **Step 4: Verificar**

Run en `web/`: `npm run typecheck`, `npm run lint`, `npm run test:run`, `npm run test:auth`.
Expected: exit 0 en los cuatro; `test:auth` n/n.
**Controles negativos** (anotar `n/m` de cada uno en el ESTADO): (a) con la migración de Task 1
quitada del directorio y `db reset` → falla; (b) con `push/send` usando `is_mutual_contact` → falla
la de grupo compartido I→B. Restaurar y volver a `db reset`.

- [ ] **Step 5: Commit** (con OK) — `git commit -m "feat(dec-18): push/send con can_message y sin busqueda por correo"`

### Task 3: Lógica de vínculos en la app

**Files:**
- Create: `mobile/lib/vinculos.ts`
- Create: `mobile/tests/unit/vinculos.test.ts`
- Modify: `mobile/lib/store/useChatStore.ts:104-109` y `mobile/tests/unit/mensaje-de-envio.test.ts`

**Interfaces:**
- Produces:
  - `normalizarCodigo(input: string): string` — mayúsculas, sin nada fuera de `[A-Z0-9]`.
  - `formatearCodigo(code: string): string` — `'ABCDEFGHJK'` → `'ABCDE-FGHJK'`.
  - `type Vinculo = { kind: 'contact'; contact_id: string; display_name: string } | { kind: 'group'; group_id: string; name: string }`
  - `generarCodigos(groupId?: string, cantidad?: number): Promise<{ code: string; expires_at: string }[]>`
  - `canjearCodigo(input: string): Promise<Vinculo>` (normaliza antes de llamar)
  - `anularCodigo(code: string): Promise<void>`
  - `mensajeDeVinculo(e: unknown): string`
  - Las tres funciones async relanzan el error de Supabase tal cual; el texto lo pone `mensajeDeVinculo`.

- [ ] **Step 1: Tests**

```ts
expect(normalizarCodigo(' abcde-fghjk ')).toBe('ABCDEFGHJK');
expect(formatearCodigo('ABCDEFGHJK')).toBe('ABCDE-FGHJK');
expect(mensajeDeVinculo({ code: 'P0002', message: 'codigo invalido' })).toBe('Ese código no sirve: puede estar mal escrito, vencido o ya usado.');
expect(mensajeDeVinculo({ code: '42501', message: crudo })).toBe('Esta cuenta no puede generar códigos.');
for (const e of [{ code: '08006', message: crudo }, new Error(crudo), null]) expect(mensajeDeVinculo(e)).toBe('No se pudo completar. Inténtalo de nuevo.');
// mensaje-de-envio.test.ts: el 42501 ahora
expect(mensajeDeEnvio({ code: '42501', message: crudo })).toBe('Todavía no están vinculados: pídele un código a esta persona o a su familia.');
```

- [ ] **Step 2: `npm run test:run` en `mobile/`** — Expected: FAIL (módulo inexistente y texto viejo).
- [ ] **Step 3: Implementar** `vinculos.ts` (RPC con `getSupabase()`, como `useGroupStore`) y el texto nuevo de `mensajeDeEnvio`.
- [ ] **Step 4: `npm run test:run` y `npm run typecheck`** — Expected: exit 0.
- [ ] **Step 5: Commit** (con OK) — `git commit -m "feat(dec-18): codigos de vinculo en la app movil"`

### Task 4: Pantallas

**Files:**
- Create: `mobile/components/IngresarCodigo.tsx` — campo + botón; al canjear muestra «Quedaste vinculado con {display_name}» o «Te uniste a {name}» y recarga contactos y grupos con las funciones de carga que ya tienen `useContactStore` y `useGroupStore`.
- Create: `mobile/components/GenerarCodigos.tsx` — props `{ groupId?: string; conCantidad: boolean }`. Botón generar (con campo 1–50 si `conCantidad`), lista de códigos vivos propios (`invite_codes` filtrado por `group_id`, `used_by is null`, `expires_at > now()`) con `formatearCodigo`, vencimiento y «Anular».
- Modify: `mobile/app/settings/page.tsx` — sección «Ingresar código», para toda cuenta (fuera del tablero).
- Modify: `mobile/components/ContactForm.tsx` — se quita la etapa de búsqueda por correo; queda solo editar nombre, rol y foto de un contacto existente.
- Modify: `mobile/app/chat/page.tsx:762` — se quita «agregar contacto» (la persona solo ingresa códigos, en ajustes).
- Modify: `mobile/app/cuidador/page.tsx:1363` y `mobile/app/dashboard/page.tsx:119` — «agregar contacto» pasa a `<GenerarCodigos conCantidad={false} />`.
- Modify: `mobile/app/cuidador/page.tsx:897` — `rpc('create_group', { p_name })`, sin selector de miembros.
- Modify: `mobile/app/cuidador/page.tsx:525` — `update_group_with_members` sin `p_add_ids`/`p_add_emails`; en el detalle del grupo propio, `<GenerarCodigos groupId={group.id} conCantidad={profile.user_type === 'institution'} />`.

**Interfaces:**
- Consumes: todo lo de Task 3.

- [ ] **Step 1: Implementar** los cambios de la lista. Errores siempre por `mensajeDeVinculo`.
- [ ] **Step 2: Verificar** en `mobile/`: `npm run typecheck`, `npm run lint` (≤ 86 avisos), `npm run test:run`, y `grep -rn "contacts/search\|create_group_with_members\|p_add_emails" mobile --include=*.ts --include=*.tsx | grep -v node_modules` → sin resultados.
- [ ] **Step 3: Prueba en el dispositivo (Alejandro), contra el Supabase local o con el APK de debug**: cuidador genera código de contacto → en la cuenta de la persona, ajustes, se ingresa con minúsculas → aparece el contacto y se pueden escribir; institución crea grupo, genera 3, la persona canjea uno → entra al grupo; un código usado da el mensaje genérico. Lo que no se pruebe aquí va al ESTADO como «no probado en el teléfono».
- [ ] **Step 4: Commit** (con OK) — `git commit -m "feat(dec-18): ingresar y generar codigos en la app"`

### Task 5: Cerrar los documentos

**Files:**
- Modify: `ESTADO-DEL-PROYECTO.md` — filas `SEC-18`, `SEC-10`, `DEC-18` (de «sin aplicar» a «aplicada en local»), y entrada del registro con las cifras medidas en Task 1, 2 y 4 (n/m de `test:auth`, de cada control negativo, lint) y lo que **no** se probó.
- Modify: este plan — anotar las correcciones que trajo ejecutarlo, debajo de la tarea que las trajo.

- [ ] **Step 1: Escribir las dos cosas** con las cifras copiadas de la salida de los comandos, no de memoria.
- [ ] **Step 2: Commit** (con OK) — `git commit -m "docs(dec-18): estado y plan tras implementar"`
- [ ] **Step 3: Entregar a Alejandro** los comandos de PowerShell para subir la rama y abrir el PR a `develop` (cuerpo en un archivo, `--body-file` con ruta absoluta). Aplicar la migración en producción queda para después del merge, a mano.

---

## Correcciones que trajo ejecutarlo (2026-12-14)

- **Task 1:** las comprobaciones de `contacts/search` salieron de `test:auth` aquí y no en Task 2: al borrar `get_user_id_by_email`, la ruta deja de encontrar. El preflight de CORS pasó a `cloudinary/sign`. «Usado» se marca con `used_at`, no con `used_by` (que es `ON DELETE SET NULL` y haría revivir el código). `update_group_with_members` da el mismo `42501` para grupo inexistente y ajeno.
- **Task 2:** también se actualizó `web/lib/supabase/types.ts` (a mano). El typecheck falló primero por tipos viejos que `.next` generó para la ruta borrada; es caché local, no el código.
- **Task 4:** un solo `AgregarContactoModal` para el panel del cuidador y `/dashboard`. Se borró `addContact` del store. Los errores de salir, borrar y editar un grupo dejaron de mostrar `e.message`.
- **Revisión final — error del plan:** Task 4 daba por hecho que `/settings` era accesible para toda cuenta, pero `AppShell` saca de ahí a cuidadores e instituciones. Sin arreglarlo, ningún adulto podía ingresar un código. Arreglado: «Agregar contacto» muestra «Dar un código» y «Tengo un código» (`puedeGenerar`, con test).
- ~~**Sin hacer:** Task 4 Step 3, la prueba en el teléfono.~~ **Hecha el 2026-12-15**, ver abajo.

## Prueba en el teléfono (2026-12-15)

**Contra qué servidor (decisión de Alejandro, 2026-12-15):** el Supabase local, no producción. Un APK
compilado sin más apunta entero a producción (`NEXT_PUBLIC_SUPABASE_URL` sale de `web/.env.local`
y `VITE_API_URL` de `mobile/.env.production`), y producción no tiene la migración. Se usó el
procedimiento de la corrección 16 del plan del bloque E: APK de **debug** con las variables locales
en el proceso, `adb reverse` de 3000 y 54521, `next dev` en `web/`, y la app en el navegador de la PC
(`vite`, puerto 5173) como segunda cuenta. **Medido en `dist/`** antes de instalar: `localhost:54521`
2, `localhost:3000` 1, hosts de producción 0. Para instalarlo hubo que desinstalar el APK de release
del HONOR (firma distinta), con OK de Alejandro. Cuentas creadas en la base local con el mismo perfil
que escribe el onboarding: cuidador, persona, institución y otro adulto.

**Error del plan, encontrado aquí y no por los tests ni por la revisión:** Task 4 puso «Ingresar
código» en `mobile/app/settings/page.tsx`, pero la pestaña «Ajustes» de la persona abre
`/settings/aac` (`components/layout/TopBar.tsx:14`) y **ningún enlace de la app lleva a `/settings`**.
La persona no tenía dónde ingresar un código, aunque Mensajes le dice «ingresa un código en Ajustes».
Mismo género que el de `AppShell` de la revisión final: el componente está bien y la ruta no es la que
el usuario alcanza. **Arreglado:** la sección pasa a `settings/aac/page.tsx` y `settings/page.tsx`
vuelve a ser idéntico al de `develop` (queda como código muerto, anotado en `QA-2`). Gate de `mobile/`
después: typecheck 0, lint 0 errores y 80 avisos, unitarios 33 OK + 1 todo.

**Resultado, cada paso visto en pantalla (captura o texto leído del WebView por CDP) y en la base local:**

| Paso | Resultado |
|---|---|
| Cuidador genera código de contacto (PC) | `XNBC5-FRMZU`, vence 22/12/2026 |
| Otro adulto lo ingresa en minúsculas desde «Agregar contacto» → «Tengo un código» (teléfono) | «Quedaste vinculado con Cuidador.»; 2 filas mutuas en `contacts`; el cuidador ve a «Otro adulto» |
| El mismo código otra vez | «Ese código no sirve: puede estar mal escrito, vencido o ya usado.»; `contacts` sigue en 2 |
| Institución crea «Clase 3B» y genera 3 códigos (PC) | 3 códigos vivos |
| Otro adulto canjea uno sin guion y en minúsculas (teléfono) | «Te uniste a Clase 3B.»; 2 miembros; 1 código usado y 2 vivos |
| **Con el arreglo:** la persona ingresa un código de contacto en Ajustes, en minúsculas | `/settings/aac`, «Quedaste vinculado con Cuidador.»; 2 filas mutuas más (4 en total) |
| La persona canjea un código del grupo, y lo repite | «Te uniste a Clase 3B.» (3 miembros); la segunda vez, el mensaje genérico |
| La persona le escribe al cuidador con un pictograma | `messages` 201 («tú», con su pictograma); `push/send` 200 con `can_message`; el cuidador lo ve en la PC con 1 sin leer |

**Lo que no prueba:** los mensajes de texto entre adultos, porque el HF Space estaba caído (`BUG-12`):
el envío se corta en `textToPictos` y no guarda nada; el push no se recibió en el teléfono (sin
claves de push reales); ni el APK de release, ni producción. Las capturas son del HONOR `ALT_NX3`.
Un control negativo de `can_message` por la UI no se hizo (lo cubre `test:auth`).


### Menores de la revisión final, sin hacer a propósito

- El texto del `42501` («Esta cuenta no puede generar códigos.») también sale al crear o editar un grupo, o al canjear sin sesión.
- En `cuidador/page.tsx`, si `textToPictos` falla, el `catch` solo loguea y el usuario no ve nada (ya estaba antes, en código que se tocó). **Hecho el 2026-12-22** (`BUG-12`): el mensaje sale sólo con texto.
- `push/send` responde 500 a un `groupId` o `recipientId` que no es uuid; debería ser 400, porque es una entrada inválida.
- La prueba de carrera no garantiza que los dos canjes se solapen. Se puede reforzar con `UPDATE … AND used_at IS NULL` y `FOUND`.
- `invite_codes` no tiene limpieza ni tope de códigos vivos por cuenta, ni índices en `created_by` y `group_id`.
- `web/supabase/schema.sql` y `rpc_get_user_by_email.sql` recrean las funciones viejas (anotado en `SEC-10`).
- `SEC-5` es más amplio: el receptor también reescribe `sender_id` (anotado en el `ESTADO`).

## Producción (2026-12-15)

Pasos 1 y 2 del orden de la fila `DEC-18`, hechos a mano por Alejandro después del merge del PR #27:
migración y limpieza en el SQL Editor. Las cifras, en la entrada del registro de ese día. **Lo que
se aprendió:** antes de pegar una migración en una base que no salió de las migraciones, se
comparan contra ella los nombres de las políticas que borra. Un `DROP POLICY IF EXISTS` con un
nombre que no coincide no da error, y la política vieja queda activa sumando permisos. Aquí
coincidían. **Faltan** el deploy de `web` y el APK de release.
