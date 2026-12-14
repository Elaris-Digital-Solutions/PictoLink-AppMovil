# Vínculos por código: contactos y grupos con consentimiento

**Fecha:** 2026-12-14
**Rama:** `fix/sec-18-contacto-reciproco` (sobre el commit local `9a457ac`, que nunca se subió)
**Estado:** aprobado por Alejandro el 2026-12-14; implementado en el Supabase local el mismo día, sin aplicar en producción
**Cierra:** `SEC-18` (incluido el hueco de grupos) y `SEC-10`. **Registra:** `DEC-18`.
**Fuente de verdad del estado del proyecto:** `ESTADO-DEL-PROYECTO.md`. Este documento describe
el diseño; si discrepan sobre qué está hecho, manda el `ESTADO`.

---

## 1. Por qué

Hoy cualquier cuenta autenticada puede, sin que la otra parte haga nada:

- agendar a otra y escribirle (`contacts_insert` solo exige `user_id = auth.uid()`; el trigger
  `on_message_auto_contact` agenda al remitente del otro lado);
- meterla en un grupo, por id o por correo (`create_group_with_members` y
  `update_group_with_members`, `esquema_base.sql:62,169`), y desde ahí escribirle y mandarle push;
- averiguar si un correo tiene cuenta (`SEC-10`, y `contacts/search` como residuo de `SEC-4`).

El arreglo del commit `9a457ac` (contacto mutuo agregado a mano) **no sirve para el producto**: la
persona con discapacidad intelectual no puede distinguir ni agregar contactos, y no cerraba los
grupos.

**Cómo se usa la app de verdad (Alejandro, 2026-12-14):** «cuidador» no es un rol asignado; son
padres, hermanos, profesores. Son ellos quienes manejan los contactos y grupos de la persona,
**desde el teléfono o la tablet que usa la persona**. Las instituciones (colegios, terapeutas)
tienen cuenta de tipo institución.

## 2. La regla

**Todo vínculo se hace con un código: una cuenta lo genera y la otra lo ingresa.** Nadie agrega a
nadie por correo ni por id.

| Vínculo | Quién genera el código | Quién lo ingresa | Resultado |
|---|---|---|---|
| Contacto 1 a 1 | Cuidador o institución | Cualquier cuenta | Las dos quedan agendadas mutuamente |
| Grupo personal (familia) | El cuidador que creó el grupo | Cualquier cuenta | Queda como miembro |
| Grupo institucional (clase) | La institución que creó el grupo | Cualquier cuenta | Queda como miembro |

- **La cuenta de la persona (`communicator`) solo ingresa códigos.** No crea grupos ni genera
  códigos. En la práctica el código lo ingresa el cuidador en el dispositivo de la persona.
- **Personal o institucional sale del tipo de cuenta del creador** (`profiles.user_type` de
  `groups.created_by`): no hace falta columna nueva.
- **Mensaje directo:** se permite si los dos son contacto mutuo **o** comparten un grupo.
- **Mensaje y push de grupo:** remitente y destinatario tienen que ser miembros (como hoy en
  `group_messages`, y como ya hace `push/send` en `9a457ac`).

### Los códigos

- **De un solo uso**, vencen a los **7 días**, y quien los generó puede anular los que no se usaron.
- **Una institución genera varios de una vez** (hasta 50) para una clase: una lista, un código por
  alumno. Esto reemplaza el «código de clase reutilizable» que se habló en la conversación; ver §3.
- **10 caracteres** de un alfabeto de 31 sin ambiguos (`ABCDEFGHJKMNPQRSTUVWXYZ23456789`: sin
  `0/O`, `1/I/L`), mostrados como `XXXXX-XXXXX`, sin distinguir mayúsculas. Cálculo (supuestos, no
  mediciones: 100 intentos por segundo durante 7 días y 1.000 códigos vivos a la vez): con 8
  caracteres de un alfabeto de 32 un atacante acierta alguno con un 5,5 % de probabilidad; con
  10 de 31, un 0,007 %. *(Corregido el 2026-12-14 al escribir el plan: decía «alfabeto de 32» y
  «0,005 %», pero sacar `0 O 1 I L` deja 31.)*
  `# ponytail: sin límite de intentos por cuenta; agregarlo si los códigos vivos pasan de ~10.000.`
- Quien creó el grupo **ve a los miembros y puede sacar a cualquiera** (ya existe
  `update_group_with_members` con `p_remove_ids`; se conserva esa parte).

## 3. Enfoques considerados

1. **Reusar `contacts`, `groups` y `group_members`, más una tabla de códigos** — **elegido**
   (Alejandro, 2026-12-14). Un solo lugar para el chequeo y el menor cambio de esquema.
2. **Tablas aparte para familias e instituciones** («círculos»), distintas de los grupos de chat.
   Duplica la membresía y los grupos de chat igual necesitarían su propia regla.
3. **Seguir con correo, con solicitud y aceptación.** Descartado: la persona no puede aceptar.

**Corrección sobre la conversación — código reutilizable de clase.** Se propuso un código de
clase reutilizable para personas, con el argumento de que filtrarlo hacía poco daño porque «igual
hace falta el teléfono de la persona». **No se sostiene:** el tipo de cuenta lo elige cada uno en
el onboarding (`OnboardingFlow.tsx`) y `profiles_update` deja cambiarlo, así que un desconocido se
crea una cuenta `communicator` y entra a la clase con el código filtrado. Con códigos de un solo
uso, un código filtrado deja entrar a lo sumo a una cuenta, y el alumno al que le tocaba no puede
usarlo: se nota. La generación en lote mantiene la eficiencia que pedía Alejandro.

## 4. Base de datos

Una migración. **Reemplaza el contenido de `20261212004500_sec18_contacto_reciproco.sql`** en vez
de agregar otra: nunca se aplicó fuera del Supabase local.

- **Tabla `invite_codes`:** `code` (PK), `created_by`, `group_id` (nulo = código de contacto),
  `expires_at`, `used_by`, `used_at`, `created_at`. RLS: el creador ve los suyos; nadie inserta ni
  actualiza directo (solo por las funciones).
- **`create_invite_codes(p_group_id uuid default null, p_count int default 1)`**: `SECURITY
  DEFINER`. Solo `companion` o `institution` (un `user_type` nulo también se rechaza); con grupo, exige ser `created_by`; `p_count` entre 1 y 50.
- **`redeem_invite_code(p_code text)`**: `SECURITY DEFINER`. Bloquea la fila (`FOR UPDATE`), exige
  que no esté usado ni vencido y que no lo canjee su creador. Con grupo, inserta en `group_members`;
  sin grupo, inserta las dos filas de `contacts` con `custom_name` desde `profiles.display_name`
  (`ON CONFLICT DO NOTHING`). Marca `used_by` y `used_at`. **Un solo error genérico** para
  inexistente, usado o vencido: no se distingue cuál.
- **`revoke_invite_code(p_code text)`**: el creador anula uno sin usar.
- **`create_group(p_name text)`** reemplaza a `create_group_with_members`: rechaza a
  lo que no sea `companion` o `institution`, inserta solo al creador.
- **`update_group_with_members`** pierde `p_add_ids` y `p_add_emails`; conserva nombre,
  descripción, avatar y `p_remove_ids`. Se borra la firma vieja (si no, la vieja sigue invocable).
- **`messages_insert`:** `sender_id = auth.uid() AND public.can_message(receiver_id)`, con
  `can_message(other)` = `is_mutual_contact(other)` o comparten un grupo. `SECURITY DEFINER`, un
  solo id contra `auth.uid()`, sin `EXECUTE` para `anon` (como `is_mutual_contact` en `9a457ac`).
- **`contacts_insert`:** se borra. Los contactos nacen solo de `redeem_invite_code`.
- Se borran el trigger `on_message_auto_contact` y `auto_create_reverse_contact` (como en
  `9a457ac`), y `get_user_id_by_email`.
- Toda función nueva: `REVOKE EXECUTE … FROM PUBLIC, anon` (nacen ejecutables por `anon`).

## 5. API web

- **`push/send`:** P2P con `can_message`; grupo como en `9a457ac`. Sin error crudo al cliente.
- **`contacts/search`:** se borra la ruta (era la única que buscaba por correo).

## 6. App móvil

- **Ingresar un código:** disponible para toda cuenta. En la de la persona va en ajustes, **fuera
  del tablero** (el tablero AAC no se toca). Muestra con quién o a qué grupo quedó vinculada.
- **Generar código de contacto:** cuidador e institución. Se muestra el código y su vencimiento.
- **En un grupo propio:** generar códigos (con cantidad, para instituciones), ver los vivos y
  anularlos, ver miembros y sacarlos.
- **`ContactForm`** pierde la búsqueda por correo (`chat/page.tsx:762`, `cuidador/page.tsx:1363`,
  `dashboard/page.tsx:119`). Editar un contacto existente (nombre, avatar) se conserva.
- **Crear grupo** deja de pedir miembros (`cuidador/page.tsx:897`) y no aparece para `communicator`.
- Del commit `9a457ac` se conserva el manejo de error de envío: no borrar lo escrito y
  `mensajeDeEnvio` con mensaje genérico; el texto del 42501 pasa a algo como «Todavía no están
  vinculados».

## 7. Pruebas

En `test:auth`, contra el Supabase local, **con clientes de usuario, nunca el admin, en el camino
del atacante** (el error de `9a457ac`: meter a B al grupo con el admin escondía el agujero).

- Positivas: canje de contacto deja las dos filas y permite el mensaje y el push; canje de grupo
  deja al miembro y permite el mensaje de grupo; un miembro le escribe por directo a otro del mismo
  grupo.
- Negativas: mensaje y push a un desconocido; segundo canje del mismo código; código vencido;
  código anulado; canjear el propio; `communicator` crea grupo o genera código; generar código
  para un grupo ajeno; `create_group_with_members` y `contacts/search` ya no existen; insert directo
  en `contacts` y en `invite_codes`.
- Control negativo: las mismas pruebas sin la migración tienen que fallar.

## 8. Producción

*(Corregido el 2026-12-14, después del PR #27: lo existente **no** queda. Se borran todos los contactos y las membresías que no son del creador con `supabase/manual/2026-12-14_dec18_limpieza_vinculos_produccion.sql`, porque ningún vínculo viejo nació de un código. Lo que sigue era la idea original.)* Sin usuarios desde 2026-07-29. Lo existente queda: las filas de contacto de un solo lado (2 de 22,
sin mensajes) dejan de permitir mensajes, y los grupos actuales conservan sus miembros. La
migración se aplica a mano, por Alejandro, después del Supabase local; nunca al mergear.

## 9. Fuera de alcance

- Límite de intentos de canje (ver el `ponytail` de §2).
- `profiles_select` con `USING (true)`: cualquier autenticado lee todos los perfiles. Es otro
  hallazgo; se anota en el `ESTADO` si no está.
- `useContactStore.ts:128` hace `update` sobre `contacts` y no hay política de `UPDATE`: editar un
  contacto probablemente no guarda nada. Preexistente; se verifica y se anota aparte.
- Cambiar de tipo de cuenta después del onboarding.
- Transferir un grupo si su creador deja la app.
