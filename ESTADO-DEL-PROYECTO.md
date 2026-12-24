# PictoLink — Estado del proyecto y registro de cambios

> **Propósito:** documento vivo. Registra el estado de la arquitectura, los hallazgos
> pendientes y lo que se va corrigiendo camino a publicar en App Store y Play Store
> con modalidad freemium.
>
> **Cómo usarlo:** cada hallazgo tiene un **ID estable** (`P0-1`, `SEC-3`, `PERF-2`…).
> Al corregir algo: marca la casilla, cambia el estado, y añade una línea en el
> [Registro de cambios](#12-registro-de-cambios) al final con la fecha, el ID y el commit.
> Los IDs no se reutilizan ni se renumeran, aunque se cierren.

- **Auditoría inicial:** 2026-07-26
- **Última actualización:** 2026-10-31 (revisión de arquitectura tras dos meses sin actividad: el estado del 2026-08-30 se re-midió y coincide. `P0-7` **está desplegado** desde el 2026-08-30, pero el panel **no se puede activar todavía**: el SMTP por defecto de Supabase sólo envía correos a los miembros del equipo. `DEC-9` registra dónde vive el freemium. `BUG-9`: el push lo dispara el teléfono del emisor y sus fallos se tragan en silencio. `DEC-10`: el dominio propio se compra, pero más adelante. **Por la tarde, Supabase volvió a responder**, el proyecto **no tiene SMTP propio**, *Confirm email* **está apagado** y Alejandro sólo tiene **acceso de invitado** al panel. **2026-11-01:** `SEC-17` cerrada por hotfix en producción (`next` 16.4.3); tanda `E.1` cerrada en su rama — la app vive en `mobile/` y `web/` es landing + API; ver el registro. **2026-11-11:** tanda `E.2` cerrada en su rama — la app corre como APK en un teléfono real, habla con el TTS del sistema y tap→voz da una mediana de 239 ms, de la que el WebView pone ~30; `DEC-1` confirmada; nuevos `DEC-13`, `DEC-14`, `BUG-11` y `PERF-10`; `BUG-11` arreglado ese mismo día en su propia rama: sin red, la app abre en el tablero y habla)

> 🟢 **El proyecto de Supabase responde otra vez: medido el 2026-10-31 hacia las 16:52 (UTC-5)**;
> cuándo volvió exactamente no se sabe. Medido
> con el mismo control que la caída: `xxbvzvoglnxrgcwhkktc.supabase.co` resuelve (dos registros A)
> y el subdominio inventado sigue dando *«DNS name does not exist»*; el MCP responde a `list_tables`
> y a un `select` con `execute_sql`. **Lo que esto no dice:** por qué cayó ni quién lo reanudó — la
> pausa sigue sin confirmar, y la fecha de pausa sigue sin conocerse. **Acceso:** Alejandro tiene
> **acceso de invitado** al proyecto: ve el panel pero no puede cambiar la configuración. Lo que el
> panel pida modificar (`P0-7` pasos 0 a 5) lo tiene que hacer quien sea dueño o administrador, y
> **no consta quién es**. **El costo para el freemium sigue en pie:** el plan gratuito puede volver
> a pausar; el Pro no pausa.
>
> ~~🔴 **El proyecto de Supabase no responde desde, al menos, el 2026-10-31.**~~ *Caducó el mismo
> día; se deja para que se entienda el registro.* Medido ese día:
> `xxbvzvoglnxrgcwhkktc.supabase.co` da **«DNS name does not exist»**, igual que un subdominio
> inventado de control, mientras `supabase.co`, `supabase.com` y `github.com` sí resuelven desde
> la misma máquina; y el MCP responde *«Database is possibly not accessible»* tanto a
> `execute_sql` como a `list_tables`. Es el proyecto de la app (`NEXT_PUBLIC_SUPABASE_URL` en
> `web/.env.local`). **Hipótesis más probable, sin confirmar:** pausa automática del plan
> gratuito. Según la documentación (*Platform → Project Pausing*), los proyectos Free se pausan
> tras **7 días** de poca actividad y **se pueden restaurar durante 90 días desde la pausa**;
> pasado ese plazo ya no se restauran desde el panel. **La fecha de pausa no se conoce:** está en
> el correo de confirmación que Supabase manda al dueño. **Si es eso, la app en producción no
> funciona para nadie del piloto.** Se cierra mirando el panel: *Resume project* si está pausado.
> **Costo que esto destapa para el freemium:** con usuarios reales, el plan gratuito puede volver
> a pausar la base; el plan Pro no pausa.
- ~~**Última actualización:** 2026-08-30 (…`P0-7` **integrado en `develop` pero no desplegado**…)~~ *Caducó el mismo 2026-08-30 con el PR #9 (`develop`→`main`, merge `0e76d76`); corregido el 2026-10-31.*

> **Restricción de planificación (decidida 2026-07-27):** no hay fecha límite del proyecto.
> El criterio de orden es **riesgo/costo activo primero, y agrupar todo lo legal, comercial
> y de pictogramas en un único bloque final** — incluido cualquier trabajo técnico que sea
> más barato hacer en ese mismo movimiento. Ver [§9 Roadmap](#9-roadmap-orden-revisado).
- **Commit base de la auditoría:** `057a1ed` (Add local pictogram overrides and notes)
- **Rama:** `main`

### Leyenda de estados

| Símbolo | Significado |
|---|---|
| 🔴 | Abierto — bloqueador |
| 🟠 | Abierto — importante |
| 🟡 | Abierto — menor |
| 🔵 | En progreso |
| 🟢 | Resuelto y verificado |
| ⚪ | Descartado / no aplica (justificar en el registro) |

---

## 1. Veredicto ejecutivo

**El proyecto hoy es una PWA web (Next.js 16 + Supabase), no una app móvil.** No existe
proyecto nativo, ni Capacitor, ni React Native, ni build para iOS/Android. Publicar en
las tiendas no es un paso de empaquetado: requiere una decisión arquitectónica y
reescribir tres subsistemas (auth, push, TTS).

| Eje | Estado inicial | Estado actual | Notas |
|---|---|---|---|
| Producto / UX | 🟢 Avanzado | 🟢 | Tablero AAC con ~44 páginas curadas por terapeuta, dos interfaces (AAC / cuidador), chat P2P y grupos |
| Arquitectura web | 🟡 Funcional con deuda | 🟡 | Todo client-side, sin capa de servicio, páginas de 1000–1400 líneas |
| Seguridad / RLS | 🔴 Fallos explotables | 🟠 | **19 hallazgos `SEC`, 11 cerrados** (contados el 2026-12-23). De los 8 abiertos, 3 son de severidad media (`SEC-3`, `SEC-4`, `SEC-13`), 4 baja y 1 aceptado (`SEC-15`). `P0-2` y `SEC-12`, los dos críticos que quedaban, están en producción desde el 2026-12-23 |
| Rendimiento / costos | 🔴 Problemas graves | 🟠 | **Los 22 MB por usuario ya no están** (`PERF-1` cerrado). Siguen el polling permanente (`PERF-2`) y la ausencia del índice más caliente del esquema (`PERF-7`) |
| Calidad de ingeniería | 🔴 Ausente | 🟠 | Gate `npm run verify:full` operativo: typecheck + lint + 13 tests unitarios + build + 27 comprobaciones de humo sobre la app corriendo. Falta CI, tests de RLS y del flujo de mensajes |
| Preparación tiendas | 🔴 No iniciada | 🔴 | Faltan bloqueadores legales y de guidelines |
| Licencia de contenido | 🔴 **Bloqueador legal** | 🟠 | Decidido: set propio generado con IA. Deja de ser negociación externa y pasa a ser producción + migración interna (`P0-1`) |

---

## 2. Arquitectura actual (mapa real)

```
web/  (Next.js 16.1.6 · React 19 · App Router · Tailwind 4 · Webpack)
│
├── app/
│   ├── page.tsx              → spinner, delega routing al AppShell
│   ├── layout.tsx            → PWARegistry + StoreHydrator + SessionTracker + AppShell
│   ├── onboarding/           → auth (email+password) + selección de rol
│   ├── chat/       1013 L    → interfaz AAC (comunicador)
│   ├── cuidador/   1373 L    → interfaz cuidador (chat, grupos, ajustes)
│   ├── settings/, dashboard/
│   └── api/                  → push/send, push/subscribe, contacts/search,
│                               cloudinary/delete, health-check
├── components/
│   ├── layout/AppShell.tsx  318 L → hydration gate + verificación de sesión +
│   │                                 permiso de notificaciones + orientation lock +
│   │                                 route guard  ← 5 responsabilidades
│   └── board/               → AACBoard, AACButton, SentenceBar, PredictionBar…
├── lib/
│   ├── store/               → 7 stores Zustand (chat, group, board, contact,
│   │                          profile, phraseLog, chatNav)
│   ├── supabase/            → client / server
│   ├── ai/                  → cliente del HF Space (FastAPI externo)
│   └── pictograms/, cloudinary.ts, notifications.ts, analytics.ts
├── data/aac-grid-layout.ts  6082 L / 520 KB  ← se empaqueta en el bundle cliente
├── worker/index.ts          → SW custom (push + notificationclick)
├── supabase/schema.sql      → 8 tablas, RLS, 9 funciones SECURITY DEFINER
├── supabase/queries/        → SQL de métricas del piloto (reemplaza al panel admin)
└── tests/unit/              → suite Vitest
```

> **Ya no existe middleware.** `proxy.ts` se borró el 2026-07-27 junto con el panel
> administrativo: era su única razón de ser. **No hay ninguna protección server-side de
> rutas** — cosa que en la práctica ya era cierta, porque el matcher solo cubría `/admin`
> (ver `BUG-3`). El guard real es 100% cliente, en `AppShell`.

**Dependencias externas críticas**

| Servicio | Uso | Riesgo |
|---|---|---|
| Supabase | BD, auth, realtime | Único punto de fallo de todo el backend |
| `static.arasaac.org` | CDN de imágenes de pictogramas | **Provisional** — se elimina al desplegar el set propio (`P0-1`). Hoy: licencia NC + dependencia de disponibilidad de un tercero sin SLA |
| HF Space `elarisdigitalsolutions-pictolink` | NLP (predicción, búsqueda, texto↔pictos) | Tier gratuito, cold starts de ~30 s |
| Cloudinary | Avatares | Preset unsigned expuesto (ver `SEC-2`) |
| Vercel | Hosting + analytics + speed insights. **Producción: `https://picto-link-app-movil.vercel.app`, desplegada desde `main`** (no desde `develop`) — medido el 2026-08-30 por `gh api .../deployments` | Analítica condicionada por política de menores (`P0-8`) |

**Nota arquitectónica clave:** la app es *client-heavy por diseño* — casi todo es
`'use client'`, la lógica vive en stores Zustand que hablan directo a Supabase vía RLS,
y Next.js solo aporta el shell, 5 route handlers y un middleware. Esto es malo para una
web (sin SSR, sin protección server-side) pero **excelente para portar a móvil**: el
código ya es una SPA disfrazada. Es el mayor activo para el port.

Contrapartida: no existe ninguna capa donde imponer reglas de negocio. Cualquier límite
freemium escrito en el cliente es cosmético.

---

## 3. P0 — Bloqueadores para publicar

### `P0-1` 🟠 Reemplazo del set de pictogramas por uno propio generado con IA

**Decisión tomada (2026-07-27): el set ARASAAC actual es un mockup y será sustituido por
un set propio generado con IA.** Esto cierra `DEC-3` y elimina la dependencia de una
negociación externa que podía tardar meses. Baja de 🔴 a 🟠: ya no puede invalidar el
modelo de negocio, pero sigue siendo un *gate* de la Fase 4 (freemium).

**El bloqueo legal no desaparece con la decisión, desaparece cuando ARASAAC sale del
build desplegado.** Mientras el set actual siga en producción no se puede activar ningún
plan pago: CC BY-NC-SA prohíbe el uso comercial y no distingue entre "provisional" y
"definitivo". Por tanto `P0-1` es prerequisito duro de `P0-6` (IAP).

**Tres condiciones que la generación con IA debe cumplir para que la licencia realmente
deje de ser un problema:**

1. **Generar desde texto, nunca desde imágenes ARASAAC.** Si el pipeline usa
   `img2img`, un fine-tune entrenado sobre el catálogo, o calco/recoloreado sobre un
   picto existente, el resultado es obra derivada y hereda el `NC`. El caso ya existe en
   el repo: las manchas `anaranjado` y `celeste` de `public/pictos/` se hicieron
   recoloreando la mancha roja de ARASAAC (`REVISION-PENDIENTES.md:26,31`) — hay que
   regenerarlas desde cero, no reutilizarlas.
2. **Verificar los términos del generador.** Que el proveedor conceda derechos
   comerciales sobre las salidas en el tier que se vaya a usar (varios los restringen en
   el plan gratuito), y que no haya cláusula de no-competencia. Guardar los términos
   vigentes en el repo con fecha.
3. **Sustituir también los 3 assets de Global Symbols** (`dedo del pie`, `uña del pie`,
   `manos sucias`, sets 110 y 96, licencia nunca verificada). Con set propio ya no hace
   falta verificarla: se regeneran.

**Requisito de producto, no legal — y es el más difícil:** en AAC la **consistencia
visual** del set es un criterio clínico, no estético. Un set con 1813 imágenes de estilo
inconsistente (trazos, encuadre, paleta, representación de personas) es peor para el
usuario que ARASAAC con licencia mal resuelta. Hace falta una guía de estilo fijada
*antes* de generar en volumen, y revalidación del terapeuta sobre el set completo.

**Alcance técnico del reemplazo (medido sobre el commit base):**

| Punto de acoplamiento | Ubicación | Nota |
|---|---|---|
| `pictogramId` en el layout | `data/aac-grid-layout.ts` — **4487 referencias, 1813 IDs únicos** | El campo *es* el ID numérico de ARASAAC. Necesita mapa `id_arasaac → clave propia` |
| URL del CDN construida a mano | `AACButton.tsx:28`, `cuidador/page.tsx:989` y `:1190`, `lib/pictograms/catalog.ts:25` | 4 sitios. Unificar en **una** función antes de migrar, o la migración se hace 4 veces |
| `remotePatterns` del host | `next.config.ts:50` | Cambiar al host propio |
| Frases núcleo con IDs fijos | `lib/store/usePhraseLogStore.ts:44-68` | 22 `arasaacId` hardcodeados |
| **Historial de mensajes en la BD** | `useChatStore.ts:227`, `useGroupStore.ts:299` | Cada mensaje persiste `arasaacId` en su JSON → los mensajes ya enviados quedan huérfanos tras la migración. Decidir: migrar con el mapa, o aceptar degradación a solo-texto en el historial previo |
| Búsqueda NLP por catálogo | `lib/ai/picto-nlp.ts:97` | El HF Space busca contra el catálogo ARASAAC; hay que reindexar con el set propio |
| Overrides locales | `PICTO_OVERRIDES` en `aac-grid-layout.ts:17` + `public/pictos/` (5 archivos) | Es el mecanismo por el que puede entrar el set propio de forma incremental |

**Recomendación de secuencia:** unificar primero el constructor de URL en un solo punto
(`lib/pictograms/catalog.ts:getPictoImageUrl`) y hacer que `pictogramId` pase por una
capa de resolución indirecta. Con eso, el reemplazo del set se convierte en cambiar un
mapa, y se puede hacer por lotes (una carpeta del tablero a la vez) sin romper el resto.
Ese refactor es útil aunque el set tarde, y desbloquea entregar Fase 1 y 2 en paralelo.

- [x] Decisión tomada: set propio generado con IA (2026-07-27) — cierra `DEC-3`
- [ ] Guía de estilo del set definida y aprobada por el terapeuta
- [ ] Términos del generador verificados (uso comercial) y archivados en el repo
- [ ] Capa de resolución indirecta de `pictogramId` (desacopla layout ↔ proveedor)
- [ ] Constructor de URL unificado en un solo punto
- [ ] Set propio generado y hospedado (decidir host: `public/` empaquetado vs. CDN)
- [ ] Revalidación clínica del set completo
- [ ] Decisión sobre el historial de mensajes con `arasaacId` (migrar vs. degradar)
- [ ] `PICTO_OVERRIDES` regenerados sin derivar de ARASAAC (manchas de color)
- [ ] Assets de Global Symbols (sets 96/110) sustituidos
- [ ] **ARASAAC eliminado del build desplegado** ← gate de `P0-6` / Fase 4
- [ ] Pantalla de créditos: atribución del set propio y del pipeline usado

---

### `P0-2` 🔴 `plan_type` es escribible por el usuario

```sql
-- supabase/schema.sql:166
create policy profiles_update on public.profiles for update
    to authenticated using (id = auth.uid());   -- sin restricción de columnas
```

Cualquier usuario autenticado puede hacer `PATCH /rest/v1/profiles` y ponerse
`plan_type = 'premium'`. Además **no existe ninguna lógica de límites en el código**:
buscando `premium|paywall|limit|subscription` el único resultado es el simulador del
dashboard admin. El freemium está modelado, no implementado.

**Fix:** quitar `plan_type` y `user_type` del UPDATE del usuario mediante trigger
`BEFORE UPDATE` que restaure los valores anteriores, o moverlo a una tabla
`subscriptions` sin políticas de escritura para `authenticated`. Los límites deben vivir
en funciones `SECURITY DEFINER` ~~o route handlers~~, nunca en el cliente. *(Corregido el
2026-10-31 por `DEC-9`: la app escribe directo en Supabase, así que un route handler no es un
sitio por el que pasen todas las escrituras. Los límites van en Postgres.)*

- [x] `plan_type` y `user_type` protegidos a nivel de BD — *2026-12-23, en el repo y **aplicado en producción ese mismo día**
      (`supabase/migrations/20261223060000_p02_tipo_y_plan.sql`). El plan lo cambia sólo el servidor; el tipo se elige una vez.
      Se rechaza con `42501` en vez de restaurar el valor: en silencio, la app creería que entró. No impide registrarse
      como cuidador desde el principio, porque el tipo lo declara cada uno*
- [ ] Límites freemium implementados server-side

---

### `P0-3` 🔴 Borrado de cuenta en la app — Apple 5.1.1(v)

Solo existe "Cerrar sesión" (`app/settings/page.tsx:192`). Apple rechaza
automáticamente apps con creación de cuenta que no ofrezcan borrado **dentro** de la app.
Play además exige una ruta de borrado accesible desde web.

Bloqueado técnicamente por `SEC-8` y `SEC-13` (no hay políticas `DELETE` en `profiles`,
`groups`, `messages` ni `group_messages`).

**Alcance ampliado por `SEC-12` (auditoría del 2026-07-27):** no es solo añadir políticas.
`groups.created_by` cascadea en `on delete cascade` y `leave_group` prohíbe que el creador
abandone el grupo. Tal como está, **borrar la cuenta de un cuidador destruye el grupo y todo
su historial para el resto de los miembros**. Hace falta decidir y implementar qué pasa con
los grupos que la cuenta borrada creó: transferir la propiedad al miembro más antiguo,
convertirlos en huérfanos con `created_by` nulo, o exigir transferencia explícita antes de
permitir el borrado. **Es una decisión de producto, no solo técnica.**

Además `PERF-8`: las FKs sin índice hacen que el cascade recorra tablas completas. Conviene
crear esos índices *antes* de implementar el borrado.

- [x] Decidido el destino de los grupos creados por la cuenta borrada (`SEC-12`) — *2026-12-22: hereda el cuidador o la
      institución más antiguos; hecho con triggers, así que también vale al borrar desde el panel. En producción desde el 2026-12-23*
- [x] Decidido qué pasa con los chats de 1 a 1 — *2026-12-23 (Alejandro): se van los mensajes de la cuenta borrada y la otra
      persona conserva los suyos, en un chat a nombre de «Cuenta eliminada»; si nunca le escribió, el contacto desaparece.
      En producción desde ese día (`supabase/migrations/20261224030000_p03_chats_de_cuenta_borrada.sql`)*
- [ ] Borrar también la foto de perfil en Cloudinary: ningún borrado de la base la toca
- [ ] Políticas `DELETE` añadidas al esquema (`SEC-8` + `SEC-13`)
- [ ] Índices de FK creados (`PERF-8`) para que el cascade no bloquee
- [ ] Función `SECURITY DEFINER` de borrado en cascada
- [ ] UI de borrado en ajustes (ambas interfaces)
- [ ] Ruta web de borrado para Play

---

### `P0-4` 🔴 Política de privacidad y términos sin enlace

`components/onboarding/OnboardingFlow.tsx:201` muestra el texto *«Al continuar aceptas
los Términos de uso y Política de privacidad»* como texto plano, sin enlaces. Ambas
tiendas exigen URL de política de privacidad; el formulario de envío la pide.

- [ ] Página pública de política de privacidad
- [ ] Página pública de términos de uso
- [ ] Enlazadas desde onboarding y ajustes

---

### `P0-5` 🔴 Reportar y bloquear — Apple 1.2 (UGC)

PictoLink es una app de mensajería, por tanto contenido generado por usuarios. Apple
exige: filtrado de contenido, mecanismo de reporte, capacidad de bloquear usuarios
abusivos, y datos de contacto de soporte publicados. Hoy no existe ninguno de los cuatro
(el único contacto es `mailto:instituciones@pictolink.app`).

- [ ] Tabla `blocks` + integrada en RLS de `messages`
- [ ] Flujo de reporte de contenido
- [ ] UI de bloqueo de usuario
- [ ] Datos de soporte publicados

---

### `P0-6` 🔴 Compras vía IAP / Play Billing

No hay nada implementado. Apple 3.1.1 y la política de Play obligan a usar StoreKit y
Play Billing para contenido digital — **Stripe está prohibido** para desbloqueos in-app.
Requiere validación de recibos server-side y sincronización del estado hacia
`profiles`/`subscriptions`.

> **Bloqueado por `P0-1`:** no se puede activar cobro mientras el set ARASAAC (CC BY-NC-SA)
> siga en el build desplegado.

- [ ] StoreKit (iOS)
- [ ] Play Billing (Android)
- [ ] Validación de recibos server-side
- [ ] Sincronización de estado de suscripción

---

### `P0-7` 🔵 Confirmación de email: **desplegada el 2026-08-30** (`main` `0e76d76`); panel **bloqueado por el SMTP**

> ~~Título hasta el 2026-10-31: «integrada en `develop` el 2026-08-30, sin desplegar; panel pendiente».~~
> Caducó el mismo día con el PR #9. **Desplegado, verificado por efecto con control negativo** el
> 2026-08-30: `/auth/confirm` en producción devuelve una página de PictoLink y una ruta inventada
> (`/auth/ruta-inventada-que-no-existe-9f3a`) devuelve 404; lo único que cambia entre las dos
> peticiones es la ruta. **Eso no dice nada de `verifyOtp`**, que sigue sin haber corrido nunca.

`components/onboarding/OnboardingFlow.tsx:99` mostraba al usuario el mensaje:
*«ve a tu panel de Supabase > Authentication > Providers > Email y apaga Confirm email»*.
Eso significa que producción corre con verificación de correo desactivada: habilita
registro con correos de terceros y suplantación de identidad. Tampoco existía flujo de
recuperación de contraseña.

**Hallazgo del 2026-08-28, y es el que ordena la tanda: activar la casilla del panel
sin desplegar antes este código rompe todo registro nuevo.** No es un flag independiente
del código. Con la confirmación activada `signUp` devuelve `session: null`, y el
código anterior no miraba el valor de retorno: mandaba al usuario al paso de crear el
perfil, que sin sesión RLS rechaza. **El mensaje de la línea 99 existía justamente
porque alguien ya había chocado con esto** — la salida elegida entonces fue explicarle
al usuario final cómo apagar la verificación en un panel que no es suyo.

**Orden obligatorio: primero el despliegue del código, después la casilla del panel.**

Hecho (`fix/e-a-p0-7-confirmacion-email`):

- [x] `signUp` mira `data.session` y deriva a una pantalla de «revisá tu correo»
- [x] Ruta `/auth/confirm` con `verifyOtp` sobre `token_hash` — **una sola ruta para
      los dos flujos**, porque el parámetro `type` distingue alta de recuperación
- [x] Flujo de reset completo: `resetPasswordForEmail` + pantalla de contraseña nueva
- [x] Mensaje de debug eliminado
- [x] Deja de mostrarse el error crudo de PostgREST al usuario (id de correlación en su
      lugar), y el `catch` que sólo logueaba y seguía deja de dar el alta por buena
- [x] `mensajeDeAuth` devuelve **el mismo texto** para «credenciales inválidas» y
      «correo sin confirmar», para no abrir un segundo oráculo de enumeración
      además del de `SEC-4`

Falta, y **nada de esto lo cierra el gate**. **En este orden**, y el último paso es el que no
tiene vuelta atrás para los usuarios:

> **Hallazgo del 2026-10-31, y reordena la lista: el paso 0 no estaba.** La documentación de
> Supabase (*Auth → SMTP*, consultada ese día) dice que el servidor de correo incluido **sólo
> entrega a las direcciones de los miembros del equipo de la organización**; cualquier otra
> falla con `email_address_not_authorized`, y además tiene un límite bajo de envíos por hora.
> **Consecuencia:** activar *Confirm email* sin SMTP propio rompe el alta de **todo** usuario real
> igual que si el código no estuviera desplegado — sólo que con otro error. Y por el mismo motivo,
> **si el proyecto no tiene SMTP propio, la recuperación de contraseña ya hoy no le llega a ningún
> usuario real**. ~~**No consta si lo tiene:** nadie lo ha mirado.~~ **Mirado el 2026-10-31 en el
> panel por Alejandro: el proyecto no tiene SMTP propio activo.** Así que lo de la frase anterior
> aplica — **según la documentación**: lo que sigue sin probarse es el envío real a un correo que
> **no** sea del equipo.
>
> **Estado del panel:** los pasos se entregaron el 2026-08-30 a las 02:13. El 2026-10-31 Alejandro
> **no recuerda haber tocado nada** en agosto. ~~Es un recuerdo, no una medición: se confirma mirando
> *Authentication → Providers → Email* (*Confirm email*).~~ **Mirado el 2026-10-31 en el panel por
> Alejandro: *Confirm email* está apagado.** O sea que **producción sigue hoy con el problema que
> abrió `P0-7`**: cualquiera puede darse de alta con un correo ajeno. Los pasos 1 a 3 (plantillas y
> Site URL) **no se miraron**. **La consulta que lo habría medido corrió
> el 2026-10-31 y no dice nada:** `auth.users` tiene **13** cuentas, **0** sin confirmar y **0** altas
> desde el 2026-08-30 (la última es del 2026-06-03). Sin altas posteriores, «todas confirmadas» es
> compatible con la casilla activada y con la casilla apagada.
>
> **El paso 0 está bloqueado por `DEC-10`:** sin dominio propio no hay remitente que verificar.

- [ ] **0. SMTP propio** (*Authentication → Emails → SMTP Settings*). Necesita un proveedor de
      correo y, en la práctica, un dominio remitente verificado — **la app no tiene dominio
      propio todavía** (`pictolink.app` no resuelve). Sin esto, nada de lo de abajo sirve
- [ ] 1. Plantilla *Confirm signup*: cambiar `{{ .ConfirmationURL }}` por
      `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`
- [ ] 2. Plantilla *Reset password*: lo mismo con `type=recovery`
- [ ] 3. Site URL del proyecto: **`https://picto-link-app-movil.vercel.app`**, el dominio de
      producción. Sacado de `gh api repos/.../deployments` el 2026-08-30: deployment Production
      sobre `0e76d76`, `state=success`. **Vercel despliega desde `main`, no desde `develop`.** La
      URL con hash del deployment tiene Deployment Protection (302 a `vercel.com/sso-api`); la
      estable es la pública
- [ ] 4. Marcar como confirmadas las cuentas existentes (**decidido el 2026-08-28**, ver
      registro: se da por buena una propiedad de correo que nunca se probó). En el **SQL Editor**
      del panel ~~, porque `execute_sql` del MCP da timeout~~ *(el 2026-10-31 `execute_sql` sí
      respondió a un `select`; no se probó escritura y no se prueba con este `update`)*. Lo corre
      quien tenga permisos de escritura: **Alejandro sólo tiene acceso de invitado**. Medido el
      2026-10-31: el primer `select` ya da **0**, así que hoy el `update` no tendría nada que hacer —
      se repite el recuento justo antes del paso 5, por si hubo altas. Los tres, en orden — sin el primero no
      se sabe si el `update` hizo algo o no había nada que hacer, y el tercero tiene que dar **0**:

      ```sql
      select count(*) from auth.users where email_confirmed_at is null;
      update auth.users set email_confirmed_at = now() where email_confirmed_at is null;
      select count(*) from auth.users where email_confirmed_at is null;
      ```
      *(Escrito por primera vez el 2026-10-31: el SQL se entregó el 2026-08-30 y no quedó en
      ningún documento.)*
- [ ] 5. Activar *Confirm email* (*Authentication → Providers → Email*). **El último.** Antes del 4,
      deja fuera a las cuentas viejas; antes del 0, a todas las nuevas
- [ ] 6. **Ejecutar el flujo real** con un correo **que no sea del equipo**: registrarse, recibir
      el correo, hacer clic. Es lo único que cierra `P0-7`. Nada de lo verificado hasta ahora
      llamó a `verifyOtp` contra Supabase ni envió un correo.
      **Desde `E.1.5` (2026-10-31) este paso depende de `E.5`:** `/auth/confirm` sigue en `web/`,
      pero redirige a `/onboarding`, que ya no existe ahí — la app se mudó a `mobile/`. Medido:
      sin token responde 307 → `/onboarding?auth_error=enlace`, idéntico a antes. En el teléfono
      el enlace del correo tiene que abrir la app (*deep link*, `E.5`); hasta entonces el flujo sólo
      se puede ejercer en el navegador con `mobile/` en modo dev, que hace de proxy de `/auth`

---

### `P0-8` 🔴 Decisión pendiente: ¿el público incluye menores de edad?

Probable en AAC. Kids Category de Apple (5.1.4) y Families Policy de Play prohíben
analítica de terceros y recolección de datos sin consentimiento verificable de un adulto.
Hoy hay `@vercel/analytics`, `@vercel/speed-insights` y una tabla `analytics_events`
propia. Habría que condicionar los tres y evaluar COPPA/GDPR-K.

**Decisión de producto que hay que tomar antes de rellenar los formularios de tienda.**

> **Cambio del 2026-07-27:** borrado el panel admin, **la app ya no lee `analytics_events`
> desde ningún lado**. Se sigue recolectando (decisión explícita del usuario) desde cuatro
> escritores — `SessionTracker.tsx` (`session_start`/`session_end`), `AACBoard.tsx`
> (`aacboard_opened`/`aacboard_pictogram_used`), `OnboardingFlow.tsx`
> (`onboarding_completed`) y `lib/hooks/useSpeech.ts` (`voice_tts_used`) — y se consulta a
> demanda con `web/supabase/queries/pilot-metrics.sql`. Los datos se conservan porque son
> la única evidencia para validar el freemium (`F.5`).
>
> **Consecuencia para este hallazgo:** al rellenar App Privacy y Data Safety hay que
> declarar esa recolección igual. Si `DEC-2` sale «sí incluye menores», el consentimiento
> verificable no aplica solo a Vercel Analytics: aplica también a `analytics_events`. Los
> cuatro escritores son el punto donde habría que condicionarla.

- [ ] Decisión tomada y documentada
- [ ] Analítica condicionada según la decisión
- [ ] Formulario App Privacy (Apple) completado
- [ ] Formulario Data Safety (Play) completado

---

## 4. Seguridad — hallazgos técnicos

| ID | Sev. | Hallazgo | Ubicación | Estado |
|---|---|---|---|---|
| `SEC-1` | 🟢 Resuelta | ~~`/api/cloudinary/delete` no verifica propiedad del `publicId`: cualquier usuario autenticado borra **cualquier** imagen de la cuenta Cloudinary~~ **Resuelto 2026-08-24** en `fix/e-a-sec-1-sec-2-cloudinary`. **El enunciado se quedaba corto:** decía «verificar propiedad», y verificarla **contra la base es imposible** — los cinco llamadores destruyen la imagen *anterior* después de haber escrito la URL nueva, así que el `publicId` viejo ya no está en ninguna fila, y en `delete_group` la fila entera desapareció. Lo destapó buscar los llamadores, no releer la ruta: **el archivo solo no contiene la información que lo condena.** La propiedad pasa a ir dentro del propio `publicId` (`users/{uid}/…`), lo que la hace independiente del orden de las llamadas — y eso **solo es posible con `SEC-2` resuelto**, así que los dos son un único arreglo | `app/api/cloudinary/delete/route.ts`, `lib/cloudinary.ts` (`ownsPublicId`) | [x] |
| `SEC-2` | 🟢 Resuelta | ~~Preset de subida Cloudinary *unsigned* y expuesto en el bundle → subida arbitraria de imágenes a tu cuenta, sin límite de tamaño/tipo ni moderación~~ **Resuelto 2026-08-24.** La subida pasa por `/api/cloudinary/sign`, que exige sesión y firma con la carpeta `users/{uid}`. La constante `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` desaparece del código. **Verificado por efecto sobre el bundle compilado, con control positivo:** `NEXT_PUBLIC_SUPABASE_URL` aparece en **6** archivos de `.next/static` (o sea que Next sí incrusta las `NEXT_PUBLIC_*`, que es lo que hace válida la medición), y el preset aparece en **0**, la cadena `upload_preset` en **0**, y `api/cloudinary/sign` en **3**. **Lo que esa medición no cubre, y se dice en vez de darlo por hecho:** se hizo sobre un **build local**, así que no dice nada de lo desplegado en Vercel, y **nadie ha subido todavía un avatar real** contra la ruta firmada. Integrado en `develop` el 2026-08-30 (PR #7, merge `beec03b`) | `app/api/cloudinary/sign/route.ts`, `lib/cloudinary.ts` | [x] |
| `SEC-3` | 🟠 Media | `profiles_select using (true)`: cualquier autenticado lee **todos** los perfiles (nombres, avatares, modo, plan) | `supabase/schema.sql:164` | [ ] |
| `SEC-4` | 🟠 Media | `get_user_id_by_email` es `SECURITY DEFINER` invocable por cualquier autenticado → oráculo de enumeración de correos, sin rate limiting. **Corregido 2026-11-11: también sin sesión.** El volcado de producción trae `GRANT ALL … TO "anon"` y la función no mira `auth.uid()`; en la réplica local (Supabase en Docker con ese volcado) la clave anónima la llama con **200**, y el control `get_my_group_ids` (`REVOKE FROM PUBLIC`) da 404. No se probó contra producción. **Arreglado en el código el 2026-11-20** (rama `fix/sec-4-get-user-id-by-email`): migración `20261120054336_sec4_revoke_get_user_id_by_email.sql` (`REVOKE EXECUTE … FROM PUBLIC, anon, authenticated`) y `contacts/search` la llama con service role después de exigir sesión. Medido en el Supabase local: antes `200` sin sesión y `200` con sesión; después `401` (`42501 permission denied`) en los dos, y la ruta sigue encontrando a B (`test:auth` 9/9, con la comprobación nueva). ~~**Falta aplicarla a producción, a propósito** (no se aplica al mergear).~~ **Aplicada en producción el 2026-11-20, a mano en el SQL Editor y después del release a `main`** (PR #23). Medido allí: `anon` y `authenticated` pasan de `true` a `false` en `has_function_privilege`, `service_role` sigue en `true` por su propio `GRANT`, y la RPC llamada sin sesión con la clave pública pasa de **200 a 401**. No se midió en producción que la ruta siga encontrando a un usuario: hace falta una cuenta de producción. Queda: sin límite de frecuencia en la ruta, y `SEC-10` abierto | `schema.sql:273`, `app/api/contacts/search/route.ts` | [ ] |
| `SEC-5` | 🟠 Media | `messages_update_read` permite al receptor actualizar **cualquier** columna, incluidos `content` y `pictograms` → puede reescribir el mensaje que recibió. **Más amplio (revisión del 2026-12-14):** también puede reescribir `sender_id`, o sea atribuirle a cualquier uuid un mensaje que recibió. **Arreglado y aplicado en producción el 2026-12-23** (`supabase/migrations/20261224040000_sec5_receptor_solo_marca_leido.sql`): el receptor sólo puede cambiar `read`. Se aplicó antes que `20261224030000` (`P0-3`): sin este arreglo, un mensaje alterado por una cuenta que se borra quedaría para siempre en el chat de la otra persona | `supabase/schema.sql:178` | [x] |
| `SEC-6` | 🟡 Baja | `/api/health-check` sin auth: expone estado de infraestructura y el modelo HF | `app/api/health-check/route.ts` | [ ] |
| `SEC-7` | ⚪ | ~~`/admin/metrics` usa `service_role` y su única protección es el matcher del middleware~~ **Cerrado 2026-07-27 por eliminación.** El panel administrativo era un prototipo para una presentación puntual y no forma parte del producto publicable (decisión del usuario). Se borraron la ruta, `lib/supabase/admin.ts` y `proxy.ts`. Ya no existe ningún Server Component con `service_role`; la clave solo la usa `/api/push/send`, que sí verifica autorización | — | [x] |
| `SEC-8` | 🟡 Baja | No hay política `DELETE` en `profiles` ni `groups` → imposible implementar borrado de cuenta con el esquema actual (bloquea `P0-3`) | `supabase/schema.sql` | [ ] |
| `SEC-9` | 🟡 Baja | Ningún rate limiting en route handlers ni RPCs (push, búsqueda de contactos, envío de mensajes) | global | [ ] |
| `SEC-10` | 🟠 Media | **Segundo oráculo de enumeración de correos.** `create_group_with_members` y `update_group_with_members` (`SECURITY DEFINER`, invocables por cualquier autenticado) resuelven miembros con `join auth.users u on u.email = lower(trim(m_email))`. Se prueba la existencia de un correo pasándolo como miembro y viendo si aparece la fila. **Arreglar `SEC-4` por separado no cierra la enumeración**: los tres puntos son un solo problema. **2026-12-14: se cierra con `DEC-18`** (las funciones de grupo dejan de recibir correos e ids, y se borran `contacts/search` y `get_user_id_by_email`). **🟡 Arreglado en el Supabase local** (`test:auth`: `create_group_with_members` y la firma vieja de `update_group_with_members` dan `PGRST202`, `contacts/search` da 404). **En la base de producción desde el 2026-12-15:** `create_group_with_members`, la firma vieja de `update_group_with_members` y `get_user_id_by_email` ya no existen (medido en el catálogo). **🟢 Cerrado en producción el 2026-12-15** con el deploy de `web` (PR #29): `POST /api/contacts/search` pasó de 400 a 404, medido antes y después. **Ojo:** `web/supabase/schema.sql` y `web/supabase/rpc_get_user_by_email.sql` (anteriores a las migraciones) todavía recrean las funciones viejas; quien los use para levantar un proyecto reabre `SEC-4`, `SEC-10` y `SEC-18` | `schema.sql:305,359` | [x] |
| `SEC-11` | 🟡 Baja | **Tabla escribible por el usuario sin ninguna restricción.** `analytics_insert` solo valida `user_id = auth.uid()`; `event_type` y `metadata` son texto/JSON arbitrario sin `check`, sin límite de tamaño y sin rate limiting → cualquier autenticado puede inflar la tabla indefinidamente. **Rebajada de 🟠 a 🟡 el 2026-07-27:** su gravedad estaba argumentada como «las decisiones de negocio se apoyan en datos falsificables» porque `/admin/metrics` leía de ahí; borrado el panel, ese argumento se cae. Queda como abuso de almacenamiento y como higiene previa a usar los datos para validar el freemium (`F.5`) | `schema.sql:203` | [ ] |
| `SEC-12` | 🔴 Alta | **El borrado de cuenta destruye datos de terceros.** `groups.created_by` es `on delete cascade` y `leave_group` prohíbe que el creador se vaya. Cuando un cuidador borre su cuenta (obligatorio, `P0-3`), **el grupo y todo su historial desaparecen para el resto de los miembros**, sin aviso. Requiere transferencia de propiedad de grupos → agranda el alcance de `P0-3` **Arreglado en el repo el 2026-12-22 y aplicado en producción el 2026-12-23** (`supabase/migrations/20261223050000_sec12_grupos_sin_creador.sql`); allí se comprobó el catálogo, no se borró ninguna cuenta. Decisión de Alejandro: el grupo pasa al cuidador o la institución con más antigüedad en él; si no queda ninguno, sigue sin administrador; si no queda nadie, se borra. Los mensajes de los demás se conservan y los de la cuenta borrada se van con ella. **Lo que no cubre:** los chats de 1 a 1; los resuelve la migración `20261224030000` (ver `P0-3`), en producción desde el 2026-12-23. **Depende de `P0-2`:** quién hereda sale de `user_type`; se aplicaron las dos juntas | `schema.sql:64,387` | [x] |
| `SEC-14` | 🟢 Resuelta | **Next.js 16.1.6 acumulaba 28 advisories.** Detectado 2026-07-27, resuelto 2026-07-28 en `fix/sec-14-dependency-vulns`. `next` 16.1.6→**16.2.12** cierra los 28 (verificado: 0 advisories propios en 16.2.12), incluidos SSRF por WebSocket upgrade (CVSS 8.6), bypass de middleware por inyección de parámetro dinámico (8.1), XSS con nonces de CSP y exposición no autenticada de endpoints de Server Function. `@supabase/supabase-js` 2.98→**2.111** elimina `ws` del árbol: era **la única vulnerable que corría en producción**, el transporte del chat en vivo. `npm audit fix` cierra `@babel/*` y `fast-uri`. **Advisories reales de 15 a 7.** Ver `SEC-15` para el residual aceptado. | [x] |
| `SEC-15` | 🔵 Aceptada | **Residual de `SEC-14`: 7 advisories que no se pueden cerrar desde acá.** Seis son de *build time* — corren en el pipeline con input propio, no en producción: `postcss` (3, embebido en `node_modules/next/`), `serialize-javascript` (2, vía workbox) y `brace-expansion` (1, vía `minimatch` de eslint/glob). El séptimo es `sharp` <0.35.0 (CVEs de libvips), que **sí** corre en producción con `next/image`, mitigado porque `next.config.ts:47-53` restringe `remotePatterns` a `static.arasaac.org/pictograms/**`: el optimizador no acepta URLs arbitrarias, así que no hay input controlable por un atacante. `postcss` y `sharp` dependen de que Vercel los suba en una próxima versión de `next`; se descartó forzarlos con `overrides` porque `sharp` es binario nativo y divergir de la versión que Next probó arriesga romper el build de Vercel (Linux) sin mitigar un vector real. **`@ducanh2912/next-pwa` no se toca**: el «fix» que propone npm es *bajarlo* de 10.2.9 a 10.2.6 (y luego a 8.7.1), un cambio mayor hacia atrás en el generador del service worker, para mitigar un DoS de CPU en el propio build. **Revisar cuando salga `next` 16.3 estable.** | [ ] |
| `SEC-13` | 🟠 Media | **No hay política `DELETE` en `messages` ni `group_messages`**: nadie puede borrar un mensaje que envió. Problema doble — moderación UGC (Apple 1.2, `P0-5`) y derecho de supresión (GDPR). Extiende `SEC-8`, que solo cubría `profiles` y `groups` | `supabase/schema.sql` | [ ] |
| `SEC-16` | 🟢 Resuelta | **Tres PAT de Supabase completos en el historial público de este repo.** Detectado 2026-08-24. `.claude/settings.local.json` se versionó en `beb3b69` (2026-04-26, un token) y `d130b8e` (2026-04-29, dos más); los tres son `sbp_` de **44 caracteres**, o sea el valor íntegro, y los dos commits son ancestros de `origin/main`. **Verificado por efecto, no deducido:** la API pública de GitHub devuelve `.claude/settings.local.json@d130b8e` con **13 898 bytes**, sin autenticar. Se destrackeó en `5ef32cd` (2026-06-02, *«untrack local Claude settings with secrets»*) y `.gitignore:33` lo ignora hoy — **pero destrackear no borra el historial, y el propio commit que lo destrackea lleva los tokens en su diff**. Un PAT es de la **cuenta**, no de un proyecto: alcanza todos los proyectos de la organización. **No es hallazgo** el JWT del mismo archivo: se decodificó y es `"role":"anon"` del proyecto `xxbvzvoglnxrgcwhkktc`, público por diseño. **Cierre:** revocar los tres en el panel de cuenta + `E.0.1` (push protection verificada con control negativo). **Reescribir el historial no es la contención** — revocado, el valor publicado no vale nada, y un `force-push` a `main` rompe todos los clones. **Revocados y verificado por efecto el 2026-08-29:** `GET https://api.supabase.com/v1/projects` con `Authorization: Bearer <PAT>` devuelve **HTTP 401 en los tres de este repo**, medido el 2026-08-29 — 200 habría significado token vivo. **Los 2 de `UPC-Inventario` (`6f34e0b`, `92cc01c`) también dan 401**, medido el 2026-08-29: los cinco revocados. El comando corre en la PowerShell de Alejandro: el sandbox no alcanza `api.supabase.com`. ~~**Queda abierta sólo por `E.0.1`**: lo publicado ya no vale nada, pero nada impide todavía que se publique otro~~ — **`E.0.1` cerrada el 2026-08-30, y con ella `SEC-16`.** Secret scanning y push protection activados y **probado que bloquean**: un `sbp_` sintético en un push a una rama de descarte fue rechazado con `GH013` nombrando `Supabase Personal Access Token`, y el commit nunca llegó al remoto; el mismo push sin el secreto sí pasó. **Lo que esto no hace:** borrar lo ya publicado — eso lo neutraliza la revocación | historial de `main`, commits `beb3b69` y `d130b8e` | [x] |
| `SEC-17` | 🔴 Crítica | **`next` 16.2.12, la versión de producción, tiene 6 avisos críticos de ejecución remota de código sin autenticación.** Medido el 2026-10-31 con `npm audit` en `web/` (rango afectado `9.3.4-canary.0 – 16.4.0`, **corrección en 16.4.3, sin salto de versión mayor**): entre otros, `GHSA-2xp9-vwfh-vxw4` y `GHSA-2464-fhr4-w9xw` (Image Optimization API con AVIF/SVG), `GHSA-p293-qw3h-jr36` (servidores en Windows), `GHSA-673q-mjm6-r5xr` (`use cache`), `GHSA-vcvr-r3jv-pc5j` (`next/og`), más un SSRF alto en Image Optimization. **Por qué pesa aunque producción no tenga usuarios:** el servidor tiene `SUPABASE_SERVICE_ROLE_KEY` en el entorno y la base guarda 13 cuentas. **No verificado:** cuáles aplican a un despliegue en Vercel, que sirve `/_next/image` con su propia infraestructura. **Medido de paso:** `npm audit` da hoy **29** avisos en `web/` (1 crítico, 9 altos) contra los 7 residuales de `SEC-15` — son avisos publicados en los dos meses sin actividad, no efecto de `E.1`; en `mobile/` da 2 moderados (vitest). Los 2 de `serialize-javascript` que `SEC-15` atribuía a workbox **ya no están**: salieron con `next-pwa` en `E.1.5`. **Corrección hecha el 2026-10-31, sin desplegar todavía:** rama `hotfix/sec-17-next` desde `main`, commit `c52327b` — `next` y `eslint-config-next` a 16.4.3; los 45 paquetes que cambian en el lockfile son todos del árbol de `next`. Medido en la rama: `npm audit` **0 críticos** y `next` fuera de la lista (antes: 1 crítico, `next`); gate completo con las mismas cifras que antes (88 avisos, 27 + 1 tests, humo 27/27). De paso `sharp` sube a 0.35.5 y desaparece el `postcss` 8.4.31 embebido en `next`, **dos residuales de `SEC-15`**. La misma subida va en la rama de `E.1` (auditoría ahí: 27 avisos, 0 críticos). **Se cierra por el efecto:** desplegado `main` en Vercel, el deployment de producción tiene que estar sobre el merge del hotfix. **🟢 Cerrada el 2026-11-01 00:09 UTC:** PR #13 a `main` (merge `2ac6fe6`) y #14 a `develop` (`8f5894a`), los dos mergeados con su CI ya en verde. Deployment de producción `7466248284` sobre `2ac6fe6`, estado `success`; en ese commit `web/package.json` dice `next` 16.4.3 — control: el deployment anterior (`0e76d76`) tenía 16.2.12. Producción responde (`/api/health-check` 200) | `web/package.json` (`next`) | [x] |
| `SEC-18` | 🟠 Media | **El chequeo de `push/send` («sólo a contactos») no frena el spam: el contacto lo crea uno solo.** `contacts_insert` sólo exige `user_id = auth.uid()`, así que A agrega a B sin que B lo sepa y queda autorizado a mandarle push. Con `SEC-4` el correo de B se averigua. Desmiente lo que §«Lo que está bien hecho» decía de `push/send`. Señalado el 2026-11-19 por la revisión automática del commit de `E.3.1` y confirmado leyendo la política; **no medido con dos usuarios contra la ruta**. Arreglo sin decidir (solicitud y aceptación, o exigir el contacto recíproco). **Es peor, medido el 2026-11-20 en el Supabase local:** `messages_insert` sólo exige `sender_id = auth.uid()`, así que A le escribe a un desconocido (aceptado) y el trigger `on_message_auto_contact` (`auto_create_reverse_contact`, `SECURITY DEFINER`) **crea la fila B→A en los contactos de B**: 1 fila con perfil de A, 0 sin perfil (el trigger toma el nombre de `profiles`). La app inserta el mensaje antes de llamar a `push/send` (`useChatStore.ts:232` y `:250`), así que **exigir el contacto recíproco no frena nada**: el primer mensaje lo crea. El arreglo toca el esquema (`messages_insert` que exija contacto, y el trigger) o es un flujo de solicitud y aceptación: Bloque C, decisión de Alejandro. **Decidido el 2026-11-21 (Alejandro), en dos tiempos.** **Ahora, una migración:** `messages_insert` exige que **los dos** se tengan como contacto, y se quita el trigger `on_message_auto_contact`; sin el trigger el contacto recíproco sí frena, porque el primer mensaje ya no lo crea, y agregarse mutuamente funciona como aceptación sin tocar la UI. **Costo aceptado:** B no se entera de que A quiere hablarle hasta que lo agrega; los correos se intercambian fuera de la app. **Después, en el Bloque C:** el flujo de solicitud y aceptación, encima (necesita UI). **Fuera de esta migración:** `push/send` también autoriza por grupo compartido, y `SEC-10` sigue abierto; se revisan en la misma tanda. Primero el Supabase local con dos usuarios y control negativo; después Alejandro a mano en producción. **🟡 Arreglado el 2026-12-11 en la rama `fix/sec-18-contacto-reciproco`, sólo en el Supabase local; falta producción.** Migración `20261212004500_sec18_contacto_reciproco.sql`: `messages_insert` exige `is_mutual_contact(receiver_id)` (`SECURITY DEFINER`, un solo id contra `auth.uid()`, sin `EXECUTE` para `anon`) y se borran el trigger y `auto_create_reverse_contact`. `push/send`: P2P con la misma función; en grupo, **también el destinatario** tiene que ser miembro (antes bastaba con que el remitente estuviera en *algún* grupo, aunque fuera propio y vacío). La app ya no borra lo escrito si el envío falla, y muestra `mensajeDeEnvio` (42501 → «tiene que agregarte como contacto»; otro → genérico), nunca el error crudo. **Medido:** `test:auth` 14/14 con la migración; **controles:** sin la migración 11/14 (el mensaje a un desconocido entra), con la ruta vieja 12/14 (P2P y grupo a no miembro dan 200); test unitario de `mensajeDeEnvio` 2/2, y 1/2 si devuelve `e.message`. **Impacto en producción, medido el 2026-12-11 (sólo lectura):** 8 pares con mensajes, **0 no mutuos** (ninguna conversación se corta); 2 de 22 filas de contacto son de un solo lado, sin mensajes. **Lo que no prueba:** la UI en el teléfono (sólo typecheck, lint y unitarios); `SEC-10` sigue abierto. **⚠ Corregido el 2026-12-14: ese arreglo no cierra `SEC-18` y no se sube.** (1) **Grupos abiertos:** `create_group_with_members` y `update_group_with_members` (`esquema_base.sql:62,169`) dejan a cualquier autenticado meter a cualquiera en un grupo, por id o por correo, y desde ahí escribirle y mandarle push; exigir que el destinatario sea miembro no frena nada si el remitente lo puede hacer miembro. `test:auth` no lo vio porque metía a B en el grupo con el cliente admin, no por la función que llama cualquiera. Lo de arriba sobre el push de grupo decía de más. (2) **El contacto mutuo contradice el uso real:** la persona no puede agregar contactos. Se rehace con `DEC-18` (vínculos por código), en la misma rama. **🟡 Rehecho el 2026-12-14 con `DEC-18`, sólo en el Supabase local; falta producción.** La migración `20261214120000_dec18_vinculos_por_codigo.sql` reemplaza a la de `9a457ac` (que nunca salió del local): contactos y membresías nacen sólo de `redeem_invite_code`, se borran `contacts_insert`, el trigger, `create_group_with_members`, las altas de `update_group_with_members` y `get_user_id_by_email`; `messages_insert` y `push/send` exigen `can_message` (contacto mutuo o grupo compartido). **Medido:** `test:auth` **44/44**, todo con clientes de usuario (ningún contacto ni miembro lo crea el admin, que fue lo que escondió el agujero de grupos); **controles:** sin la migración **12/44**, `push/send` con la regla vieja **43/44**. **Lo que no prueba:** la UI en el teléfono; que dos canjes simultáneos se solapen de verdad (la garantía sale del `FOR UPDATE`, leído, no del test). **🟢 Cerrado en producción el 2026-12-15:** base (migración y limpieza) y deploy de `web` (PR #29), ver `DEC-18` y el registro. Lo medido allí es el catálogo, la API como `anon` y las rutas; un mensaje entre dos usuarios de producción se probó el 2026-12-22, con el APK de release (ver el registro) | `supabase/migrations/20261214120000_dec18_vinculos_por_codigo.sql`, `supabase/migrations/20261212004500_sec18_contacto_reciproco.sql`, `web/app/api/push/send/route.ts`, `mobile/lib/store/useChatStore.ts` | [x] |
| `SEC-19` | 🟡 Baja | **`next` 16.4.3 tiene 7 avisos moderados nuevos**, corregidos en **16.4.6** sin salto de versión mayor. Medido el 2026-11-19 con `npm audit --omit=dev` en `web/`: 4 paquetes con avisos (2 moderados, 2 altos). Los altos son transitivos (`nanoid`, `source-map-js`, ambos denegación de servicio), igual que uno de los moderados (`baseline-browser-mapping`). Los de `next` tocan sobre todo `use cache`, Image Optimization con SVG y rutas Edge, entre ellos `GHSA-f3mh-rxg3-f5g2` (cookie HttpOnly expuesta en Edge) y `GHSA-pc58-hwjq-p385` (self-hosted). **No se evaluó cuáles aplican a este código.** ~~Actualizar es decisión de Alejandro~~ **Arreglado el 2026-11-20** (rama `fix/sec-19-next-y-ci-auth`): `next` y `eslint-config-next` a 16.4.6 y `npm update` de los 3 transitivos (`npm audit fix` se cae con un error interno de npm, `edgesOut`). `npm audit --omit=dev`: **0** en `web/` y en `mobile/`, y queda como paso bloqueante del CI. Las 14 restantes de `npm audit` completo son de desarrollo (eslint, vitest, vite) y no llegan al servidor | `web/package.json` (`next`) | [x] |

> `SEC-10`→`SEC-13` provienen de la auditoría del esquema del 2026-07-27, hecha sobre
> `web/supabase/schema.sql` (sincronizado 2026-06-02). **Pendiente de verificar contra la BD
> real.** El token del MCP se renovó el 2026-07-27 y el acceso a prod está restaurado
> (8 tablas, RLS activo en todas), así que la verificación ya no está bloqueada. Queda
> confirmar: que las políticas desplegadas coincidan con el archivo, si existen tablas o
> columnas en prod ausentes del archivo, y el volumen real de `messages` /
> `analytics_events` para dimensionar `PERF-5`. Se hace al abrir el Bloque C.

### Lo que está bien hecho (no tocar sin motivo)

- `search_path` fijado en **todas** las funciones `SECURITY DEFINER` — previene hijacking.
- `/api/push/send` verifica autorización real antes de enviar: membresía de grupo o
  contacto previo existente. ~~Evita spam de push a usuarios arbitrarios.~~ **Corregido
  2026-11-19: no lo evita**, porque el contacto lo crea uno solo (`SEC-18`).
- `service_role` correctamente aislado en server-only (`lib/supabase/admin.ts`).
- Poda de suscripciones push caducadas por HTTP 410 (`app/api/push/send/route.ts:152`).
- VAPID y el cliente service-role se inicializan de forma perezosa para no romper el
  build de Vercel cuando faltan env vars.

---

## 5. Rendimiento y costos

| ID | Sev. | Hallazgo | Estado |
|---|---|---|---|
| `PERF-1` | 🟢 | ~~**El SW precachea 22 MB de código muerto.**~~ **Resuelto y verificado 2026-07-28.** Borrados `public/data/arasaac_catalog.jsonl` (**21,61 MB** medidos) y la función muerta que lo leía (`getPictogramsByCategory` + su `CUSTOM_CATEGORY_DATA` en `lib/pictograms.ts`) — dejar el lector apuntando a un archivo inexistente habría sido peor que no tocar nada. **Verificado sobre el `sw.js` regenerado:** 0 referencias a `arasaac_catalog`, el manifiesto pasó de 63 a 62 entradas, y la única diferencia real es esa (el resto son el build id de Next y hashes de CSS). La regla `CacheFirst` de imágenes ARASAAC sigue intacta. | [x] |
| `PERF-2` | 🔴 | **Polling permanente sobre realtime.** `useChatStore.ts:178` recarga mensajes cada **3 s** y `useGroupStore.ts:410` cada **5 s**, *además* de las suscripciones realtime. Con un chat abierto son ~1200 queries/hora/usuario: batería, datos móviles y egress facturado que escala linealmente. El fallback debería activarse solo al detectar desconexión del canal, con backoff. | [ ] |
| `PERF-3` | 🟠 | **520 KB de layout en el bundle cliente.** `data/aac-grid-layout.ts` (6082 líneas) se importa desde `AACBoard`/`AACButton`, componentes cliente → las ~44 páginas del tablero viajan y se parsean aunque el usuario abra una. Debería ser JSON cargado por página bajo demanda y cacheado por el SW; permitiría además actualizar el tablero sin redesplegar. | [ ] |
| `PERF-4` | 🟠 | **`AACButton` hace una petición HTTP por celda sin `pictogramId`** (`AACButton.tsx:36`): hasta 45 llamadas concurrentes al HF Space por página, cuyo tier gratuito tiene cold starts de 30 s (el timeout está justo en 30 s). Peor: la URL se deriva de forma sincrónica en el 99% de los casos pero se calcula dentro de un `useEffect` con `useState`, forzando un render extra por botón. | [ ] |
| `PERF-5` | ⚪ | ~~**`/admin/metrics` sin límites.** Seis `select()` sin `limit` ni filtro de fecha, agregados en JS.~~ **Cerrado 2026-07-27 por eliminación** junto con el panel. Las agregaciones se conservan como SQL en `web/supabase/queries/pilot-metrics.sql`, ejecutable por el MCP: Postgres agrega, no el runtime serverless, así que el problema no se reproduce. **Volumen real medido de paso:** 13 usuarios en `auth.users`, 10 `profiles`, 109 `messages` (106 con pictogramas, 3 solo texto), 18 `group_messages`, 67 `analytics_events`, 20 `contacts`, 6 `groups`, 13 `group_members`, 8 `push_subscriptions`. | [x] |
| `PERF-6` | 🟡 | **Sin paginación de mensajes.** `limit(100)` fijo: ~~el mensaje 101 hacia atrás es inalcanzable~~ **es al revés, medido el 2026-12-22:** se traían los 100 más viejos y no se veían los nuevos. Con `BUG-18` arreglado, lo que no se alcanza es lo anterior a los últimos 100. `loadSummary` trae 500 mensajes al cliente para calcular badges que Postgres podría agregar en una query. | [ ] |
| `PERF-7` | 🟠 | **Falta el índice más caliente del esquema: `group_members(user_id)`.** El único índice es `unique (group_id, user_id)`, inútil para filtrar por `user_id` solo — y *todas* las políticas RLS de grupos hacen exactamente `select group_id from group_members where user_id = auth.uid()`. Se ejecuta en cada query de `groups`, `group_messages` y `group_members`, multiplicado por el polling de 5 s de `PERF-2`. | [ ] |
| `PERF-8` | 🟠 | **FKs sin índice → el borrado de cuenta será lento y con locks.** Sin índice: `contacts.contact_id`, `groups.created_by`, `group_messages.sender_id`. `messages.receiver_id` solo tiene índice **parcial** (`where read = false`), así que el cascade sobre mensajes ya leídos hace seq scan. Cada `delete from auth.users` recorre esas tablas completas → impacta directo a `P0-3`. **2026-12-23:** la migración `20261224030000` (en producción) quita las claves foráneas de `messages.receiver_id` y `contacts.contact_id`; la primera deja de recorrerse, pero `contacts.contact_id` sigue necesitando índice, porque lo busca el trigger `soltar_contactos` | [ ] |
| `PERF-10` | 🟠 | **El motor de voz de Android tarda ~190 ms en empezar a hablar.** Medido el 2026-11-11 en `E.2.3` (teléfono de `DEC-13`): tap→voz con mediana **239 ms** (282 en otra corrida), de los que el WebView + React ponen **~30**, el puente de Capacitor **~19** y el motor de voz **~190**. En frío, el primer toque: 393, 305 y 332 ms; una vez, 1 363 ms tras minutos en segundo plano. **No es del stack** (`DEC-1` confirmada): React Native usaría el mismo motor. **Opciones, sin medir ni decidir:** precalentar el motor al abrir el tablero (ataca el frío, no el caliente), probar otro motor de voz instalado en el teléfono, o audio pregenerado por pictograma (latencia de reproducir un archivo local, a cambio de tamaño de paquete y de perder la voz que elige el usuario) | [ ] |
| `PERF-9` | 🟡 | **`auth.uid()` se re-evalúa por fila en todas las políticas RLS.** El patrón correcto en Supabase es `(select auth.uid())`, que Postgres resuelve como InitPlan (una vez por query, no una por fila). Es el lint `auth_rls_initplan`. Fix mecánico, gana en todas las tablas a la vez. | [ ] |
| `PERF-10` | 🟡 | **El comentario de `schema.sql:114` es incorrecto.** Afirma que `idx_messages_conversation (sender_id, receiver_id, created_at desc)` "cubre la query de conversación basada en OR"; no la cubre — Postgres no puede usar un índice compuesto para `sender_id = X or receiver_id = X`, resuelve con BitmapOr o seq scan. Es la query más caliente de la app (polling cada 3 s). Necesita dos índices unidireccionales o reescribir la query como `UNION ALL`. | [ ] |

---

## 6. Calidad de ingeniería

### `QA-1` 🔴 Ausencias absolutas

Ningún test (0 archivos), ningún ESLint/Prettier configurado, ningún CI (`.github/` no
existe), ningún script de `lint`/`test`/`typecheck` en `package.json`. Para una app de
salud/educación que va a tiendas, este es el mayor riesgo estructural: no hay red que
impida que un refactor rompa el tablero de 44 páginas.

- [x] ESLint + Prettier (2026-07-27, rama `chore/qa-1-tooling-base`)
- [x] Script `typecheck` en `package.json` (+ `lint`, `test`, `verify`)
- [x] Runner de tests (Vitest) con alias `@/` y primera suite
- [x] **Suite de humo contra la app en ejecución** (`tests/smoke/smoke.mjs`, 27 comprobaciones)
- [x] CI en GitHub Actions ~~← pendiente de decisión del usuario~~ **Desbloqueado por `DEC-7`**
      (repo público → minutos gratis) y **escrito el 2026-08-28** en `.github/workflows/ci.yml`
      como tanda `E.0.2`. **Corrió por primera vez el 2026-08-29** (PR #2): rojo en `Typecheck` por
      un fallo real del gate, y **verde tras el fix** (run `33292830744`, 65 s) — verificado en el
      log: typegen OK, lint 88, tests 13+1 todo, humo 27/27. **Control negativo hecho el 2026-08-29**
      (run `33293288058`, rama de descarte `test/e0-control-negativo`): un aviso de lint introducido
      a propósito — 89 contra un techo de 88 — puso el job **rojo en el paso `Lint`**, con los cuatro
      pasos siguientes sin ejecutar y el aviso atribuible al archivo canario. **El rojo real del
      `TS2307` no habría servido:** cortó en `Typecheck`, con `Lint` en verde antes. **Cierre de la
      tanda en el plan del Bloque E.** **Integrada en `develop` el 2026-08-30** (merge `ea026f5`),
      así que el workflow ya cubre los PR de las demás ramas.
- [ ] Tests de RLS contra Supabase local
- [ ] Test de integridad del layout AAC (ninguna celda apunta a carpeta inexistente ni a `pictogramId` roto)
- [ ] Test del flujo envío/recepción de mensajes

**Gate de verificación disponible desde 2026-07-27:** `npm run verify` en `web/`
(= `typecheck && lint && test:run`). Se comprobó que los tres escalones fallan ante una
violación nueva introducida a propósito, no solo que pasan en verde.

**`npm run verify:full`** = `verify` + `next build` + `test:smoke`. Disponible desde que se
borró el panel admin: hasta entonces el build fallaba (`BUG-8`) y no servía como gate. Ahora
pasa incluso con la `SUPABASE_SERVICE_ROLE_KEY` local inválida, porque ya nada consulta a
Supabase en tiempo de build.

### Prueba de humo — `npm run test:smoke`

`verify` demuestra que el código **compila**, no que la app **funcione**: typecheck, lint y
13 tests unitarios sobre un módulo puro no ejecutan la aplicación. `tests/smoke/smoke.mjs`
llena ese hueco: levanta el build de producción y lo interroga por HTTP. **27
comprobaciones** — 12 rutas con su código esperado, integridad de los assets de 4 páginas
(49 chunks verificados uno por uno), y aserciones sobre el `sw.js` servido.

Los **404 esperados son tan importantes como los 200**: son la prueba *en ejecución* de que
`PERF-1` y la eliminación del panel admin surtieron efecto, no solo de que los archivos ya
no están en el árbol.

Se validó introduciendo la regresión a propósito —volver a poner
`public/data/arasaac_catalog.jsonl` y reconstruir— y confirmando que la suite falla con
exit 1 en las dos comprobaciones correctas.

> **Dos trampas encontradas al construirla, ambas del entorno Windows:**
>
> 1. **`spawn(..., { shell: true })` deja servidores zombi.** `child.kill()` mata el
>    `cmd.exe` envoltorio, no el `node` nieto, que sigue escuchando en el puerto. La
>    consecuencia era grave: la corrida siguiente no podía enlazar el puerto, pero
>    `waitForServer` se daba por satisfecho con el zombi y **la suite medía un build
>    viejo dando 27/27 en verde**. Se corrigió lanzando el binario de Next con
>    `process.execPath` sin shell, más una guarda que aborta si el puerto está ocupado.
> 2. **Next resuelve las rutas de `public/` con un manifiesto de arranque, pero lee el
>    contenido del disco en cada pedido.** Un archivo agregado a `public/` después de
>    arrancar el servidor da 404 aunque exista; el `sw.js`, en cambio, refleja los cambios
>    al instante. Por eso una prueba sobre `public/` solo es válida con `build` de por
>    medio.

> ⚠️ **Al borrar o renombrar una ruta hay que limpiar `.next/` antes de `typecheck`.**
> `tsconfig.json` incluye `.next/types/**/*.ts`, que son tipos generados: si la ruta ya no
> existe pero su tipo generado sí, `tsc` falla con `TS2307 Cannot find module`. Pasó al
> borrar `/admin/metrics`. `Remove-Item -Recurse -Force .next` y reconstruir.

### `QA-4` 🟡 Deuda de lint congelada — 90 avisos

Al introducir ESLint sobre un código que nunca se había lineado aparecieron **17 errores y
105 avisos**. Política adoptada: **ninguna regla se desactiva**; las 3 reglas del React
Compiler que reportaban error se bajan a `warn` y `npm run lint` fija un techo con
`--max-warnings`. Efecto: la deuda existente se tolera, pero **una sola violación nueva
rompe el gate**. El techo se baja a medida que se salda.

**Historial del techo:** 98 (2026-07-27, al introducir el linter, tras excluir los
artefactos generados de `public/`) → **90** (2026-07-27, al borrar el panel admin, que se
llevó los 8 avisos de `UserTable.tsx`).

Los 17 errores se revisaron uno por uno antes de bajarlos de severidad — ninguno era un bug
vivo:

| Regla | Nº | Ubicación | Por qué no era un bug |
|---|---|---|---|
| `react-hooks/static-components` | 8 | ~~`app/admin/metrics/UserTable.tsx:61-68`~~ | Una sola causa: `ColHeader` declarado dentro del render. **Eliminados** con el panel admin |
| `react-hooks/preserve-manual-memoization` | 6 | `chat/page.tsx:255,308,815`, `cuidador/page.tsx:1044` | El React Compiler renuncia a optimizar. Se pierde optimización, no hay fallo de corrección |
| `react-hooks/set-state-in-effect` | 3 | `hooks/useSpeech.ts:24,131` · `AppShell.tsx:42` | Los 2 de `useSpeech.ts` están en **código muerto** (`QA-2`). El de `AppShell` es el hydration gate deliberado (`AppShell.tsx:31-47`) |

Distribución de los 90 avisos restantes: `no-explicit-any` ~50 · `no-unused-vars` ~26 ·
`preserve-manual-memoization` 6 · `set-state-in-effect` 3 · `exhaustive-deps` 2 ·
directivas `eslint-disable` inútiles 2 · `no-img-element` 1. Concentrados en
`useGroupStore.ts` (16), `cuidador/page.tsx` (12), `chat/page.tsx` (11) y
`hooks/useSpeech.ts` (10 — desaparecen al ejecutar `QA-2`).

- [ ] Techo de avisos bajado tras `QA-2` (código muerto)
- [ ] `no-explicit-any` saldado en los stores de Supabase
- [ ] Reglas del React Compiler devueltas a `error`

> ⚠️ **No ejecutar `npm run format` sobre todo el repo.** Prettier está configurado pero
> nunca se corrió: reformatear todo produciría un diff inrevisable que se mezclaría con
> cada cambio funcional del roadmap. Usarlo solo sobre archivos ya tocados.
> `data/aac-grid-layout.ts` está en `.prettierignore` a propósito (destruiría la
> alineación en columnas que usa el terapeuta).

### `QA-2` 🟡 Código muerto identificado

| Archivo / símbolo | Líneas | Nota |
|---|---|---|
| `hooks/useSpeech.ts` | 185 | Duplicado de `lib/hooks/useSpeech.ts`; nadie lo importa. Contiene la única implementación de speech-to-text del proyecto |
| `components/layout/RouteGuard.tsx` | 44 | Nadie lo usa; la lógica real vive en `AppShell` |
| `mobile/app/settings/page.tsx` (ruta `/settings`) | 210 | **Añadido el 2026-12-15:** ningún enlace lleva ahí; la pestaña «Ajustes» de la persona abre `/settings/aac`. Por eso «Ingresar código» de `DEC-18` estaba fuera del alcance de la persona hasta la prueba en el teléfono. No se borró en esa rama: `AppShell` la sigue nombrando en sus rutas AAC |
| ~~`lib/pictograms.ts:getPictogramsByCategory` + `CUSTOM_CATEGORY_DATA`~~ | ~~70~~ | **Eliminados 2026-07-28 con `PERF-1`** |
| `lib/pictograms.ts:getPictogramCategories` + `CATEGORY_ICONS` | 25 | Sin llamadas. Quedaron al borrar lo anterior; se dejaron fuera de `PERF-1` a propósito para no ensanchar esa rama |
| `types/index.ts` → `Message`, `Room` | — | Describen un esquema (`room_id`) que la BD no tiene |

- [ ] Código muerto eliminado

### `QA-3` 🔵 Artefactos versionados que no deberían estar

`web/ts-errors.txt`, `web/compile-errors.txt`, `bash.exe.stackdump`,
`PictoLink_Guia.pptx` (547 KB), y 15 archivos `*_result*.txt` en `web/scripts/`.

**Parcialmente resuelto 2026-07-28 — la parte que bloqueaba el flujo de trabajo.** Los
artefactos de next-pwa (`public/sw.js`, `workbox-*`, `worker-*`, `swe-worker-*`,
`fallback-*`) estaban versionados sin motivo: Vercel los regenera en cada deploy. Peor,
`sw.js` embebe el **build id de Next**, que cambia en cada compilación → **cada
`npm run build` ensuciaba el árbol y bloqueaba el `git checkout`**. Pasó tres veces en una
sola sesión. Ahora están en `.gitignore` y fuera del índice.

**Hallazgo colateral que justifica ignorar también las carpetas locales:** la detección
automática de contenido de **Tailwind 4 escanea el proyecto y omite lo que `.gitignore`
excluya**. `web/docs/` no estaba ignorado (solo sin trackear), y contiene planes de
implementación con **código fuente completo en bloques cerrados** — incluido el del panel
admin borrado. Tailwind generaba CSS para clases que ya no existen en la app: se verificó
que `accent-orange-500`, que solo vivía en el `FreemiumSlider.tsx` eliminado, seguía en el
bundle de producción. Al ignorar `docs/`, `desencriptar/` y `fotos/`, el CSS bajó de
**56,87 KB a 55,13 KB** y las clases muertas desaparecieron, conservando las reales.

> **Regla general que deja este hallazgo:** en este proyecto, dejar una carpeta *sin
> trackear pero sin ignorar* no es neutro — entra al escaneo de Tailwind. Si no es fuente
> de la app, va al `.gitignore`.

- [x] Artefactos de next-pwa fuera del índice y en `.gitignore`
- [x] Carpetas locales (`docs/`, `desencriptar/`, `fotos/`) ignoradas
- [ ] Resto de artefactos: `ts-errors.txt`, `compile-errors.txt`, `bash.exe.stackdump`,
      `PictoLink_Guia.pptx`, `scripts/*_result*.txt` (Bloque D)

### Bugs funcionales confirmados

| ID | Sev. | Bug | Estado |
|---|---|---|---|
| `BUG-1` | 🟠 | **Los ajustes de TTS nunca se guardan en la BD.** `useProfileStore.updateProfile` solo muta el estado local persistido en `localStorage`; solo `avatar_url` se escribe a Supabase (`app/settings/aac/page.tsx:91`). Las columnas `tts_voice`, `tts_rate`, `tts_enabled` del esquema nunca se pueblan → los ajustes se pierden al cambiar de dispositivo o reinstalar. En una app AAC la voz configurada es un ajuste de accesibilidad central. | [ ] |
| `BUG-2` | 🟡 | `OnboardingFlow.tsx:122` escribe el perfil con `fetch()` crudo al REST de Supabase en lugar del SDK, duplicando manejo de auth y errores. | [ ] |
| `BUG-3` | 🟡 | El comentario de `app/page.tsx:7` afirma que el middleware redirige a usuarios no autenticados. **Desde el 2026-07-27 ya no existe middleware en absoluto** (`proxy.ts` se borró con el panel admin), así que el comentario pasó de impreciso a directamente falso. El guard es 100% cliente, en `AppShell`. Corregir el comentario, o implementar la protección server-side que afirma existir. | [ ] |
| `BUG-4` | 🟡 | `README.md` obsoleto: describe Vite, `VITE_SUPABASE_*` y `supabase-setup.sql`. Nada de eso existe. | [ ] |
| `BUG-5` | 🟡 | Errores de pictograma documentados por el terapeuta y sin corregir (`mobile/data/REVISION-PENDIENTES.md:45`, en `web/data/` hasta `E.1.3`): "dormir" muestra "hacer" (`acc-14`) y "pañal" (`ayu-23`); "algo" muestra "chocar contra algo" en 38 celdas. **Diferido al Bloque F** (se descarta al reemplazar el set). Tradeoff asumido: un picto incorrecto es un fallo de comunicación real para los usuarios del piloto, no cosmético. *(2026-11-01: hoy no hay piloto activo — última actividad en la base el 2026-07-29; ver §11.)* | [ ] |
| `BUG-8` | ⚪ | **Cerrado 2026-07-27 por eliminación** — el archivo con el defecto ya no existe. Se conserva el registro porque el patrón puede reaparecer: **el default de una desestructuración no cubre `null`**, y supabase-js devuelve `data: null` en cada fallo. Si alguna vez vuelve a escribirse `const { data: x = [] } = await supabase...`, el bug vuelve. Texto original: ~~Un error de Supabase en `/admin/metrics` rompe el build entero.~~ `app/admin/metrics/page.tsx:54-68` desestructura con `const [{ data: profiles = [] }, …]`. El valor por defecto de una desestructuración **solo se aplica a `undefined`**, y supabase-js devuelve `data: null` cuando la query falla — así que `profiles` queda en `null` y `.map()` (`:72`) revienta. Además el `error` de las 6 queries se descarta sin mirarlo. Como la página es un Server Component que Next prerenderiza en build, **cualquier fallo de Supabase en tiempo de build tumba el despliegue completo**, no solo esa ruta. Reproducido el 2026-07-27: `npm run build` → `TypeError: Cannot read properties of null (reading 'map')` → `Export encountered an error on /admin/metrics/page, exiting the build`. **Fix:** usar `?? []` en vez del default de desestructuración, comprobar `error`, y sacar la página del prerender (`export const dynamic = 'force-dynamic'`) — no tiene sentido prerenderizar un panel de métricas. | [ ] |
| `BUG-7` | 🟡 | **`getPictoImageUrl` ignora su parámetro `size`.** `lib/pictograms/catalog.ts:24` declara `size: 300 \| 500 = 300` pero el template literal escribe `${id}_300.png` siempre. Latente: los 4 llamadores (`chat/page.tsx:233`, `SentenceBar.tsx:48`, `PredictionBar.tsx:42`, `FolderRow.tsx:86`) pasan `300` explícitamente. **Trampa para `P0-1`:** al unificar el constructor de URL en un solo punto (F.2), quien lo lea va a asumir que el parámetro funciona. Corregir o eliminar el parámetro en ese movimiento. Detectado 2026-07-27 al escribir la primera suite de tests. | [ ] |
| `BUG-9` | 🟠 | **El push lo dispara el teléfono del emisor, y si falla nadie se entera.** `useChatStore.ts:250` y `useGroupStore.ts:340` llaman a `/api/push/send` con un `fetch` **después** de insertar el mensaje, sin esperar la respuesta y con `.catch(() => {})` vacío (`:254` y `:348`). Si el emisor pierde la red o cierra la app entre el insert y el `fetch`, el mensaje queda guardado pero **el receptor nunca recibe la notificación**, y no queda rastro en ningún lado. Además, en Capacitor una URL relativa `/api/push/send` no apunta a Vercel, así que en el port fallaría siempre, y en silencio. Contradice el requisito de producto «se notifica todo mensaje, en todo momento». **Fix decidido:** el push lo dispara la base, no el cliente — se hace en `E.4` (ver el plan del Bloque E). De paso: `useChatStore.ts:256-257` muestra al usuario el `e.message` crudo de la base, que es lo que la regla de errores prohíbe. Detectado el 2026-10-31 leyendo el código, no reproducido | [ ] |
| `BUG-10` | 🟠 | **Etiquetas del tablero cortadas: palabras más anchas que su celda.** Medido el 2026-11-01 recorriendo las **95 páginas** del tablero (2 939 celdas con texto) en el navegador: con la tipografía que la app usa desde `E.1.7` (Roboto, `DEC-12`) se cortan **51 en 844×390 y 30 en 740×360** — p. ej. «Presentación» en la página de inicio, «fisioterapeuta», «hamburguesa», «contraseña». Todas por **ancho** (una palabra que no cabe), ninguna por exceso de líneas. **Ya pasaba antes del port** y con cualquier fuente: con Segoe UI 93 / 69, con Inter 112 / 82. En un tablero AAC una etiqueta cortada es una palabra que el usuario no puede leer entera. **No se arregla en `E.1`:** cambia cómo se ve la celda y el tablero está validado por terapeutas (restricción del port). Opciones a llevarles: guionado automático (`hyphens: auto` con `lang="es"` — no concluyente medido en Chromium de escritorio, que no trae diccionarios; Android sí los trae), bajar un paso el cuerpo de letra en etiquetas largas, o permitir el corte de palabra sin guion **Re-medido el 2026-12-22 sobre las 180 páginas** (la cifra de arriba cubre 95), en el navegador: horizontal, de 4 533 celdas, **9** cortadas en 1024×748, **2** en 1080×790 y **125** en 844×390; vertical de `DEC-14`, de 4 543 celdas, **32** en 360×768 y **2** en 412×878 | [ ] |
| `BUG-11` | 🟠 | **Abrir la app sin red saca al usuario del tablero.** Medido el 2026-11-11 en el teléfono de `DEC-13`, con sesión iniciada: en modo avión (`ping` a ARASAAC → *unknown host*), al cerrar y reabrir la app cae en `/onboarding` («Crear nueva cuenta / Ya tengo una cuenta») en vez de en `/chat`. Al volver la red, una recarga lleva de nuevo a `/chat`: **la sesión no se pierde** (la cookie `sb-…-auth-token` sigue ahí), **pero sin red no hay tablero**. **Causa, leída en el código:** `AppShell.tsx:65-66` supone que sin red `getUser()` **lanza** y que el `.catch()` de `:129` conserva el estado; `supabase-js` v2 **no lanza** ante un error de red, devuelve `user: null` con `error`, y entonces corre la rama de «sesión inválida» (`:69-73`), que pone `isOnboarded: false`. Hay que distinguir el `error` de red del de token inválido. En una app CAA, el tablero sin red es la función central (`DEC-11` lo da por hecho). **Ya pasaba antes del port**: es el mismo código que tenía la PWA. ~~**No se arregla en `E.2`**, que sólo produce la medición; cuándo se arregla lo decide Alejandro~~ *(se arregló el mismo día, en `fix/bug-11-tablero-sin-red`, decisión de Alejandro)*. **Arreglado el 2026-11-11 — tenía dos causas en cadena, y la segunda sólo apareció al arreglar la primera:** (1) la de arriba, confirmada en el código fuente (`auth-js` 2.111.0, `GoTrueClient.js:2702-2711` devuelve el error en vez de lanzarlo; `fetch.js:116` convierte el fallo de red en `AuthRetryableFetchError`): `lib/sessionCheck.ts` separa «sin red» de «sesión inválida» con `isAuthRetryableFetchError`, y `AppShell` conserva el estado local en el primer caso; (2) con eso la app quedaba en `/chat` pero mostraba «No tienes contactos aún»: **los contactos no se guardaban en el teléfono**, y sin contacto no hay conversación ni tablero. `useContactStore` pasa a `persist` (`pictolink-contacts`, sólo los contactos), y **un único guardia borra los contactos cuando el perfil pasa a `null`**, el camino común a los tres «Cerrar sesión» y a la sesión inválida, para que en un dispositivo compartido el siguiente usuario no vea los del anterior. **Tests:** 9 nuevos (6 + 3), con control negativo (contra la lógica vieja fallan 2 y 2). **Verificado por el efecto en el teléfono:** sin red (`ping` → *unknown host*), al reabrir → `/chat` con la conversación → **tablero 44/44 → habla** («quiero agua», 2 236 ms); **control:** con la cookie de sesión rota → `/onboarding` **y 0 contactos guardados**; restaurada → `/chat` sola. **Mismo patrón, no arreglado aquí:** `OnboardingFlow.tsx:184` también lee `user: null` sin mirar `error`: sin red, a quien está terminando de crear la cuenta le pediría «confirmá tu correo» | [x] |
| `BUG-12` | 🟠 | **Si el HF Space no responde, ningún adulto puede mandar un mensaje de texto, y la app no avisa.** Medido el 2026-12-15 en la prueba en el teléfono de `DEC-18`: el envío del cuidador pasa siempre por `textToPictos` (`mobile/app/cuidador/page.tsx:986`), y si falla, el `catch` de `:988` sólo loguea y sale, **sin guardar el mensaje ni mostrar nada**: el texto queda en el campo y el botón no hace nada visible. Ese día el Space respondía **503** («Your space is in error, check its status on hf.co»), en `/api/v1/text-to-pictos` y en la raíz, así que **en producción tampoco se podía escribir desde una cuenta de adulto**. Los mensajes de la persona (pictogramas) no pasan por ahí y sí salen. Ya figuraba como menor en el plan de `DEC-18` («si `textToPictos` falla, el usuario no ve nada»); lo nuevo es que el Space está caído y que corta la función entera. **2026-12-22, decidido por Alejandro: si la conversión falla, el mensaje sale sólo con texto.** Arreglado en la rama `fix/bug-12-texto-sin-ia`, en el chat 1 a 1 y en grupos (`pictosDeTexto`, `mobile/lib/ai/pictos-de-texto.ts`). **Había un segundo defecto, sólo en grupos:** `sendGroupMessage` se tragaba el error del guardado y la pantalla borraba lo escrito como si se hubiera enviado; también le pasaba a la persona con su frase de pictogramas. Ahora se muestra el error y lo escrito se conserva. **Mergeado (PR #30) y probado el 2026-12-22 en el teléfono contra producción**, en el chat 1 a 1: con el Space en 503, el texto se guardó y la persona lo leyó; en grupos se probó sólo en local. **Sigue por decidir (Alejandro):** reactivar el Space (503 también el 2026-12-22); mientras tanto, la persona recibe el texto sin pictogramas. Si el Space no contesta en vez de dar error, el envío espera hasta 30 s (`hf-client.ts`). Relacionado: `PERF-4` (cold starts del tier gratuito) | [x] |
| `BUG-13` | 🟡 | **En el tablero horizontal no aparecen los números del 55 al 99.** Encontrado el 2026-12-22: `numeros_2` define 90 celdas (posiciones 0 a 89) y `AACBoard` dibuja 45, así que las otras 45 nunca se ven. En el vertical de `DEC-14` sí aparecen. Además, el botón «Más» de Inicio dice «Másd» (`aac-grid-layout.ts`, celda `r1-44`). Los dos están en el tablero validado: corregirlos lo decide Alejandro | [ ] |
| `BUG-14` | 🟠 | **La app no bloquea la orientación en Android.** Medido el 2026-12-22 en el HONOR: `screen.orientation.lock()` responde `NotSupportedError` («not available on this device») con `portrait` y con `landscape`, y `AppShell.tsx` descarta ese error con un `catch` vacío. Al apaisar el teléfono, el tablero gira y lo tapa «Gira tu dispositivo»; al enderezarlo, vuelve. Ya pasaba en `develop`, donde se pedía `landscape`. Explica también que la entrada quedara en horizontal al cerrar sesión: la pantalla sigue siempre al teléfono. **Arreglado el 2026-12-22** con `@capacitor/screen-orientation` 8.0.3 (`E.5.2`, sólo Android). Medido en el HONOR con el teléfono apaisado: la lista, el tablero y Ajustes de la persona siguen en vertical; la entrada y el panel del cuidador giran, y al cerrar sesión la orientación se libera. **Sin probar:** el bloqueo en horizontal, porque no hay tablet Android. En iPad hará falta además `UIRequiresFullScreen` (`E.6`). **Precisado el mismo día:** Apple la declaró obsoleta en iPadOS 26, y en iPadOS 27 deja de fijar la pantalla completa si se compila con el SDK de iOS 27 (nota técnica TN3192). Compilando con Xcode 26 todavía cuenta, pero en los iPad con ventanas de iPadOS 26 la app no queda a pantalla completa. Hay que probarlo | [x] |
| `BUG-15` | 🟠 | **El primer mensaje que recibe la persona en una conversación nueva no se lee en voz alta.** Medido el 2026-12-22 en el HONOR: se ve en el encabezado, pero no sale ninguna orden de voz; del segundo en adelante, sí. Pasa en el chat 1 a 1 y en grupo. `InlineReply` y `GroupInlineReply` (`mobile/app/chat/page.tsx`) toman el primer mensaje que ven por historial ya cargado, aunque el historial estuviera vacío. Ya estaba en `develop`. **Arreglado el 2026-12-22:** los stores dicen de qué conversación ya cargó el historial (`historialDe`) y los dos encabezados usan la misma regla (`useLeerMensajeNuevo`). En el HONOR, el primer mensaje se lee en 1 a 1 y en grupo, y el historial sigue sin leerse al abrir | [x] |
| `BUG-16` | 🟡 | **Al cerrar sesión y volver a entrar, la app abre el último chat en vez de la lista.** Visto el 2026-12-22 con la misma cuenta. `useChatNavStore` no se limpia al salir. No se probó entrando con otra cuenta | [ ] |
| `BUG-17` | 🟡 | **Dos pictogramas de Frutas muestran otra cosa.** Visto el 2026-12-22 en la imagen de ARASAAC: «mango» (`10256`, celdas `fru-27` y `fru2-13`) es el mango de una sartén, y «melón chino» (`37526`, celda `fru2-7`) es una persona. Los dos están en el tablero validado: corregirlos lo decide Alejandro. No se revisó el resto del tablero buscando casos iguales | [ ] |
| `BUG-18` | 🔴 | **Con más de 100 mensajes en una conversación, los nuevos no se ven y la voz lee uno viejo.** Medido el 2026-12-22 en el HONOR, contra el Supabase local, en un chat 1 a 1 de 103 mensajes: el encabezado muestra el número 100; al llegar uno nuevo, la voz lee el nuevo y después el 100. La consulta ordena de viejo a nuevo y corta en 100 (`useChatStore.ts`, `loadMessages`), y se repite cada 3 s. `useGroupStore.ts` tiene la misma consulta dos veces: en grupo no se midió. En producción, la conversación más larga tiene 85 mensajes y el grupo más largo, 12. **Arreglado el 2026-12-22:** las tres consultas piden los 100 más nuevos y los dan vuelta. Los anteriores a esos 100 siguen sin verse (`PERF-6`) | [x] |
| `BUG-19` | 🟠 | **Si la app recupera el perfil desde la base, el cuidador deja de ver «generar código».** Leído en el código el 2026-12-23, sin reproducir: cuando se borró el almacenamiento local pero la sesión sigue, `AppShell.tsx` arma el perfil campo por campo y omite `user_type`; `GenerarCodigos.tsx` y el grupo (`cuidador/page.tsx`) deciden con ese dato. Volver a iniciar sesión lo repone. **Reproducido y arreglado el 2026-12-23:** `AppShell.tsx` guarda la fila entera, igual que al iniciar sesión. **No repara a quien ya lo tenía:** la app sólo recupera el perfil cuando no hay uno guardado, así que esa cuenta tiene que volver a iniciar sesión. Una cuenta vieja sin tipo sigue sin ver «generar código» | [x] |
| `BUG-20` | 🟠 | **Editar un contacto no guarda nada y la app no avisa.** Medido el 2026-12-23 en el Supabase local: `contacts` no tiene política `UPDATE`, así que cambiar el nombre afecta 0 filas y no da error. `updateContact` (`useContactStore.ts`) lo toma por bueno; según el código, el nombre nuevo se ve hasta la próxima carga. Producción tampoco tiene esa política (leído ese día). No se probó en la pantalla | [ ] |
| `BUG-6` | 🟡 | **`update_group_with_members` borra campos en lugar de preservarlos.** `schema.sql:348-349` asigna `description = p_description` y `avatar_url = p_avatar_url` sin `coalesce`, mientras `name` justo arriba sí usa `coalesce(nullif(trim(p_name),''), name)`. Los parámetros están tipados opcionales (`lib/supabase/types.ts:164-165`), así que llamarla sin ellos pone ambos en `null`. Latente: el único llamador (`cuidador/page.tsx:525`) siempre los pasa — pero la RPC está expuesta al REST. | [ ] |

### `A11Y-1` 🟠 Accesibilidad — el punto más débil para una app AAC

Solo 8 de ~30 componentes tienen algún atributo `aria-`. El tablero se construye con
`<div>` + `<button>` sin roles de grid, sin `aria-label` en los botones de pictograma
(el texto visible ayuda, pero no hay descripción del estado), sin gestión de foco.

Y `app/layout.tsx:42` fija `maximumScale: 1, userScalable: false`, que **bloquea el
zoom** — antipatrón de accesibilidad que Apple señala en revisiones de apps de esta
categoría. Ambas tiendas escrutan accesibilidad en apps declaradas como
`medical`/`education`, y el manifest declara ambas (`app/manifest.ts:18`).

- [ ] Zoom desbloqueado
- [ ] Roles y `aria-label` en el tablero AAC
- [ ] Gestión de foco
- [ ] Auditoría con lector de pantalla (VoiceOver + TalkBack)

---

## 7. Camino a las tiendas

### 7.1 Lo que se rompe al empaquetar (en cualquier camino)

| Subsistema | Hoy | En WebView nativo (iOS) |
|---|---|---|
| **Web Push (VAPID)** | `web-push` + tabla `push_subscriptions` | ❌ iOS solo soporta Web Push en PWA instalada desde Safari, **no en WKWebView**. Migrar a APNs/FCM: nueva tabla `device_tokens`, nuevo sender, plugin nativo |
| **Auth por cookies** | `@supabase/ssr` con cookies | ⚠️ El origen `capacitor://` rompe el modelo de cookies. Pasar a tokens + almacenamiento seguro nativo, y que los route handlers acepten `Authorization: Bearer` |
| **TTS** | `window.speechSynthesis` | ⚠️ Funciona en WKWebView pero con voces, timing y `getVoices()` inconsistentes. Recomendable plugin nativo de TTS en ambas plataformas |
| **STT** | `webkitSpeechRecognition` | ❌ No existe en WKWebView. Ya es código muerto (`QA-2`) — decidir si se elimina o se implementa nativo |
| **Orientation lock** | `screen.orientation.lock()` (`AppShell.tsx`) | ✅ En Android, `@capacitor/screen-orientation` desde el 2026-12-22 (`BUG-14`): el WebView no lo implementa. En iOS está configurado desde el mismo día (`E.6`), sin probar |

### 7.2 Los cuatro caminos

| Camino | Esfuerzo | Veredicto |
|---|---|---|
| **A** — Capacitor apuntando a la URL de Vercel (`server.url`) | 1–2 sem | ❌ **No recomendado.** Lo más rápido y lo más probable de ser rechazado: Apple 4.2 (funcionalidad mínima) rechaza envoltorios de sitios web. Además pierde el offline, esencial para usuarios AAC en colegios con WiFi irregular |
| **B** — Capacitor con assets locales: SPA estática + APIs en Vercel | 4–8 sem | ⭐ **Recomendado.** Los assets se empaquetan en la app (offline real) y los route handlers siguen en Vercel como backend. Viable *precisamente* porque casi todo es `'use client'`; solo `/admin/metrics` es Server Component y no pertenece a la app móvil. Requiere: quitar SSR/middleware del bundle móvil, auth por tokens, push nativo, TTS nativo, y suficiente integración nativa para superar 4.2 |
| **C** — SPA nueva con Vite reutilizando componentes | 6–10 sem | Más limpio que B a medio plazo (elimina la ambigüedad Next-en-móvil), reutiliza `components/` y `lib/store/` casi tal cual, pero duplica mantenimiento web/móvil salvo que la web pase a ser solo landing + admin |
| **D** — React Native / Expo | 4–6 meses | Mejor rendimiento del tablero (45 celdas con imágenes remotas es donde un WebView sufre), TTS y push nativos de primera. Reescritura completa de la UI; conserva stores y esquema. Solo si el tablero resulta insuficientemente fluido en WebView |

**El factor decisivo entre B y D no es el esfuerzo, es la latencia percibida al pulsar un
pictograma.** En AAC, el retardo entre tap y voz es el criterio de usabilidad que los
terapeutas evalúan. Un WebView con 45 imágenes remotas, TTS puenteado y `active:scale`
de CSS suele quedar en 100–250 ms; nativo baja de 50 ms.

> ~~**Recomendación:** ir por **B**, y medir ese retardo en el dispositivo más lento del
> piloto *antes* de comprometerse con la tienda.~~ **Superada el 2026-08-24 por `DEC-1`, que
> eligió C.** Se conserva porque su segunda mitad sigue vigente y es la que manda: **ese
> número, no una preferencia de stack, es lo que debe decidir si algún día se justifica D.**
>
> **`DEC-1` resuelta el 2026-08-24 → camino C (Vite + Capacitor), en el mismo repo.**
>
> **Por qué C y no B.** Medido sobre el árbol real ese día: **0 Server Components, 0
> `'use server'`, sin middleware, 35 de 58 archivos `'use client'`, y 21 sitios de import de
> Next en total** — `next/navigation` (7), `next/server` (5, sólo dentro de las rutas API, que
> se quedan en `web/`), `next/headers` (3, sólo servidor), `next/link` (2), `next` (2,
> metadata), `next/image` (1) y `next/font` (1). B mantiene Next dentro del bundle móvil para
> exportarlo estático; con esas cifras eso es cargar su build sin recibir nada a cambio.
>
> **B y C resolvían las dos el problema, así que el criterio dejó de ser el problema.** El
> segundo criterio fue la condición que puso Alejandro: **conservar el tablero tal cual**. Son
> 7 componentes, **778 líneas y cero imports de Next**, así que en B y en C se copian sin
> tocar — empatan. Lo que desempata es que **la web baja a landing**: después del corte casi
> no queda código compartido, y mantener dos builds de Next para eso no se paga.
>
> **Descartadas, con su motivo, para que no vuelvan a proponerse:** **A** (Capacitor contra la
> URL de Vercel) por Apple 4.2 y por perder el offline; **D** (React Native/Expo) porque
> reescribe las 778 líneas del tablero, que es exactamente lo que la condición prohíbe;
> **Dactyl** (evaluado el 2026-08-24) porque genera SwiftUI desde un prompt: no migra un repo,
> lo reinterpreta, y deja tres bases de código en lenguajes que el equipo no domina.
>
> **Costo aceptado, escrito por delante:** `mobile/` y `web/` van a divergir en dependencias, y
> algún día una subida de versión en uno romperá al otro sin que nadie toque el código
> compartido. Se paga duplicando los dos archivos de tipos generados, no montando un workspace.

> ⚠️ **Trampa de medición (importante dado el orden decidido).** El port (Bloque E) va
> *antes* del reemplazo de pictogramas (Bloque F). Si se mide la latencia tap→voz con el
> set actual, se está midiendo **45 imágenes remotas desde un CDN de terceros**, que es el
> peor caso posible. Con el set propio empaquetado en la app esas imágenes son locales y el
> número cae mucho. Medir en el orden equivocado hace que el WebView parezca insuficiente y
> empuja hacia el camino **D** (React Native, 4–6 meses) por un problema que no es del
> WebView sino del origen de las imágenes. **Para decidir ~~B~~ C vs. D hay que medir con
> imágenes locales** — basta precargar un subconjunto de prueba en `public/pictos/`, no
> hace falta el set completo.
>
> *(Corregido el 2026-08-24: decía «B vs. D» y B dejó de ser el camino elegido. Se corrige
> porque está en **modo imperativo** — un dato caducado que manda hacer algo no se cita, se
> ejecuta. La instrucción en sí no cambia: sigue siendo medir con imágenes locales.)*

### 7.3 Decisiones ~~pendientes (bloquean el Bloque E)~~ — el Bloque E ya no está bloqueado

*(Título corregido el 2026-08-24: `DEC-1` era lo único que bloqueaba el bloque y quedó resuelta.)*

| ID | Decisión | Estado |
|---|---|---|
| `DEC-1` | Camino de empaquetado (A / B / C / D) — ~~recomendado **B**~~ | 🟢 **Resuelta 2026-08-24: camino C, Vite + Capacitor, en el mismo repo.** Motivo, alternativas descartadas y costo aceptado en §7.2. **Confirmada el 2026-11-11 por la medición de `E.2.3` (Alejandro):** tap→voz dio mediana **239 ms**, por encima del umbral de ~150 ms con el que el plan la reabría, pero **el WebView + React ponen ~30 ms**, y el resto es el motor de voz de Android (~190) más el puente (~19), que React Native pagaría igual. El umbral suponía que la latencia era del WebView, y no lo es. La latencia del motor sigue como `PERF-10` |
| `DEC-2` | ¿El público objetivo incluye menores de edad? (ver `P0-8`) | ⏳ Pendiente |
| `DEC-3` | Librería de pictogramas definitiva (ver `P0-1` y `REVISION-PENDIENTES.md`) | 🟢 **Resuelta 2026-07-27: set propio generado con IA.** ARASAAC queda como mockup provisional |
| `DEC-4` | ¿Se elimina o se implementa nativo el speech-to-text? | ⏳ Pendiente — se resuelve en la tanda `E.5` |
| `DEC-5` | ¿El Bloque A se cierra antes del port, o se corre expuesto durante el port? | 🟢 **Resuelta 2026-08-24: partido.** `SEC-1`, `SEC-2` y `P0-7` **antes** — son chicos y viven en `web/`, que se queda después del corte. `PERF-2` **después**, porque toca `lib/store/useChatStore.ts` y ese archivo se muda a `mobile/` en `E.1`: arreglarlo antes es arreglarlo dos veces. **Costo aceptado por delante:** `PERF-2` es egress facturado, así que la decisión tiene un precio que corre mientras dure el port |
| `DEC-6` | ¿Mac de segunda mano (~400–600 USD, una vez) o build en la nube (Codemagic, 500 min M1/mes gratis)? | 🟢 **Resuelta el 2026-12-22 (Alejandro): se usa la Mac que él ya tiene.** Ni se compra otra ni se compila en la nube. **Falta saber** su modelo y su versión de macOS: Capacitor 8 pide Xcode 26, que necesita macOS 15.6 o posterior. **Alcanza para probar sin pagar:** en el simulador, y en hasta 3 dispositivos con un Apple ID gratis, reinstalando cada 7 días. **Sigue abierto, hasta que Kallpa vuelva de vacaciones: cómo llega a los iPad de los estudiantes.** Dos opciones: (1) la app, con la cuenta paga de Apple (99 USD al año): TestFlight no admite menores de 13 años y cada versión vence a los 90 días; registrar los iPad uno por uno admite 100 por año; (2) servir `mobile/` como sitio y abrirlo en Safari, sin cuenta de Apple: no abre sin red (`DEC-11`), no bloquea el giro, y cambiaría que la web sea sólo portada. Ninguna de las dos está probada en un iPad. **Qué iPad sirven, según la documentación:** Capacitor 8 pide iOS 15, pero Tailwind 4 y Vite 8 piden Safari 16.4, así que el límite es **iPadOS 16.4**: con botón de inicio, iPad de 5.ª a 9.ª generación, Air 3, mini 5 y los Pro de 9,7", 10,5" y 12,9" (1.ª y 2.ª). Air 2 y mini 4 se quedan en iPadOS 15. **Si algún día hiciera falta compilar en la nube:** Codemagic da 250 minutos al mes, no 500 (su página, 2026-12-16), y GitHub Actions da macOS gratis y sin límite a repos públicos, como este. ~~⏳ Pendiente — **no bloquea nada hasta `E.6`**, puede dormir. Lo que cambia: sin Mac no hay Safari Web Inspector y el WebView de iOS se depura a ciegas. ⚠ **No elegir Ionic Appflow: cierra el 2027-12-31** **2026-12-22, pesa más de lo que decía esta fila:** según Kallpa, todos sus estudiantes usan iPad, y hoy no tienen cómo abrir PictoLink ahí: el APK es para Android, no hay proyecto de iOS y la web en `main` es sólo la página de presentación~~ |
| `DEC-7` | ¿El repo sigue público o pasa a privado? | 🟢 **Resuelta 2026-08-24: sigue público.** Consecuencias asumidas: minutos de Actions gratis (así que E2E de Playwright en cada PR es viable, y esto desbloquea el «CI mínimo ← pendiente de decisión» del Bloque B), y a cambio **más superficie para el género de `SEC-16`** — un proyecto Capacitor suma `android/` e `ios/` con configuración de firma. Por eso la push protection entra como paso del día uno, no como higiene posterior |
| `DEC-10` | ¿Se compra un dominio propio para PictoLink? | 🟡 **Decidido el 2026-10-31 que sí, y aplazado a propósito: «todavía no».** No se dio el motivo del aplazamiento ni la fecha. **Lo que queda bloqueado mientras tanto, para que el aplazamiento tenga precio visible:** el SMTP propio (`P0-7`, paso 0, y con él *Confirm email* y la recuperación de contraseña para usuarios reales), las URL públicas de privacidad y términos (`P0-4`) y el contacto de soporte (`P0-5`). Ninguno de los tres bloquea `E.1`→`E.5`; **sí bloquean publicar** |
| `DEC-11` | ¿La app conserva un service worker después de salir de Next (`E.1.6`)? | 🟢 **Resuelta 2026-10-31 (Alejandro): no, se quita.** **Por qué:** el service worker de `next-pwa` hacía dos cosas y ninguna sobrevive al port con valor. (1) **Push**: en el teléfono lo sustituye el push nativo de `E.4`. (2) **Caché CacheFirst de 30 días de las imágenes de ARASAAC** («crítico para usuarios AAC con WiFi escolar inestable», según el código): en Capacitor los archivos de la app ya van dentro del paquete, y **los pictogramas propios de `P0-1` (`DEC-3`) también irán dentro**, así que funcionarán sin red por construcción y no por caché. **Criterio que decide entre «quitar» y «mantener con `vite-plugin-pwa`»**, porque las dos resuelven el push: mantenerlo sólo protege imágenes de ARASAAC, y ARASAAC **no puede llegar a las tiendas** (licencia NC, `P0-1`), así que esa caché no le serviría nunca a un usuario de tienda; además, en iOS los service workers dentro de un WebView tienen restricciones. **Costo aceptado por delante:** desde `E.1` hasta que entre el set propio, **el tablero sin red depende de la caché HTTP del WebView**, que no garantiza los 30 días — en un piloto con ARASAAC en un dispositivo, un picto no visto antes no aparece sin conexión. Hoy no lo paga nadie (producción sin usuarios desde 2026-07-29), y lo pagaría cualquier piloto que se haga antes de `P0-1`. **Segundo costo, leído en el código y no reproducido:** `notifyNewMessage` (`mobile/lib/notifications.ts:44-58`) espera `navigator.serviceWorker.ready` **sin límite de tiempo**; sin service worker esa promesa no se resuelve nunca, así que en el navegador **deja de mostrar la notificación local** de mensaje nuevo con la pestaña oculta, y tampoco llega al respaldo `new Notification`. `subscribeToPush` sí tiene un límite de 5 s. En el teléfono las dos las sustituye `E.4`; no se tocan aquí porque ese archivo es de `E.4` y de `BUG-9` |
| `DEC-12` | ¿La app usa una tipografía propia o la del sistema? | 🟢 **Revisada 2026-11-01 (Alejandro): Roboto, empaquetada en la app** (`@fontsource-variable/roboto`, licencia OFL). **Por qué cambió, medido sobre las 2 939 etiquetas de las 95 páginas del tablero:** Inter corta **112 / 82** etiquetas (844×390 / 740×360), Segoe UI 93 / 69 y **Roboto 51 / 30** — Inter, más ancha, corta más del doble que Roboto, que es además la fuente por defecto de Android, la plataforma principal. Roboto empaquetada cumple igual el objetivo de la decisión (mismo aspecto en todo dispositivo, sin red) y es la que menos corta de las tres; verificada cargando un único `woff2` local y con las mismas cifras que la Roboto de Google. **El criterio original —«ninguna etiqueta se corta»— era imposible con cualquier fuente:** 51 siguen cortadas, `BUG-10`. ~~**Resuelta 2026-10-31 (Alejandro): Inter, empaquetada en la app.** **Por qué:** con la fuente del sistema el texto cambia de forma y de ancho entre dispositivos (Segoe UI, Roboto, San Francisco), y en el tablero una etiqueta larga puede cortarse en unos y no en otros. **Hallazgo que la motivó:** `next/font` cargaba Inter y **nada la aplicaba** — medido: el `body` se renderizaba con la pila de sistema de Tailwind. **Alternativa descartada:** pedirla a Google Fonts, porque la app tiene que funcionar sin red. **Costo aceptado:** es un cambio visual en todas las pantallas; se ejecuta en `E.1.7`, **después** de medir la equivalencia del port, con el criterio de que **ninguna etiqueta del tablero se corte**~~ *(superado el 2026-11-01 por la medición de arriba; se conserva porque el motivo —mismo aspecto en todo dispositivo— sigue siendo el de la decisión)* |
| `DEC-9` | ¿Dónde viven el plan del usuario y los límites freemium? | 🟢 **Resuelta 2026-10-31:** tabla que sólo escribe el servidor, límites en Postgres, validación de compras delegada a un servicio de suscripciones (proveedor sin elegir). Motivo, alternativas y costo justo debajo de esta tabla. **No decide precios ni límites** |
| `DEC-8` | ¿`E.0.3` (E2E de Playwright) entra antes del port o después? | 🟢 **Resuelta 2026-08-30: después de `E.1`.** El motivo no es lo que cuesta escribirla: es que **`E.1` saca la SPA de Next y cambia rutas, arranque y estructura**, así que unos E2E escritos ahora apuntarían justo a lo que está por moverse y habría que rehacerlos. **Playwright no está instalado** (medido el 2026-08-28), así que tampoco es «activarlo»: es instalarlo, configurarlo y escribir la suite desde cero, más su control negativo. Lo que ya cubre parte y **sigue dentro del gate**: `test:smoke`, **27 comprobaciones** contra la app corriendo. **Costo aceptado por adelantado:** `E.0` queda abierta con **3 de 4 tareas** durante todo `E.1`, y en ese tramo el port se verifica **sin** E2E — la equivalencia del tablero se comprueba a mano o por unitarios, que es lo que `E.1.1` ya pide. **Alternativa descartada:** escribirla ahora para cerrar `E.0`, descartada porque el trabajo se haría dos veces. **Lo que esta decisión NO dice:** que los E2E sobren — `DEC-7` los dio por viables en cada PR por los minutos gratis del repo público, y eso sigue en pie para después de `E.1` |
| `DEC-14` | ¿En teléfonos el tablero va en **vertical**, con menos carpetas y otra organización, y la disposición pasa a ser **configurable, con presets por institución**? | 🟢 **Resuelta el 2026-11-11 (Alejandro), en tres partes:** (1) **el tablero horizontal original se conserva como un preset de organización**, para no perderlo nunca: es la disposición validada por los terapeutas y no se reescribe; (2) **función de reorganización**: la disposición de las carpetas se puede reorganizar y guardar como preset, para que todos los alumnos de una institución (Kallpa) la repliquen y otra institución tenga la suya; (3) **en teléfonos, una organización vertical**, al estilo de Proloquo2Go. *(Primera redacción, corregida el mismo día por Alejandro: «en tablets la horizontal sin cambios, en teléfonos otra organización». No era eso: el horizontal no queda atado a las tablets, queda como preset.)* **Cuándo:** después de `E.2.3`, porque esa medición puede reabrir `DEC-1` y rediseñar antes sería arriesgarse a hacerlo dos veces. **Sigue abierto:** quién valida el preset vertical con los terapeutas. **Lo que la motiva, medido ese día** en el teléfono de `DEC-13`, apaisado: viewport 805×360 CSS px, de los que la zona segura de Android se lleva 37 arriba y 37 a la izquierda; en `/chat`, el encabezado, la barra de frase, el título y la navegación inferior ocupan el resto y **la grilla queda en 760×51 para 5 filas (~10 px por fila)**. Alejandro observó que Proloquo2Go, en teléfono (no en tablet), usa vertical con menos carpetas (observación suya, no verificada aquí). **La propuesta:** una función para reorganizar la disposición de las carpetas y guardarla como preset, para que todos los alumnos de una institución (Kallpa) la repliquen sin esfuerzo, y para que otra institución pueda tener la suya. **Con qué choca:** la restricción del port de que **el tablero sobrevive byte a byte porque está validado por terapeutas**. Una disposición vertical u otra organización es otro tablero, y necesita la misma validación. **Lo que ya existe y apunta en la misma dirección:** `PERF-3` propone sacar el tablero del código (520 KB en el bundle) a datos por página; un preset es eso mismo con dueño. **Lo que no existe:** el concepto de institución en el esquema. Sería una tabla nueva con RLS, que según el plan entra en la única migración del Bloque C. **No es una regresión del port, medido:** producción (la app vieja) en Chrome, en el mismo teléfono y el mismo chat, en horizontal y con la pestaña visible, da un viewport de 768×267 (la barra de Chrome se come la altura) y **la grilla en 760×0**: los pictogramas no aparecen (Alejandro lo confirmó mirando la pantalla). El APK queda mejor (51 px) porque no tiene barra de navegador, pero tampoco alcanza. **El tablero horizontal no entra en la altura de un teléfono, ni antes ni después del port.** **Lo que se conserva de la restricción del port:** el tablero original sigue byte a byte, ahora como preset; lo nuevo (el vertical y lo que reorganice cada institución) necesita su propia validación **2026-12-22, parte (3) construida, sin validar:** en teléfonos (lado menor por debajo de 600 px) el tablero es vertical, de 4 columnas, con palabras arriba y carpetas abajo. Es para quien no tiene tablet: según Kallpa, todos los estudiantes tienen una, iPad con botón de inicio. Sale de una regla sobre el tablero original, que no cambió ni una línea; sólo Inicio se ordena a mano. En 360×768 px útiles la celda mide 85×69 (el horizontal, ahí mismo, 36×96). En el navegador, el horizontal da 109×92 en un iPad de 9,7" y 116×100 en uno de 10,2"; **no se probó en un iPad real**. **Probado en el HONOR el 2026-12-22, contra el Supabase local:** las medidas son las del navegador (grilla 352×484, celda 85×69 px, 0 de 24 etiquetas cortadas en la primera pantalla de Inicio), y la frase, la voz y el envío funcionan en 1 a 1 y en grupo. Giraba al apaisarlo; corregido y comprobado el mismo día (`BUG-14`). **Falta:** que Alejandro defina el orden de Inicio (hoy es un borrador) y quién lo valida en Kallpa. No se reparte un APK con el vertical antes de eso. La parte (2) sigue sin empezar. Diseño: `docs/superpowers/specs/2026-12-22-tablero-vertical-telefonos-design.md` |
| `DEC-13` | ¿En qué dispositivo se mide la latencia tap→voz de `E.2.3`? | 🟢 **Resuelta 2026-11-11 (Alejandro): en un HONOR `ALT-NX3`, tratado como «el dispositivo más lento del piloto» por supuesto, no por medición.** Medido con `adb`/`getprop`: Android 15 (API 35), SoC `SM4450` (8 núcleos, arm64-v8a), 3 618 708 kB de RAM visible, WebView `com.google.android.webview` 157.0.8103.38. **Por qué:** el plan pide el más lento del piloto, y **no hay otro teléfono disponible** con el que compararlo — no se eligió entre varios. **Alternativa descartada:** medir en el emulador (`Medium_Phone`, API 37), porque usa la CPU y el audio de la PC: un número verde ahí no dice nada del WebView en un teléfono. Queda para desarrollo y para `E.2.1`. **Costo aceptado por delante:** si el piloto llega a usar un teléfono más lento que este, el número de `E.2.3` **no lo cubre**, y hay que volver a medir en ese teléfono antes de darle a `DEC-1` por confirmada para él. El WebView se actualiza por la Play Store, así que la medición vale para la versión 157 |
| `DEC-15` | ¿`develop` y `main` llevan protección de rama, y con qué checks obligatorios? | 🟢 **Aplicada el 2026-11-21 (Alejandro), en las dos ramas.** Leída con `gh api` en `develop` y en `main`: checks `gate`, `mobile` y `test-auth`, PR obligatorio con 0 aprobaciones, `enforce_admins` activo y `strict` desactivado. **Verificada por el efecto en el PR #26:** con `test-auth` todavía corriendo, `mergeStateStatus` daba `BLOCKED`; con los tres en verde, `CLEAN`. **Lo que no prueba:** que un check en **rojo** bloquee (se vio uno pendiente, no uno fallido); el PR de prueba con un error de lint queda sin hacer. *(Hasta aquí decía: «decidida, sin aplicar todavía».)* **La decisión:** sí, en las dos ramas. Checks obligatorios: `gate`, `mobile` y `test-auth` (Vercel y Netlify no: son deploys, no controles). PR obligatorio con **0 aprobaciones**, porque GitHub no deja aprobar el PR propio y con 1 nadie podría mergear. **Sin excepción para administradores:** si el dueño puede saltarla, los checks siguen sin bloquear nada (corrección 21 del plan del Bloque E); el hotfix `SEC-17` ya entró por PR, así que no frena una urgencia. «Rama al día antes de mergear» **desactivado**: casi nunca hay dos PR abiertos a la vez, y activarlo obliga a volver a correr los ~3 min de `test-auth` en cada actualización. **La activa Alejandro.** **Verificación por el efecto:** un PR con un error de lint a propósito no se puede mergear |
| `DEC-16` | ¿Qué se hace con el sitio de Netlify (`pictolink`) que construye este repo? | 🟡 **Decidida el 2026-11-21 (Alejandro), sin aplicar todavía: se borra.** Nadie lo usa, y cada PR a `main` publica una copia más de la app (el #23 la publicó en `deploy-preview-23--pictolink.netlify.app`). **Dos pasos:** borrar el sitio en Netlify y quitarle a la app de Netlify el acceso al repo en GitHub, porque el repo no tiene webhooks (`hooks` devolvió `[]`) y entra por esa app. **Lo hace Alejandro.** **Estado el 2026-11-21:** Alejandro revisó su cuenta de Netlify y no hay ningún sitio `pictolink` (puede estar en la cuenta de otra persona: el 2026-11-20 publicó el preview del #23); la app de Netlify **no se desinstala**, porque otras apps de Elaris la usan, y quitarle el acceso a este repo **queda aplazado a propósito** («por ahora vamos a ignorarlo»), sin fecha. **No se pudo medir desde afuera si el sitio sigue vivo:** `pictolink.netlify.app` y el preview del #23 dan 404, pero un subdominio inventado también da 404 (el control no distingue). **Verificación:** en el próximo PR a `main` no aparece ningún check `netlify/…` (en los PR a `develop` Netlify nunca publicaba checks, así que esos no prueban nada) |
| `DEC-17` | ¿Cómo se firma el APK de release: keystore propio o *Play App Signing*? | 🟡 **Decidida el 2026-11-21 (Alejandro), sin aplicar todavía: *Play App Signing*.** **Por qué:** con un keystore propio, perderlo impide para siempre actualizar la app publicada; con *Play App Signing* Google guarda la clave de la app y el equipo guarda una **clave de subida**, que se puede reponer si se pierde. **El primer paso es el mismo con las dos opciones:** generar un keystore con `keytool`, firmar, instalar en el teléfono de `DEC-13` y probar contra producción; ese keystore pasa a ser la clave de subida al dar de alta la app en Play Console. **Primer paso hecho el 2026-11-21:** `pictolink-upload.jks` generado por Alejandro, APK firmado, instalado y probado contra producción (registro de cambios). **Condición previa, medida:** `mobile/android/.gitignore` tenía `*.jks` y `*.keystore` **comentados**, y el repo es público (`DEC-7`): un `git add .` habría publicado la clave (el género de `SEC-16`). El keystore vive fuera del repo, con copia en un gestor de contraseñas. **2026-12-22: la clave de subida pasa a ser `pictolink-upload-2.jks`** (alias `upload`, RSA 4096, mismo nombre de certificado), porque Alejandro no tenía a mano la contraseña de la anterior. No se pierde nada: la app no está publicada ni dada de alta en Play Console. SHA-256 del certificado: `46ad55f5cba852ece24288f9d0d70ead1b3d981c788825f3c0038b437df87617`. El `.jks` viejo se conserva. Un teléfono con el APK del 2026-11-21 tiene que desinstalarlo antes de poner el nuevo |
| `DEC-18` | ¿Cómo se vincula una cuenta con otra (contacto o grupo) sin que nadie pueda agregar a un desconocido? | 🟢 **Decidida el 2026-12-14 (Alejandro), aplicada en el Supabase local el mismo día y en la base de producción el 2026-12-15** (migración y limpieza, a mano por Alejandro, después del merge del PR #27 a `develop`; ver el registro). **`web` desplegada en producción el 2026-12-15** (release `develop → main`, PR #29). **APK de release firmado, instalado y probado contra producción el 2026-12-22** (ver el registro). **Probada en el teléfono el 2026-12-15**, con un APK de debug contra el Supabase local (decisión de Alejandro: producción no tiene la migración): contacto, grupo, código repetido y mensaje de la persona, en pantalla y en la base. La prueba encontró que **la persona no tenía dónde ingresar un código** (la sección estaba en `/settings`, a la que no lleva ningún enlace) y se arregló en la misma rama. No se pudieron probar los mensajes de texto entre adultos por `BUG-12`. Detalle en el plan, § «Prueba en el teléfono». **Todo vínculo se hace con un código de un solo uso.** Una cuenta genera el código y la otra lo ingresa; nadie agrega a nadie por correo ni por id. Contacto 1 a 1: lo genera un cuidador o una institución, y las dos cuentas quedan agendadas mutuamente. Grupo personal (familia, lo crea un cuidador) o institucional (clase, lo crea una institución): **solo el creador genera códigos**, y una institución genera hasta 50 de una vez, uno por alumno. **La cuenta de la persona sólo ingresa códigos**, no crea grupos ni genera códigos; en la práctica lo ingresa el cuidador **en el dispositivo de la persona**. Mensaje directo permitido entre contactos mutuos **o** miembros de un mismo grupo. **Por qué:** la persona con discapacidad intelectual no puede distinguir ni aceptar contactos, así que el contacto mutuo agregado a mano (la primera mitad de la decisión de `SEC-18` del 2026-11-21) no es viable; quienes manejan sus vínculos son padres, hermanos y profesores, desde su teléfono. **Alternativas descartadas:** tablas aparte para familias e instituciones (duplica la membresía de los grupos de chat), y correo con solicitud y aceptación (la persona no puede aceptar). **Corrección dentro de la misma sesión:** se había propuesto un código de clase reutilizable; se descartó porque el tipo de cuenta lo declara cada uno, así que un desconocido con una cuenta de «persona» entraría con el código filtrado. **Cierra** `SEC-18` (incluido el hueco de grupos) y `SEC-10`. Diseño: `docs/superpowers/specs/2026-12-14-circulo-de-confianza-design.md`; plan: `docs/superpowers/plans/2026-12-14-vinculos-por-codigo.md`. **Al aplicarla en producción, en este orden:** (1) la migración, a mano; (2) `supabase/manual/2026-12-14_dec18_limpieza_vinculos_produccion.sql`, a mano: borra todos los contactos y las membresías que no son del creador, porque ninguno nació de un código (la migración frena los nuevos, no los viejos; señalado por una revisión de seguridad automática el 2026-12-14). Medido ese día en producción, sólo lectura: 22 contactos (5 los creó el trigger) y 7 membresías ajenas en 6 grupos, sin actividad desde 2026-07-29. **Decidido por Alejandro el 2026-12-14: se borran y se rehacen por código.** El script aborta si la migración no está aplicada; probado en el Supabase local con control negativo (con el trigger presente hace ROLLBACK y no borra nada; sin él, 2→0 contactos y 1→0 membresías ajenas, y el creador sigue en su grupo); (3) el deploy de `web` (si va antes, `push/send` llama a `can_message` sin que exista y todo push directo da 500); (4) el APK nuevo (el viejo ve errores al crear grupos o agregar contactos). **Producción tiene 11 perfiles, 9 con `user_type` nulo** y 2 `companion` (medido el 2026-12-14, sólo lectura): los de tipo nulo podrán canjear pero no generar códigos ni crear grupos, y la app no les da forma de cambiarlo. **Decidido el 2026-12-14 (Alejandro): se dejan así**, porque producción no tiene usuarios ni está en uso |

> **`DEC-9` — resuelta el 2026-10-31: dónde vive el freemium.** El modelo de negocio es freemium y
> eso es una condición de la arquitectura, no una función más. Se decide **dónde vive**, no
> **cuánto cuesta**: precios, límites y qué incluye cada plan siguen sin decidir.
>
> 1. **El plan del usuario vive en una tabla que sólo escribe el servidor** (la notificación de la
>    tienda o del servicio de suscripciones), nunca el cliente. No en `profiles.plan_type`, que hoy
>    es escribible por el usuario (`P0-2`).
> 2. **Los límites se aplican en Postgres** — RLS, triggers o funciones `SECURITY DEFINER`.
> 3. **La validación de compras se delega a un servicio de suscripciones** en vez de escribir a
>    mano StoreKit + Play Billing + sus notificaciones de servidor. Candidato: RevenueCat. **No
>    está elegido, y su precio no se ha verificado:** se elige en `F.5`.
>
> **Por qué en Postgres y no en route handlers.** La app habla **directo con Supabase** con la
> clave `anon` y el JWT del usuario; las rutas de Vercel no están en el camino de los datos. Un
> límite escrito en un route handler se salta yendo a Supabase sin pasar por él, igual que hoy se
> salta `plan_type` con un `PATCH`. **En esta arquitectura, el único sitio por el que pasan todas
> las escrituras es la base.**
>
> **Por qué se decide ahora y no en `F.5`.** No adelanta código: la implementación sigue en el
> Bloque C (`P0-2`) y en `F.5`. Lo que adelanta es la regla, porque `E.3` (auth por tokens) y `E.4`
> (`device_tokens`, triggers) tocan el esquema y la capa de acceso antes de `F.5`. Sin la regla
> escrita, lo natural es construir sobre `profiles.plan_type`, que es justo la columna escribible.
>
> **Alternativas descartadas.** Límites en el cliente: son cosméticos (§2). Límites sólo en route
> handlers: la app no pasa por ellos. Validación de recibos propia: son dos APIs distintas, más
> renovaciones, reembolsos y periodos de gracia, para un equipo sin experiencia móvil.
>
> **Costo aceptado por delante:** (a) los cobros dependen de un tercero; (b) un límite en Postgres
> **no se ve en el código de la app** y sólo lo prueba un test de RLS, que **hoy no existe**
> (`QA-1`). Antes de activar cualquier límite pago tienen que existir esos tests, con su control
> negativo: un usuario `free` que intenta pasar el límite y es rechazado **por la base**.

### 7.4 Trabajo de empaquetado (cualquier camino)

- [ ] Iconos y splash para ambas plataformas
- [x] `bundleId` (iOS) / `applicationId` (Android) — **`com.elaris.pictolink`**, decidido el 2026-11-11
  (Alejandro), en `mobile/capacitor.config.ts` desde `E.2.1`. **No se puede cambiar una vez publicada
  la app.** Sale del nombre de la organización y no del dominio del producto, porque el dominio propio
  sigue sin comprarse (`DEC-10`). **Alternativa descartada:** `app.pictolink`, que ataba el
  identificador a un dominio que puede no ser el que se compre. iOS lo hereda en `E.6`
- [ ] Keystore de Android
- [ ] Perfiles de aprovisionamiento de iOS
- [ ] Esquema de versionado
- [ ] Deep links / Universal Links (tap en notificación → conversación correcta)
- [ ] Cuenta demo para el revisor de Apple
- [ ] Capturas por tamaño de dispositivo
- [ ] Target SDK de Android vigente
- [ ] Inicialización condicionada de analítica según formularios de privacidad

---

## 8. Checklist consolidado de requisitos de tienda

| Requisito | Guideline | ID | Bloque | Estado |
|---|---|---|---|---|
| Confirmación de email | — (seguridad) | `P0-7` | **A** | [ ] |
| Recuperar contraseña | — (UX) | `P0-7` | **A** | [ ] |
| Borrado de cuenta en la app | Apple 5.1.1(v) | `P0-3` + `SEC-12` | **D** | [ ] |
| Reportar contenido abusivo | Apple 1.2 | `P0-5` | **D** | [ ] |
| Bloquear usuario | Apple 1.2 | `P0-5` | **D** | [ ] |
| Accesibilidad — zoom y foco | Ambas — escrutinio extra en `medical` | `A11Y-1` | **D** | [ ] |
| Funcionalidad mínima (no wrapper web) | Apple 4.2 | `DEC-1` | **E** | [ ] |
| Accesibilidad — lector de pantalla en el tablero | Ambas | `A11Y-1` | **F.2** | [ ] |
| Licencia de contenido para uso comercial | Legal | `P0-1` | **F.3** | [ ] Decidido (set propio con IA); pendiente que ARASAAC salga del build |
| Política de privacidad (URL) | Ambas | `P0-4` | **F.4** | [ ] |
| Términos de uso (URL) | Ambas | `P0-4` | **F.4** | [ ] |
| Datos de contacto de soporte | Apple 1.2 | `P0-5` | **F.4** | [ ] |
| Formulario App Privacy (Apple) | Apple | `P0-8` | **F.4** | [ ] |
| Formulario Data Safety (Play) | Play | `P0-8` | **F.4** | [ ] |
| Compras vía IAP / Play Billing | Apple 3.1.1 / Play | `P0-6` | **F.5** | [ ] |

**Nota:** *Sign in with Apple* (Apple 4.8) **no aplica** por ahora — solo se exige si se
ofrece login de terceros (Google/Facebook). Hoy solo hay email+password. Si se añade
login social, pasa a ser obligatorio.

---

## 9. Roadmap (orden revisado)

> **Reordenado el 2026-07-27.** El roadmap original estaba ordenado por urgencia de tienda,
> asumiendo que `P0-1` era un bloqueador externo de meses. Con `DEC-3` resuelta y sin fecha
> límite del proyecto, el criterio pasa a ser:
>
> 1. **Primero lo que ya cuesta dinero o es explotable hoy.**
> 2. **Después la red de seguridad**, antes de los refactors grandes.
> 3. **Agrupar los cambios de esquema** en una sola migración en vez de cinco.
> 4. **Todo lo legal, comercial y de pictogramas al final, en un único bloque** — junto con
>    cualquier trabajo técnico que sea más barato hacer en ese mismo movimiento.
>
> Los bloques son secuenciales por dependencia, no por calendario. No hay estimaciones de
> semanas porque no hay fecha objetivo.

### Bloque A — Riesgo y costo activo (hacer primero, nada depende de nada)

Todo esto es explotable hoy o está facturando ahora mismo. Ningún ítem depende de otro.

- [x] `PERF-1` ~~Borrar `public/data/arasaac_catalog.jsonl`~~ **Hecho 2026-07-28** junto con
      `QA-3` (artefactos de build fuera del versionado), rama
      `chore/qa-3-perf-1-build-artifacts`.
- [x] `SEC-1` + `SEC-2` ~~Verificar propiedad del `publicId`~~ · ~~Firmar las subidas a
      Cloudinary~~ **Hechos juntos el 2026-08-24** (`fix/e-a-sec-1-sec-2-cloudinary`), como
      tanda `E.A`. **Resultaron ser un solo arreglo, no dos:** la subida sin firmar nunca
      decía quién subía, así que la imagen no llevaba dueño y el borrado no tenía contra qué
      comprobar. Firmar permite forzar la carpeta `users/{uid}`, y esa carpeta es lo que hace
      comprobable el borrado. **Costo aceptado y decidido:** las imágenes anteriores no
      tienen carpeta, así que ya no se pueden borrar y su almacenamiento queda como fuga —
      preferible a dejar el agujero abierto para todo lo subido hasta hoy.
- [ ] `P0-7` Habilitar confirmación de email + flujo de reset. Producción corre sin
      verificación → registro con correos de terceros y suplantación. Con datos de salud y
      posiblemente menores, es lo más grave del documento después de Cloudinary.
- [ ] `PERF-2` Sustituir el polling de 3 s / 5 s por reconexión con backoff. Es egress
      facturado que crece linealmente con los usuarios.
- [x] `SEC-14` ~~Subir `next` a 16.2.12 + `npm audit fix`~~ **Hecho el 2026-07-28**
      (`fix/sec-14-dependency-vulns`). `next`→16.2.12, `eslint-config-next`→^16.2.12,
      `@supabase/supabase-js`→^2.111.0. Advisories reales de 15 a 7; residual documentado
      en `SEC-15`. `verify:full` 27/27 tras cada uno de los tres pasos.
- [ ] `SEC-15` Residual aceptado de `SEC-14`: 6 advisories de build time + `sharp` <0.35.0.
      Sin acción posible aguas arriba. **Revisar cuando salga `next` 16.3 estable.**

### Bloque B — Red de seguridad (antes de tocar RLS y el tablero)

> **Rebanada mínima adelantada al Bloque A como «rama 0» (2026-07-27):** el roadmap ponía
> este bloque después del A, pero el Bloque A incluye `PERF-2` (reescritura del ciclo de
> vida de las suscripciones realtime), cuyo fallo típico —«a veces no llegan mensajes»— es
> el peor caso posible para verificación manual. Se adelantó el tooling para que cada rama
> del Bloque A tenga un gate ejecutable. Ver `QA-4`.

- [x] `QA-1` ESLint + Prettier + `typecheck` + Vitest (`chore/qa-1-tooling-base`)
- [x] `QA-1` CI mínimo en GitHub Actions ~~← pendiente de decisión~~ **Escrito 2026-08-28**
      (`chore/e0-andamiaje-y-contencion`). ~~Pendiente de correr una vez para valer como gate~~
      **Corrió el 2026-08-29, con control negativo, e integrado el 2026-08-30** — ver `QA-1` en §6
      *(corregido el 2026-10-31)*
- [ ] `QA-1` Test de integridad estructural del layout AAC (que ninguna celda apunte a una
      carpeta inexistente). La parte de validación de assets se hace en el Bloque F, cuando
      exista el set definitivo.
- [ ] `QA-1` Tests de RLS contra Supabase local — se van a necesitar en el Bloque C.

> Va antes de los refactors, no después: sin red, tocar las políticas RLS y el tablero de
> 44 páginas es a ciegas.

### Bloque C — Una sola migración de esquema

Todos estos son cambios de esquema. Agruparlos evita cinco rondas de despliegue y
verificación, y varios se tocan entre sí.

- [x] `P0-2` Blindar `plan_type` y `user_type` (trigger `BEFORE UPDATE` o tabla aparte) — *2026-12-23, trigger; en producción desde ese día.
      Los límites del freemium siguen sin hacer*
- [ ] `SEC-3` Restringir `profiles_select` a contactos
- [ ] `SEC-5` Limitar las columnas de `messages_update_read` a `read`
- [ ] `SEC-4` + `SEC-10` Cerrar **ambos** oráculos de enumeración de correos a la vez — *2026-11-20: `SEC-4` se adelantó solo (cerraba el acceso **sin sesión**, que `SEC-10` no tiene: las dos funciones de grupos exigen `auth.uid()`). Para un autenticado la enumeración sigue abierta por `SEC-10` y por la propia búsqueda de contactos, que por diseño dice si un correo existe: eso se acota con límite de frecuencia, no con permisos*
      (`get_user_id_by_email` y la resolución por email de las RPC de grupos) + rate limiting
- [ ] `SEC-11` `check` en `event_type`, límite de tamaño en `metadata`, rate limiting
- [ ] `SEC-13` + `SEC-8` Políticas `DELETE` en `messages`, `group_messages`, `profiles`, `groups`
- [ ] `PERF-7` Índice `group_members(user_id)`
- [ ] `PERF-8` Índices en las FKs sin cubrir (`contacts.contact_id`, `groups.created_by`,
      `group_messages.sender_id`, `messages.receiver_id` no parcial)
- [ ] `PERF-9` Envolver `auth.uid()` en `(select auth.uid())` en todas las políticas
- [ ] `PERF-10` Índices unidireccionales para la query de conversación (o `UNION ALL`)
- [ ] `BUG-6` `coalesce` en `description` y `avatar_url` de `update_group_with_members`
- [ ] **Resincronizar `web/supabase/schema.sql`** con prod y verificar los hallazgos
      `SEC-10`→`SEC-13` contra la BD real (requiere token del MCP renovado)

### Bloque D — Deuda técnica y cumplimiento no-legal

- [ ] `SEC-12` + `P0-3` Borrado de cuenta, incluida la decisión sobre grupos huérfanos
- [ ] `P0-5` Reportar y bloquear usuarios (tabla `blocks` + RLS + UI). Es requisito de
      Apple 1.2 pero es trabajo de código, no legal → va acá, no en el Bloque F.
- [ ] `BUG-1` Persistir los ajustes de TTS en la BD (ajuste de accesibilidad central en AAC)
- [ ] `A11Y-1` Desbloquear el zoom (`app/layout.tsx:42`) y gestión de foco. **Los roles y
      `aria-label` del tablero se diferen al Bloque F** — mismos componentes que el reemplazo
      de pictogramas.
- [x] ~~`PERF-5` `/admin/metrics` a vistas materializadas~~ · ~~`SEC-7` Revalidar auth en el
      Server Component~~ — **cerrados por eliminación del panel (2026-07-27)**
- [ ] `PERF-6` Paginación de mensajes y badges agregados en Postgres
- [ ] `SEC-6` Auth en `/api/health-check` · `SEC-9` Rate limiting general
- [ ] `QA-2` Eliminar código muerto · `QA-3` Limpiar artefactos versionados + `.gitignore`
- [ ] `BUG-2` Usar el SDK en lugar de `fetch()` crudo en el onboarding
- [ ] `BUG-3` Corregir el comentario de `app/page.tsx:7` (o implementar la protección
      server-side que afirma existir) · `BUG-4` Reescribir el `README.md` obsoleto

### Bloque E — Port móvil (~~camino B~~ **camino C: Vite + Capacitor**) — ~~bloqueado por `DEC-1`~~ desbloqueado el 2026-08-24

> **Plan de tandas:** [`docs/superpowers/plans/2026-08-24-bloque-e-port-movil.md`](docs/superpowers/plans/2026-08-24-bloque-e-port-movil.md).
> Siete tandas (`E.0`→`E.6`), **cortadas por forma del daño, no por tamaño**, un PR cada una.
> El orden que más importa y su argumento: **`E.2` va antes que `E.3` y `E.4` porque la
> medición de latencia puede invalidar el stack**, y construir auth por tokens y push nativo
> encima de un Capacitor que después se descarta es trabajo tirado entero.
>
> **Métrica que manda en todo el bloque: líneas reescritas de `components/board/` = 0 de 778.**

- [ ] Extraer la SPA (quitar SSR del bundle móvil). **El middleware ya no existe** — se
      borró con el panel admin el 2026-07-27, así que esa mitad está hecha. Tampoco queda
      ningún Server Component: la app es enteramente cliente + 5 route handlers. Esa premisa
      valía para **B**, y **medida el 2026-08-24 resultó valer todavía más para C**: con 0
      Server Components y 21 imports de Next en total, mantener Next en el bundle móvil es
      cargar su build sin recibir nada a cambio. Ver `DEC-1` en §7.2
- [ ] Auth por tokens con almacenamiento seguro nativo
- [ ] Push nativo APNs/FCM con tabla `device_tokens`
- [ ] TTS nativo · Orientación nativa · Deep links — *2026-11-11: el TTS nativo de **Android** entró
      en `E.2` (sin él la app no habla en el teléfono); falta aplicar la voz elegida, iOS
      y deep links. 2026-12-22: orientación nativa en **Android** (`BUG-14`)*
- [ ] Builds firmados en ambas tiendas + §7.4 completo
- [x] **Medir latencia tap→voz en el dispositivo más lento del piloto —
      con imágenes locales, no desde el CDN de ARASAAC** (ver la trampa de medición en §7.2) —
      *2026-11-11, `E.2.3`: mediana 239 ms, WebView + React ~30; ver `DEC-1` y `PERF-10`. El «más
      lento» es un supuesto (`DEC-13`)*

### Bloque F — FINAL: pictogramas + legal + comercial (todo de una sola vez)

**Decisión del 2026-07-27: este bloque se hace entero al final, en un solo movimiento.**
Agrupa el reemplazo del set, todo lo legal, todo lo comercial, y el trabajo técnico que se
descartaría o se rehría si se hiciera antes.

**F.1 — Se puede adelantar sin tocar código** (producir imágenes no compite con nada):
- [ ] `P0-1` Guía de estilo del set definida y aprobada por el terapeuta
- [ ] `P0-1` Términos del generador verificados (uso comercial) y archivados con fecha
- [ ] `P0-1` Generación del set en lotes (1813 pictos) + revalidación clínica

**F.2 — El refactor del tablero (todo junto, mismos archivos):**
- [ ] `PERF-3` + `P0-1` Layout a JSON por página **con la capa de indirección de
      `pictogramId` en el mismo movimiento**. Son el mismo refactor: diseñar el JSON sin
      prever el cambio de proveedor obliga a rehacerlo.
- [ ] `PERF-4` Resolver la URL del pictograma de forma sincrónica en `AACButton`
      (elimina hasta 45 peticiones por página y un render extra por botón)
- [ ] `A11Y-1` Roles de grid y `aria-label` del tablero (mismos componentes)
- [ ] `P0-1` Constructor de URL unificado en un solo punto (hoy en 4 sitios)
- [ ] `P0-1` `usePhraseLogStore.ts:44-68` — 22 `arasaacId` hardcodeados
- [ ] `P0-1` `next.config.ts:50` — `remotePatterns` al host propio
- [ ] `P0-1` Reindexar la búsqueda NLP del HF Space con el set propio

**F.3 — Contenido AAC diferido** (todo se descartaría si se hiciera antes):
- [ ] `BUG-5` Pictos incorrectos: `dormir`→"hacer" y →"pañal", `algo`→"chocar contra algo"
      en 38 celdas, `está bien`→"ocho y cuarto"
- [ ] Los 5 diferidos de `REVISION-PENDIENTES.md`: `qué`, `dónde`, `más`, `algo`, `abrigar`
      (eran justo lo que ARASAAC no cubría — usarlos como casos de prueba de la guía de estilo)
- [ ] `PICTO_OVERRIDES` regenerados **sin derivar de ARASAAC** (las manchas de color actuales
      son recoloreados y heredan el `NC`)
- [ ] Sustituir los 3 assets de Global Symbols (sets 96/110, licencia nunca verificada)
- [ ] Decidir el destino del historial de mensajes con `arasaacId` (migrar con el mapa vs.
      degradar los mensajes viejos a solo-texto)
- [ ] **ARASAAC fuera del build desplegado** ← gate de todo lo comercial

**F.4 — Legal:**
- [ ] `P0-4` Páginas públicas de política de privacidad y términos, enlazadas desde
      onboarding y ajustes
- [ ] `P0-8` / `DEC-2` Decisión sobre menores de edad + analítica condicionada + COPPA/GDPR-K
- [ ] `P0-5` Datos de contacto de soporte publicados
- [ ] Pantalla de créditos con la atribución del set propio y del pipeline usado
- [ ] Formularios App Privacy (Apple) y Data Safety (Play)

**F.5 — Comercial (bloqueado por F.3):**
- [ ] Límites freemium en Postgres (RLS, triggers o `SECURITY DEFINER`) ~~o route handlers~~ — ver
      `DEC-9`, que exige antes tests de RLS con control negativo *(corregido el 2026-10-31)*
- [ ] `P0-6` IAP con StoreKit y Play Billing
- [ ] Validación de recibos server-side + sincronización del estado de suscripción

> **Consecuencia aceptada de este orden:** la app no puede monetizar hasta que el Bloque F
> esté cerrado, porque ARASAAC es CC BY-NC-SA y no distingue entre uso provisional y
> definitivo. Con la restricción de "sin fecha límite" esto es aceptable — pero es la razón
> por la que **F.1 conviene arrancarlo en paralelo desde ya**: la producción de 1813 imágenes
> más revalidación clínica es la ruta crítica más larga del proyecto, y no toca código.

### Continuo — cobertura de tests
- [ ] Tests de RLS contra Supabase local (Bloque B/C)
- [ ] Integridad estructural del layout AAC (Bloque B) y de assets (Bloque F)
- [ ] Flujo envío/recepción de mensajes

---

## 10. Deuda de refactor (no bloqueante, oportunista)

- `AppShell.tsx` (318 L) acumula 5 responsabilidades: hydration gate, verificación de
  sesión, permiso de notificaciones, orientation lock y route guard. Separar cuando se
  toque para el port.
- `app/cuidador/page.tsx` (1373 L) y `app/chat/page.tsx` (1013 L) contienen 12 y 11
  componentes respectivamente en un solo archivo, con duplicación entre ambos (`Avatar`,
  `ThreadPanel`, colages de grupo). Extraer a `components/` compartidos reduciría el
  trabajo del port.
- No hay capa de servicio: los stores llaman a `supabase.from(...)` directamente. Una capa
  intermedia es prerequisito práctico para imponer límites freemium y para el cambio de
  auth por tokens.

---

## 11. Contenido AAC — pendientes del terapeuta

Registro detallado en **`mobile/data/REVISION-PENDIENTES.md`** (no duplicar aquí). *(Estaba en
`web/data/` hasta el 2026-10-31: se mudó con `E.1.3`.)*
Resumen de lo diferido: `qué`, `dónde`, `más`, `algo`, `abrigar` — estaban bloqueados por
`DEC-3`, ahora **desbloqueados en cuanto exista el set propio**: eran precisamente los
conceptos que ARASAAC no cubría con el estilo "persona + ?" que pidió el terapeuta, y con
generación propia dejan de ser una limitación de catálogo. Añadirlos a la guía de estilo
de `P0-1` como casos de prueba. Bugs de pictograma confirmados: ver `BUG-5`.

> **Nota sobre `BUG-5` — decisión del 2026-07-27:** diferido al Bloque F junto con el
> reemplazo del set, porque corregir los IDs hoy es trabajo que se descarta al migrar.
> *(2026-11-01: la premisa del piloto ya no se cumple — Alejandro dice que producción no la usa
> nadie, y la base lo confirma: última actividad de cualquier tipo el 2026-07-29. El tradeoff
> vuelve a pesar en cuanto haya un piloto.)*
> **Tradeoff asumido explícitamente:** el tablero se usa en el piloto con usuarios reales, y
> un pictograma incorrecto en una app AAC es un fallo de comunicación, no un detalle
> cosmético — un usuario que pulsa "dormir" y la app dice "hacer" no puede expresar lo que
> quería. Si el piloto crece o algún terapeuta lo reporta como fricción real, vale
> reconsiderar y corregir las celdas más usadas antes del Bloque F.

---

## 12. Registro de cambios

> Formato: `YYYY-MM-DD` · `ID` · qué se hizo · `commit`
> Añadir la entrada más reciente arriba.

| Fecha | ID | Cambio | Commit |
|---|---|---|---|
| 2026-12-23 | `SEC-5`, `P0-3` | **Las dos migraciones de los mensajes están en producción.** Las pegó Alejandro en el SQL Editor después del merge del PR #40 (`44dc258`), primero `20261224040000` y después `20261224030000`. Medido allí, antes → después: `authenticated` puede cambiar el texto de un mensaje `true` → `false`, y marcarlo como leído sigue en `true`; claves foráneas `messages_receiver_id_fkey` y `contacts_contact_id_fkey` 2 → 0; trigger `soltar_contactos` en `auth.users` 0 → 1, activo, con el mismo texto que en local (huella `md5`) y sin permiso de ejecución para los usuarios. Los conteos no cambiaron: 13 perfiles, 2 contactos, 6 grupos, 6 membresías, 112 mensajes de 1 a 1 y 18 de grupo. **No probado en producción:** borrar una cuenta, ni marcar como leído desde el APK instalado | `44dc258` |
| 2026-12-23 | `SEC-5`, `P0-3` | **Quien recibe un mensaje ya no puede reescribirlo.** Lo encontró la revisión de seguridad de `P0-3`, hecha contra `main` y con ataques en el Supabase local: la cuenta que recibe altera el mensaje, se borra, y lo alterado quedaba para siempre a nombre de quien lo escribió; además, el token de la cuenta borrada servía para reescribir hasta que vence (3600 s). Migración `20261224040000`: `authenticated` sólo conserva `UPDATE` sobre `read`, lo único que usa la app. 3 comprobaciones nuevas en `test:auth`: sin la migración 67/75, con ella 75/75; marcar como leído sigue funcionando. **Queda:** ese token todavía puede leer, hasta que vence, los mensajes que la otra persona le había mandado. **Falta:** aplicarla en producción, antes que `20261224030000` | rama `feature/p0-3-chats-de-cuenta-borrada` |
| 2026-12-23 | `P0-3`, `BUG-20` | **Borrar una cuenta ya no borra lo que la otra persona le escribió en el chat de 1 a 1.** Migración `20261224030000`: se quitan las claves foráneas de `messages.receiver_id` y `contacts.contact_id`, y un trigger en `auth.users` deja el contacto como «Cuenta eliminada», sin foto, o lo borra si nunca se le escribió. No se usó `SET NULL` porque mezclaría en uno los chats de todas las cuentas borradas. El aviso al escribirle a alguien sin vínculo ahora dice también que la cuenta puede no existir. **Medido contra el Supabase local:** 8 comprobaciones nuevas en `test:auth`; sin la migración 69/72, con ella 72/72. En SQL, con `rollback`: borrar en una misma sentencia a los dos lados de un chat; la primera versión daba error y se corrigió. Aplicada más de una vez, sin error; los datos previos no cambiaron. **Visto en Chrome** desde la cuenta que queda, cuidador y persona: el chat dice «Cuenta eliminada», sólo tiene lo suyo, y al cuidador le sale el aviso. Pasos del CI de `mobile/` en local: 64 tests y 1 todo, lint 0 errores y 77 avisos, typecheck, build, `npm audit` 0. **Falta:** aplicarla en producción, a mano; el resto de `P0-3` (función de borrado, pantalla en Ajustes, ruta web). **No probado:** en el teléfono ni con el APK instalado | rama `feature/p0-3-chats-de-cuenta-borrada` |
| 2026-12-23 | `BUG-19` | **El cuidador ya no pierde «generar código» cuando la app recupera su perfil.** `AppShell.tsx` guarda la fila entera en vez de copiar 11 campos y olvidar `user_type`. **Visto en Chrome, contra el Supabase local,** con cuentas temporales ya borradas: iniciar sesión, borrar el almacenamiento con la sesión abierta y volver a entrar. Antes, «Dar un código» desaparecía para el cuidador y para la institución; ahora sigue, y el perfil recuperado es igual al del inicio de sesión. **Control:** una cuenta sin tipo no lo ve ni antes ni después. Pasos del CI de `mobile/` en local: copias compartidas, `npm audit` 0, lint 0 errores y 77 avisos, 64 tests y 1 todo, typecheck y build. **Sin test automático:** ninguno de los de `mobile/` monta componentes. **No probado:** en el teléfono, ni la cantidad de códigos del grupo en una institución | rama `fix/bug-19-perfil-recuperado` |
| 2026-12-23 | `P0-2`, `SEC-12` | **Las dos migraciones están en producción.** Las pegó Alejandro en el SQL Editor, después del merge del PR #38 (`c46d181`). Medido allí, antes → después: `groups_created_by_fkey` `c` → `n`; triggers nuevos 0 → 4, los cuatro activos; `groups.created_by` pasa a admitir nulos. El texto de las tres funciones es idéntico al del Supabase local (misma huella `md5`) y ni `anon` ni `authenticated` pueden ejecutarlas. Los conteos no cambiaron: 13 perfiles (9 sin tipo, todos `free`), 6 grupos, 6 membresías, 112 mensajes de 1 a 1 y 18 de grupo. **No probado en producción:** borrar una cuenta, intentar cambiarse el plan, ni registrarse con el APK. El historial de migraciones de producción sigue registrando sólo `20260603053137`: no usar `supabase db push` | `c46d181` |
| 2026-12-23 | `P0-2`, `SEC-12`, `BUG-19` | **Una cuenta ya no puede cambiarse el plan ni el tipo.** Migración `20261223060000`, con un trigger en `profiles`. La revisión de `SEC-12` lo hizo urgente: con el tipo editable, una persona podía volverse cuidador y heredar un grupo. 9 comprobaciones nuevas en `test:auth`, contra el Supabase local: 5 fallaban antes y 4 son controles; ahora 64/64. Aplicada dos veces, sin error. Los datos previos del Supabase local no cambiaron. En producción sólo se leyó: 13 perfiles, todos `free`, 9 de ellos sin tipo, que podrán elegirlo una vez. **Falta:** aplicar `20261223050000` y `20261223060000` en producción, a mano y juntas | rama `fix/p0-2-tipo-y-plan` |
| 2026-12-22 | `SEC-12` | **Borrar la cuenta del creador ya no destruye el grupo de los demás.** Migración `20261223050000`: `groups.created_by` admite nulo y pasa de `CASCADE` a `SET NULL`; un trigger pone al heredero y otro borra el grupo que queda sin nadie. 11 comprobaciones nuevas en `test:auth`, contra el Supabase local: 7 fallaban antes; ahora 55/55. En SQL, con `rollback`: borrar a la vez al creador y a su heredero (en los dos órdenes), a todos los cuidadores y a todos los miembros, y aplicar la migración dos veces. Los datos previos del Supabase local no cambiaron. En producción sólo se leyó: la clave foránea es la misma y hay 6 grupos. **Falta:** aplicarla en producción, a propósito. Ojo: su historial de migraciones sólo registra `20260603053137`, así que `supabase db push` intentaría aplicar también las anteriores | rama `fix/sec-12-grupos-sin-creador` |
| 2026-12-22 | `E.6`, `DEC-6`, `BUG-14` | **Proyecto de iOS preparado desde Windows, sin compilar todavía.** `mobile/ios/`, generado con `@capacitor/ios` 8.6.0 (dependencia nueva, con OK de Alejandro). `Info.plist` lleva `UIRequiresFullScreen` y el texto del permiso de cámara: sin él, iOS cierra la app al tomar una foto. **La API acepta los dos orígenes de la app** (`https://localhost` y `capacitor://localhost`) con reglas en `next.config.ts`, sin `proxy.ts`; antes le mandaba el permiso de Android a cualquier origen. El humo suma 10 comprobaciones de CORS (8 fallaban antes), 6 de ellas de control con orígenes ajenos: 30/30; flujo autenticado contra el Supabase local, 44/44. En local: `mobile/` con lint 0 errores y 77 avisos, 64 tests y 1 todo, build; `web/` con 1 aviso, 14 tests, build. En `package-lock.json` entra sólo el paquete nuevo: npm había quitado campos `libc` y agregado 6 entradas ajenas, y se descartó. El tablero validado no cambió. **No probado:** nada en Xcode, en el simulador ni en un iPad. **La API de producción no acepta a iOS hasta que esto llegue a `main`** | rama `feature/e6-ios-preparacion` |
| 2026-12-22 | `DEC-6`, `BUG-14` | **iOS se hace con la Mac que Alejandro ya tiene.** Sin comprar otra ni compilar en la nube. Cómo llega la app a los iPad de los estudiantes queda abierto hasta que Kallpa vuelva de vacaciones; la consulta está redactada y sin enviar (`docs/consulta-kallpa.md`). Corregido con fuentes de ese día: los minutos gratis de Codemagic (250, no 500), el mínimo real de iPadOS (16.4, no 15) y `UIRequiresFullScreen`, que Apple está retirando. **Probado en una carpeta temporal, fuera del repo:** `npx cap add ios` (8.6.0) genera el proyecto en Windows con los dos plugins; sólo compilarlo pide la Mac. **No probado:** nada en un iPad ni en el simulador. Sin cambios de código | — |
| 2026-12-22 | `BUG-18`, `PERF-6` | **Una conversación con más de 100 mensajes vuelve a mostrar los últimos.** Cambian las tres consultas de `useChatStore.ts` y `useGroupStore.ts`, sin tocar la base. 3 tests nuevos (los 3 fallaban antes). **Visto en el navegador, contra el Supabase local:** con 104 mensajes en 1 a 1 y 102 en grupo, el nuevo queda a la vista y se oye una sola vez; el historial del grupo muestra 100 y termina en el último. Pasos del CI de `mobile/` en local: copias compartidas, `npm audit` 0, lint 0 errores y 77 avisos, 64 tests y 1 todo, build. **No probado:** en el teléfono con el arreglo | rama `fix/bug-18-mensajes-nuevos` |
| 2026-12-22 | `BUG-15`, `BUG-18`, `PERF-6` | **El primer mensaje de una conversación nueva ya se lee en voz alta.** `mobile/lib/hooks/useLeerMensajeNuevo.ts` reemplaza las dos copias de la regla en `chat/page.tsx`. 4 tests nuevos. Probado en el HONOR contra el Supabase local: primero y segundo mensaje, en 1 a 1 y en grupo; **control:** al abrir una conversación no se lee nada. La voz se comprobó por la orden que sale hacia el motor. Pasos del CI de `mobile/` en local: lint 0 errores y 77 avisos, 61 tests y 1 todo, build; las dependencias no cambiaron. **Encontrado de paso, sin arreglar:** `BUG-18` | rama `fix/bug-15-voz-primer-mensaje` |
| 2026-12-22 | `BUG-14`, `E.5.2` | **La persona ya no puede girar la pantalla en Android.** `AppShell.tsx` pide la orientación al plugin oficial `@capacitor/screen-orientation` 8.0.3 (dependencia nueva, con OK de Alejandro) y deja de descartar el error. En `package-lock.json` sólo entra el plugin: npm había quitado 18 campos `libc` ajenos y se repusieron. Probado en el HONOR contra el Supabase local, forzando el giro por ajuste del sistema; **control:** la entrada y el cuidador giran. Pasos del CI de `mobile/` en local: copias compartidas, `npm audit` 0, lint 0 errores y 77 avisos, 57 tests y 1 todo, build. `npm ci`, sólo en simulación. `web/` no cambió | rama `feature/tablero-vertical-telefonos` |
| 2026-12-22 | `DEC-14`, `BUG-14`, `BUG-15`, `BUG-16` | **Tablero vertical probado en el HONOR, contra el Supabase local.** APK de debug del mismo código con las variables locales (hosts de producción en el APK: 0), con toques reales por `adb` y lectura por DevTools. **Pasa:** 5 palabras tocadas y 5 dichas por el motor de voz; con 4 y 5 palabras se ve la última; envío 1 a 1 (5 pictogramas) y en grupo (4), los dos en la base; la frase entera se oye desde Historial; las flechas terminan en 737 px y la barra de la app empieza en 741; código de contacto y de grupo con el teclado abierto (ventana de 360×449) sin aviso de girar; la entrada queda en vertical al cerrar sesión con el teléfono derecho. **No pasa:** la pantalla gira (`BUG-14`; control: la entrada, que no pide bloqueo, gira igual). **Límites:** el giro se forzó por ajuste del sistema, sin mover el teléfono; la voz se comprobó por los avisos del motor y nadie la escuchó; este HONOR tiene la barra del sistema oculta (0 px), así que no se sabe qué pasa con tres botones; no se repitió contra producción, cuyos conteos no cambiaron (13 perfiles, 112 mensajes) | rama `feature/tablero-vertical-telefonos` |
| 2026-12-22 | `DEC-14`, `BUG-10`, `BUG-13`, `DEC-6` | **Tablero vertical para teléfonos, construido y medido en el navegador.** Una regla arma 124 categorías desde las 179 páginas a las que se llega en el original; un test comprueba que cada celda aparezca una sola vez. `aac-grid-layout.ts`, `AACBoard.tsx` y `AACButton.tsx`, sin cambios (`git diff` vacío; control: `chat/page.tsx` no). Las medidas del horizontal son iguales antes y después en 1024×748 y 1080×790. 19 tests nuevos. La persona queda en vertical en teléfonos y en horizontal en tablets. `SentenceBar`, que usan los dos tableros, se desplaza a la última palabra. Una revisión independiente encontró 4 problemas importantes, corregidos. **Sin probar en ningún teléfono ni iPad, y sin validar con Kallpa** | — |
| 2026-12-22 | `DEC-18`, `BUG-12`, `DEC-17` | **APK de release con `DEC-18` y `BUG-12`, firmado y probado en el teléfono contra producción.** PR #30 mergeado a `develop` (`88c8569`, 23:04:05 UTC). Compilado desde ahí (`BUILD SUCCESSFUL` en 2 min 45 s): API de producción 1, Supabase de producción 2, `contacts/search` 0 (el APK del 2026-11-20 tenía 1), no depurable. Firma v2 y v3 con el keystore nuevo (`DEC-17`); **control:** el APK sin firmar da «DOES NOT VERIFY». En el HONOR `ALT_NX3`, el archivo instalado tiene el mismo SHA-256 que el firmado. **Prueba con dos cuentas nuevas** (cuidador y persona), manejada por `adb` y vista en pantalla: el cuidador genera un código; la persona lo ingresa en minúsculas en Ajustes («Quedaste vinculado con Prueba Cuidador.»); la persona manda un pictograma y el cuidador lo ve; el cuidador responde con texto con el Space en **503** y la persona lo lee en Historial. **En la base, antes → después:** perfiles 11 → 13, contactos 0 → 2 (uno por sentido), códigos 0 → 1 (usado), mensajes 110 → 112 (uno con 1 pictograma, otro con 0). Mensajes de grupo (18) y membresías (6), sin cambios. **Visto de paso:** el tablero sale aplastado en el teléfono (`DEC-14`), y al cerrar sesión desde la cuenta de la persona la pantalla queda en horizontal y los botones de entrada sólo se ven deslizando (orientación, `E.5`). **No probado:** grupos en producción, el push, la lectura en voz alta y un código repetido en producción. **Quedan en producción** las dos cuentas de prueba y sus datos | `88c8569` |
| 2026-12-22 | `SEC-19` | **`semver` 7.8.5 → 7.8.6 en `web/`.** Un aviso moderado nuevo (`GHSA-rfgr-cjwv-66j6`, denegación de servicio al interpretar rangos) puso en rojo `gate` en el PR #30, sin relación con su código: `semver` llega por `next` → `sharp`. Sólo cambian 3 líneas de `web/package-lock.json`. Pasos de `gate` en local: `npm audit` 0 avisos, lint, typecheck, 14 unitarios, build y humo 20/20. `mobile/` no tenía el aviso | rama `fix/bug-12-texto-sin-ia` |
| 2026-12-22 | `BUG-12` | **Los mensajes de texto salen aunque la IA esté caída, y un envío fallido a un grupo ya no se pierde sin aviso.** Tests nuevos en `mobile/tests/unit/texto-sin-ia.test.ts` (5; 4 fallaban antes del arreglo). Gate de `mobile/`: typecheck 0, lint 0 errores y 78 avisos, unitarios 38 OK + 1 todo, build OK. **Visto en el navegador de la PC y en la base, contra el Supabase local y con el Space real en 503:** texto 1 a 1 y a un grupo → 201, guardados con 0 pictogramas; la persona lee el texto en su historial. **Control** con la IA simulada en 200: se guarda con 1 pictograma. **Con el guardado del grupo cortado a propósito:** cuidador y persona ven «No se pudo enviar el mensaje. Inténtalo de nuevo.», lo escrito se conserva y el reintento lo envía. **El primer push del PR #30 dio rojo en `mobile`:** `pictosDeTexto` estaba en `picto-nlp.ts`, que el CI exige idéntico al de `web/`; pasó a un archivo propio de `mobile/`. **No probado:** en el teléfono, en producción, ni la lectura en voz alta del texto recibido | rama `fix/bug-12-texto-sin-ia` |
| 2026-12-15 | `DEC-18`, `SEC-18`, `SEC-10` | **`web` de `DEC-18` en producción.** PR #28 (los documentos de la entrada de abajo) mergeado a `develop` (`2cd89f6`); release `develop → main` en el PR #29, mergeado a las 23:09:31 UTC (`0ec228f`). Vercel: `success` sobre `0ec228f` a las 23:10:33. **Por el efecto en `picto-link-app-movil.vercel.app`:** `POST /api/contacts/search` daba **400** antes del merge (la ruta existía) y da **404** después; `POST /api/push/send` sin sesión da 401 antes y después (la API responde). `SEC-10` y `SEC-18` cerrados en producción. **Falta** el APK de release | `0ec228f` |
| 2026-12-15 | `DEC-18`, `SEC-18`, `SEC-10` | **`DEC-18` en la base de producción.** Alejandro mergeó el PR #27 a `develop` (22:22:53 UTC) y aplicó a mano, en el SQL Editor de `xxbvzvoglnxrgcwhkktc`, la migración y después la limpieza. **Revisado contra producción antes de pegar, sólo lectura:** las políticas que la migración borra existen con el mismo nombre (`messages_insert`, `contacts_insert`; con otro nombre la vieja habría quedado activa), las firmas de los `DROP FUNCTION` coinciden, `pgcrypto` está en `extensions`, existen los `UNIQUE` que usan los `ON CONFLICT`, y la única dependencia de lo que se borra es el trigger sobre su función, que la migración borra primero. **Después de la migración:** trigger 1 → 0; las 7 funciones nuevas existen, `SECURITY DEFINER` y `search_path` vacío; `contacts_insert` borrada; `messages_insert` con `can_message`; `invite_codes` con RLS. **`anon` sin `EXECUTE`, medido por el efecto:** RPC con la clave publicable a la API de producción, 7 de 7 dan 401 `42501`; control, una función inexistente, 404 `PGRST202`. **Después de la limpieza:** contactos 22 → 0, membresías ajenas 7 → 0, creadores en su grupo 6 → 6 (6 grupos). Mensajes: 110, sin medida previa (el script no los toca). **Falta:** deploy de `web` (PR `develop → main`; hasta entonces la web de producción llama a funciones que ya no existen) y APK de release | merge `2e2819e`; base a mano |
| 2026-12-15 | `DEC-18`, `BUG-12`, `QA-2` | **Prueba de `DEC-18` en el teléfono (HONOR `ALT_NX3`), contra el Supabase local.** APK de debug con las variables locales (medido en `dist/`: hosts de producción 0), `adb reverse` de 3000 y 54521, segunda cuenta en el navegador de la PC. **Encontró un bug que no habían visto los tests ni la revisión:** «Ingresar código» estaba en `/settings`, pero la pestaña «Ajustes» de la persona abre `/settings/aac`; **arreglado**, la sección pasa a `settings/aac/page.tsx` y `settings/page.tsx` vuelve a ser el de `develop` (código muerto, en `QA-2`). Gate de `mobile/`: typecheck 0, lint 0 errores y 80 avisos, unitarios 33 OK. **Visto en pantalla y en la base:** contacto por código en minúsculas (2 filas mutuas), código repetido → mensaje genérico sin cambios en la base, grupo de institución con 3 códigos y canje (3 miembros), y un mensaje de la persona con pictograma (201, `push/send` 200, el cuidador lo ve). **No probado:** texto entre adultos (`BUG-12`: el HF Space da 503 y el envío se corta sin aviso), recepción del push, APK de release, producción | rama `fix/sec-18-contacto-reciproco` |
| 2026-12-14 | `DEC-18`, `SEC-18` | **Limpieza de vínculos viejos para producción, en el PR #27.** Una revisión de seguridad automática señaló que la migración no borra los vínculos sin consentimiento que ya existen. Se agrega `supabase/manual/2026-12-14_dec18_limpieza_vinculos_produccion.sql` (no es una migración: se corre a mano después de ella). Probado en local con control negativo. Orden de despliegue actualizado en `DEC-18` | rama `fix/sec-18-contacto-reciproco` |
| 2026-12-14 | `DEC-18`, `SEC-18`, `SEC-10`, `SEC-5` | **`DEC-18` implementada en local, en 5 commits sobre la misma rama.** Base: `invite_codes` y las funciones de código; `push/send` con `can_message` y sin `contacts/search`; la app ingresa códigos (Ajustes, y «Agregar contacto» para los adultos) y los genera (contacto, y por grupo, de a varios para instituciones). **Medido en el Supabase local:** `test:auth` **44/44**; controles negativos **12/44** sin la migración y **43/44** con la regla vieja en `push/send`; web: typecheck 0, lint 0 (1 aviso previo), unitarios 14/14, humo 20/20; mobile: typecheck 0, lint **80** avisos (antes 86), unitarios 33 OK, build 0. **Revisión independiente de toda la rama:** 0 críticos, 1 importante (los adultos no tenían dónde ingresar un código, porque `AppShell` los saca de `/settings`), arreglado; 7 menores anotados en el ledger del plan, entre ellos `SEC-5` más amplio. **No probado:** la UI en el teléfono. **Nada aplicado en producción**; orden de despliegue en `DEC-18` | rama `fix/sec-18-contacto-reciproco` |
| 2026-12-14 | `DEC-18`, `SEC-18`, `SEC-10` | **`DEC-18` decidida: vínculos por código de un solo uso**, para contactos y para grupos personales e institucionales; la cuenta de la persona sólo ingresa códigos. Diseño en `docs/superpowers/specs/2026-12-14-circulo-de-confianza-design.md`, sin código todavía. **Corrige la entrada del 2026-12-11:** aquel arreglo de `SEC-18` dejaba abiertos los grupos (cualquiera mete a cualquiera, por id o por correo) y exigía un contacto mutuo que la persona no puede dar; el commit `9a457ac` no se sube y se rehace en la misma rama. **Verificado hoy, antes de decidir:** la rama sigue sin subir, en el remoto sólo `develop` (`41bcfdf`) y `main` (`b571796`), y en producción el trigger `on_message_auto_contact` sigue (la migración no está aplicada) | rama `fix/sec-18-contacto-reciproco` |
| 2026-12-11 | `SEC-18`, `DEC-15` | **`SEC-18` arreglado en local** *(corregido el 2026-12-14: no lo cierra, ver la entrada de arriba)***:** mensajes directos y push sólo entre contactos mutuos, push de grupo sólo a miembros, sin el trigger que agendaba al remitente; la app conserva lo escrito y muestra un mensaje genérico si el envío falla. `test:auth` 14/14 en el Supabase local, con dos controles negativos (11/14 sin la migración, 12/14 con la ruta vieja). En producción no rompe ninguna conversación (8 pares con mensajes, 0 no mutuos). **Falta:** aplicar la migración a producción a mano después del merge, y probar la UI en el teléfono. Antes, el PR #26 (`DEC-15` aplicada) quedó mergeado a `develop` (`41bcfdf`) con los tres checks en verde | rama `fix/sec-18-contacto-reciproco` |
| 2026-11-21 | `E.3`, `DEC-17`, `SEC-18`, `P0-7` | **APK de release firmado, instalado y probado contra producción.** Firma con la clave de subida (`CN=Elaris Digital Solutions`, v2+v3; control sin firmar: «DOES NOT VERIFY»), instalado en el teléfono de `DEC-13`. **Según Alejandro, todo funciona:** registro, tablero, voz, sin red y vuelta a la red. **Medido en la base de producción:** cuenta nueva y contacto nueva→existente 23 s después (`contacts/search` en producción, la primera vez); el contacto inverso lo agregó Alejandro a mano 50 s más tarde, porque **el contacto es de un solo lado** (lo que `SEC-18` conserva; el aviso es el flujo de solicitud del Bloque C). **Confirmado por el efecto:** la cuenta nueva quedó confirmada a los 0 s sin `confirmation_sent_at`, o sea que producción corre sin confirmación de correo (`P0-7`). Detalle en el plan del Bloque E | — |
| 2026-11-21 | `DEC-15`, `DEC-16`, `DEC-17`, `SEC-18` | **Cuatro decisiones de Alejandro, ninguna aplicada todavía:** protección de rama en `develop` y `main` con `gate`, `mobile` y `test-auth` obligatorios (la activa él); borrar el sitio de Netlify y quitarle el acceso al repo (lo hace él); firma con *Play App Signing*, con el keystore como clave de subida; `SEC-18` en dos tiempos, contacto recíproco en `messages_insert` sin el trigger ahora y solicitud y aceptación en el Bloque C. **Medido hoy:** las 14 ramas remotas ya mergeadas están borradas (quedan `develop` y `main`); sigue sin protección de rama (404) ni rulesets (`[]`); Netlify sólo publica checks en los PR a `main`, así que su ausencia en #22, #24 y #25 no prueba que esté desconectado | — |
| 2026-11-20 | `E.3` | **El APK de release apunta a producción y no lleva la excepción de HTTP.** `mobile/.env.production` con `VITE_API_URL=https://picto-link-app-movil.vercel.app` (decisión de Alejandro); en el bundle aparece 1 vez y 0 con el archivo apartado (control). `assembleRelease` en 2 min 7 s; con `aapt2`, el APK de release no trae `networkSecurityConfig`, y el de debug sí (control). **Sin instalar ni abrir:** falta la firma, que decide Alejandro. Detalle en el plan del Bloque E | — |
| 2026-11-20 | `E.1`→`E.3`, `SEC-17`, `SEC-19`, `SEC-4` | **Release a `main`** (PR #23, merge `b571796`, 47 commits de 11 PR). Se mergeó con sus checks en `SUCCESS`, y en `main` `CI` y `Auth` también dieron `success`. Deploy de Production `7955414763` en `success` sobre `b571796`. **Verificado por el efecto en `picto-link-app-movil.vercel.app`:** `/` 200 (landing), `/onboarding` —que existía en `2ac6fe6`— 404, `/sw.js` 404 (control: subdominio inventado 404), `contacts/search` sin sesión 401, y `Access-Control-Allow-Origin: https://localhost`, que sólo existe desde `E.3`. `SUPABASE_SERVICE_ROLE_KEY` está en Production (mirado por Alejandro en Vercel). **`SEC-4` aplicada a mano en producción** después del deploy: la RPC sin sesión pasa de 200 a 401 (detalle en `SEC-4`). **Hallazgo:** un sitio de **Netlify** (`pictolink`) también construye este repo y publica un preview de cada PR (`deploy-preview-23--pictolink.netlify.app`). No figuraba en ningún documento y, según Alejandro, no lo usa nadie: queda desconectarlo | `b571796` |
| 2026-11-20 | `SEC-19`, `SEC-4` | **#20 y #21 integrados en `develop` (`0823e53`) y el CI del push, leído:** `CI` (`gate`, `mobile`) 1 min 39 s y `Auth` (`test-auth`) 3 min 23 s, los dos `success` sobre ese SHA. Los dos PR se mergearon con sus tres checks en `SUCCESS`. **Corrección:** las entradas de abajo llaman «bloqueante» al `npm audit` y a `test:auth`, y **no bloquean nada**: `develop` y `main` no tienen protección de rama ni rulesets (404 y `[]`, medido hoy). Ponen el PR en rojo; el merge sigue permitido. Detalle en la corrección 21 del plan del Bloque E. **`SEC-4` sigue sin aplicarse en producción**: va después del release a `main` | `0823e53` |
| 2026-11-20 | `SEC-4`, `SEC-18` | **`get_user_id_by_email` sólo para service role.** Migración de `REVOKE` aplicada **sólo al Supabase local**; `contacts/search` usa `getServiceClient()` (movido de `push/send` a `lib/supabase/server.ts`). `test:auth` suma la comprobación de `SEC-4`: 8/9 antes de la migración, 9/9 después. `contacts/search` y `push/subscribe` dejan de devolver el error crudo. Lint de web 3 → 1 aviso (techo bajado a 1). **`SEC-18` medido: peor de lo escrito** (el trigger agenda al remitente), y el arreglo propuesto el 19 no sirve. Falta: aplicar la migración a producción a propósito | rama `fix/sec-4-get-user-id-by-email` |
| 2026-11-20 | `SEC-19`, `E.3` | **`next` 16.4.6, `test:auth` en el CI y `npm audit` bloqueante.** `npm audit --omit=dev` 0 en las dos apps (paso nuevo en `gate` y `mobile`). `.github/workflows/auth.yml`: Supabase local en el runner + build + `next start` + `test:auth`, en cada PR; reproducido en local 8/8 y control negativo 3/8 exit 1. `experimental.agentUpgrade: false` (lo reemplaza el audit) y `web/AGENTS.md` en `.gitignore`. Gate de web exit 0 (3 avisos, 14 tests, humo 21/21). Correcciones 19 y 20 en el plan | rama `fix/sec-19-next-y-ci-auth` |
| 2026-11-19 | `E.3` | **Mitad móvil de `E.3`: `/api/…` sale del teléfono con Bearer.** Envoltorio `conApi` (`mobile/lib/apiFetch.ts`, instalado en `main.tsx`) que antepone `VITE_API_URL` y agrega el token **sólo** a `/api/…`; los 6 llamadores y la copia compartida de `lib/cloudinary.ts` quedan intactos. Test con control negativo. `allowBackup="false"`. Gate de `mobile/` exit 0. ~~**Sin verificar en el teléfono**~~ **Verificado en el teléfono el mismo día:** con el APK de debug apuntando al Supabase local (corrección 16), `contacts/search` devuelve a B, `cloudinary/sign` firma la carpeta de A, el control por XHR (sin envoltorio) se queda en el `index.html` de Capacitor, y agregar a B desde la UI deja 1 fila en `contacts`. Sin probar: subida real a Cloudinary, `push/*` desde el teléfono, APK de release | rama `feature/e3-auth-por-tokens` |
| 2026-11-19 | `E.3`, `SEC-18`, `SEC-19` | **`E.3.3`: las 5 rutas de `/api` aceptan `Authorization: Bearer` y responden CORS a `https://localhost`.** `getRequestAuth()` en `lib/supabase/server.ts` (Bearer con header global para RLS, o cookie; un Bearer inválido no se cae a la cookie) y `headers()` en `next.config.ts`. `test:auth` contra Supabase local **8/8**, con **control negativo** (helper que ignora el token → 3/8, exit 1, las 5 rutas en 401). Gate de web exit 0. Detalle y correcciones 13–15 en el plan. Falta la mitad móvil (`VITE_API_URL` y el Bearer en los 5 llamadores) | rama `feature/e3-auth-por-tokens` |
| 2026-11-11 | `E.2` | **Los scripts de medición por DevTools (CDP) quedan en el repo**, en `mobile/scripts/cdp/` con su README: en el teléfono de `DEC-13` ni `logcat` ni `screencap` sirven, y estos scripts son la única vía que funcionó para medir `E.2` y verificar `BUG-11`. Antes vivían en un directorio temporal de la sesión. Sin cambios en la app: lint en 86, el JS del build idéntico (mismo hash) y el CSS idéntico con y sin el README | rama `feature/scripts-cdp` |
| 2026-11-11 | `BUG-11` | **Arreglado: sin red, la app abre en el tablero y habla.** Dos causas en cadena: `getUser()` devuelve el error de red en vez de lanzarlo, y `AppShell` lo leía como sesión inválida (`lib/sessionCheck.ts`); y los contactos no se guardaban en el teléfono (`useContactStore` con `persist`, borrados al quedar el perfil en `null`). 9 tests nuevos con control negativo; `mobile/` en 22 + 1 todo, lint 86. Verificado en el teléfono sin red: tablero 44/44 y voz. Control: sesión rota → `/onboarding` y 0 contactos guardados. **Siguiente: `E.3`** (decisión de Alejandro: `BUG-11` primero y después `E.3`) | rama `fix/bug-11-tablero-sin-red` |
| 2026-11-11 | `E.2`, `DEC-1`, `DEC-13`, `DEC-14`, `BUG-11`, `PERF-10` | **Tanda `E.2` cerrada: la app corre en un teléfono real y el número que decidía el stack está medido.** APK con Capacitor 8.6.0 (`com.elaris.pictolink`) en un HONOR `ALT-NX3` con Android 15 (`DEC-13`: se supone el más lento, porque es el único). Los 44 pictogramas de `root` se sirven sin red desde el APK (sin red: 44/44 y control 0/5; con red, el control da 5/5). **El WebView de Android no trae `speechSynthesis`**, así que el TTS nativo (`E.5.1`) se adelantó, y Alejandro oyó la voz. **Tap→voz: mediana 239 ms** (282 en otra corrida), de la que el **WebView + React pone ~30**, el puente ~19 y el **motor de voz de Android ~190** → **`DEC-1` confirmada**, y la latencia del motor queda como `PERF-10`. **0 líneas del tablero tocadas.** **Desmentido al ejecutar:** el tablero sí necesita sesión y el login sí funciona en el APK (correcciones 8 y 9 del plan). **Nuevos:** `BUG-11` (abrir sin red manda a `/onboarding`) y `DEC-14` (el tablero original como preset, más reorganización y vertical en teléfonos; el horizontal no entra en un teléfono, ya antes del port). Cierre completo, con métricas y lo que deja sin hacer, en el plan del Bloque E. **Siguiente: `E.3` (auth por tokens) o el trabajo de `DEC-14`; el orden lo decide Alejandro** | rama `feature/e2-capacitor-android` |
| 2026-11-01 | `E.1`, `DEC-11`, `DEC-12`, `BUG-10`, `P0-7` | **Tanda `E.1` cerrada: la SPA salió de Next.** `mobile/` (Vite 8 + React 19.2.3 + wouter) renderiza el tablero **idéntico** al de Next — 0 diferencias en las 45 celdas medido contra un worktree de `develop` — y **0 líneas del tablero reescritas** (7 renombres al 100 %). `web/` queda como landing + las 7 rutas, que **responden idéntico** sin sesión antes y después. CI con 2 jobs; lint con techo 3 (`web/`) y 86 (`mobile/`), y las copias compartidas obligadas a ser idénticas. **Decisiones:** sin service worker (`DEC-11`), Roboto empaquetada (`DEC-12`, revisada desde Inter por medición). **Consecuencias registradas:** `P0-7` paso 6 depende del *deep link* de `E.5`; cuando `E.1` llegue a `main`, producción sirve la landing. Cierre completo, con métricas y lo que deja sin hacer, en el plan del Bloque E. **Siguiente: `E.2`** (cáscara Android y la medición tap→voz que puede invalidar el stack); la app todavía no puede iniciar sesión en el teléfono (`E.3`), así que esa medición se hace sin sesión | rama `feature/e1-spa-fuera-de-next` |
| 2026-11-01 | `SEC-17` | **Hotfix desplegado y verificado por el efecto:** `next` 16.2.12 → 16.4.3 en producción (6 avisos críticos de ejecución remota sin autenticación). PR #13 a `main` y #14 a `develop`; deployment `7466248284` sobre `2ac6fe6`, `success`, con 16.4.3 en el commit desplegado. Detalle en `SEC-17`. **Corrección de un dato que nació falso**, tachada en las dos entradas del 2026-10-31: «los PR #10 y #11 entraron antes que su CI» salió de leer como hora de merge la columna de `gh pr list`, que es la hora de **creación**. Con `mergedAt`, **los PR #10 a #14 se mergearon todos con el CI ya en verde** (entre 10 s y 11 min después de terminar). La falta de protección de rama sigue siendo cierta | `2ac6fe6` |
| 2026-10-31 | `P0-7` | **Supabase vuelve a responder** (cabecera). Mismo control que la caída: el subdominio del proyecto resuelve y el inventado no; el MCP responde a `list_tables` y a `execute_sql`. **Estado del repo re-medido antes de tocar nada:** `origin/develop` `170cc70`, `main` `0e76d76`, 11 PR (10 merged + #3 closed), `npm run verify` desde un árbol sin `.next` ni `next-env.d.ts` → **exit 0, 88 avisos, 3 archivos, 27 passed + 1 todo**. **Recuentos de `auth.users`:** 13 cuentas, 0 sin confirmar, 0 altas desde el 2026-08-30, última alta el 2026-06-03 — **no distinguen** si *Confirm email* está activado (`P0-7`). **Mirado en el panel por Alejandro:** no hay SMTP propio activo y *Confirm email* está **apagado** — producción sigue aceptando altas con correos ajenos; plantillas y Site URL no se miraron. **Acceso:** Alejandro es **invitado** en el proyecto y no puede cambiar la configuración; quién es dueño no consta. ~~**El PR #11 también entró antes que su CI:** merge a las 18:47:23 UTC, run `41231108109` arrancado a las 18:47:27 — igual que el #10, verde por suerte.~~ *(Falso desde que se escribió; corregido el 2026-10-31 a las 19:15 UTC-5: 18:47:23 es la hora de **creación** del PR — la columna que muestra `gh pr list` —, no la del merge. Con `gh pr view --json mergedAt`: el #11 se mergeó a las **18:48:48**, 16 s **después** de que su CI terminara en verde, a las 18:48:32.)* **Instrumento que miente, medido:** `list_tables` del MCP da `rows: 0` en las 8 tablas de `public` y `count(*)` da **10** en `profiles` y **110** en `messages`; leído al pie de la letra, habría parecido que la base volvió vacía. **Medido de paso y no investigado:** 13 cuentas en `auth.users` y 10 filas en `profiles` | — (solo doc) |
| 2026-10-31 | `P0-7`, `DEC-9`, `DEC-10`, `BUG-9`, `E.1`→`E.4` | **Revisión de arquitectura tras dos meses sin actividad.** **Estado re-medido y coincide con el del 2026-08-30:** `develop` `4ed3011`, `main` `0e76d76`, 9 PR (8 merged + #3 closed), ningún commit ni run nuevo desde entonces; `npm run verify` desde un árbol sin `.next` ni `next-env.d.ts` → **exit 0, 88 avisos, 3 archivos, 27 passed + 1 todo**. **Registrado lo que el 2026-08-30 quedó sin escribir:** dominio de producción y que Vercel despliega `main` (§2), y el SQL para confirmar las cuentas existentes (`P0-7`, paso 4). **Hallazgo que reordena `P0-7`:** según la documentación de Supabase, el SMTP incluido sólo entrega a miembros del equipo, así que *Confirm email* necesita antes un SMTP propio (paso 0). **Estado del panel: desconocido**, no se da por hecho ni por pendiente. **`DEC-9`** fija dónde vive el freemium. **`BUG-9`**: el push lo dispara el teléfono del emisor, con `catch` vacío; el fix pasa a `E.4` (push disparado por la base). **Correcciones al plan del Bloque E**, en su cabecera: los comandos de `E.1`→`E.5` salían de `main` con prefijo `feat/`, y en gitflow las ramas de trabajo salen de `develop` con `feature/`. **Medido de paso y no corregido:** no existen `web/supabase/migrations` ni `config.toml` (sin Supabase local en Docker, así que el check «migraciones contra un Postgres limpio» no puede existir aún) ni Sentry en `package.json`; y **`develop` y `main` no tienen ninguna protección de rama ni ruleset** (`gh api .../branches/<rama>/protection` → 404 *Branch not protected* en las dos, `rulesets` → `[]`), así que «nada entra sin PR» y «el gate bloquea» se cumplen **por costumbre, no porque GitHub lo imponga**: un push directo a `main` entra y despliega. ~~**Pasó ese mismo día:** el PR #10 se mergeó a las 18:38:25 UTC y su run de CI (`41230399241`) **arrancó a las 18:38:30**, o sea que entró **antes** de que el gate corriera. Salió verde, pero el orden lo decidió la suerte.~~ *(Falso desde que se escribió; corregido el 2026-10-31 a las 19:15 UTC-5: 18:38:25 es la hora de **creación** del PR, no la del merge. El #10 se mergeó a las **18:40:24**, 10 s **después** de que su CI terminara en verde. Medido igual para los PR #10 a #14: **los cinco se mergearon con el CI ya en verde**. Lo que sí sigue en pie: `develop` y `main` no tienen protección de rama, así que esperar el verde depende de la costumbre, no de GitHub.)* **Más tarde el mismo día:** el proyecto de Supabase **no responde** (alerta en la cabecera), y `DEC-10` deja el dominio propio aplazado | — (solo doc) |
| 2026-08-30 | `SEC-1`, `SEC-2`, `P0-7` | **Tanda `E.A` integrada entera** (PR #7, merge `beec03b`), y con ella el Bloque A queda cerrado **en código**. Gate en verde leído en el log: lint **88 problems (0 errors)**, **27 tests + 1 todo en 3 archivos**, humo **27/27** — las mismas cifras medidas en local sobre el merge antes de empujarlo. **El orden de integración se invirtió respecto al plan, y a propósito:** `E.A` se escribió antes que `E.0` (`dc178b0` el 24, `e7255a7` el 28 a las 13:05, contra `9dd154b` de las 14:04) pero se integró **después**, para que estas ramas pasaran por el gate en vez de entrar sin él. Costó **dos resoluciones de conflicto** en este archivo, previstas con `git merge-tree` antes de abrir los PR y resueltas **intercalando por hora de commit**, no por fecha — el commit de Cloudinary es de las 19:03 del 24 y el que trajo `SEC-16` y `DEC-1` de las 18:23. **Lo que sigue abierto y que ningún check verde cierra:** desplegar `P0-7` y sólo entonces tocar el panel; probarlo con un correo real, porque `verifyOtp` nunca ha corrido contra Supabase; subir un avatar real contra lo desplegado para `SEC-2`; y la pregunta de `mensajeDeAuth`. Cierre de la tanda en el plan del Bloque E | `beec03b` |
| 2026-08-30 | `P0-7`, `E.0.2` | **`P0-7` integrado en `develop`** (PR #6, merge `6552d30`). Gate en verde y **leído en el log**: lint **88 problems (0 errors)**, `✓ Types generated successfully`, **18 tests + 1 todo en 2 archivos**, humo **27/27** — las mismas cifras que se habían medido en local sobre el merge antes de empujarlo, y el merge se verificó **como merge**, no sumando las dos ramas por separado. **Predicción del 2026-08-29, ahora probada:** la rama `fix/e-a-p0-7` **no contenía el workflow** (`git ls-tree` = 0) y el gate **corrió igual**, heredado de la base — integrar `.github/workflows/ci.yml` en `develop` es lo que da cobertura a las demás ramas, y no hace falta que cada una lo lleve. **Lo que este verde NO cierra:** `P0-7` sigue **sin probarse de verdad** — nunca se envió un correo y `verifyOtp` no ha corrido nunca contra Supabase; el gate no ejerce flujos autenticados, y se midió que build y humo pasan con el entorno vacío. **El orden con el panel sigue siendo obligatorio:** activar «Confirm email» sin este código **desplegado** (integrado no basta) rompe todo registro nuevo, porque `signUp` pasa a devolver `session: null` | `6552d30` |
| 2026-08-30 | `E.0.1`, `SEC-16` | **Push protection activada y probada: bloquea de verdad, y con eso `SEC-16` se cierra.** Estado antes, leído por API: `secret_scanning` y `secret_scanning_push_protection` en **disabled**. Después: los dos **enabled**. **El experimento tuvo control positivo antes del negativo**, que es lo que lo hace concluyente: un push **sin** secreto a la rama de descarte **pasó** (queda en el remoto en `0c3443f`), y el mismo push **con** un `sbp_` sintético de 44 caracteres fue **rechazado** — `GH013`, *push declined due to repository rule violations*, patrón nombrado **`Supabase Personal Access Token`** en `juguete.env:1`. Verificado por efecto: el commit `646a8b7` **no está en ninguna rama remota**. Lo único que cambió entre los dos push es el secreto, así que el rechazo no se explica por permisos ni por la rama. **Comprobado antes de correrlo y no supuesto:** la documentación de GitHub lista `Supabase Personal Access Token` con push protection y **sin** *validity check*, o sea que detecta por patrón — por eso un token sintético sirve, y sin esa comprobación un no-bloqueo habría sido ambiguo entre que la protección no funciona y que ese patrón no está cubierto. **Lo que esta protección NO hace:** borrar lo ya publicado; los 5 PAT siguen en los historiales públicos y lo que los vuelve inertes es la revocación. Quedan **disabled a propósito** los patrones no-proveedor y los *validity checks*; **medido de paso y fuera de alcance**, `dependabot_security_updates` también está disabled. Cierre de la tanda en el plan del Bloque E | — (sin traza en git) |
| 2026-08-30 | `E.0.2` | **`E.0.2` integrada en `develop`** (PR #2, merge `ea026f5`). **Verificado por efecto y no por el aviso de GitHub:** `.github/workflows/ci.yml` aparece en el árbol de `origin/develop` (`git ls-tree`, 1 coincidencia) y la rama `chore/e0-andamiaje-y-contencion` ya no existe en el remoto. **La consecuencia que estaba anotada como predicción entra en vigor:** las ramas `fix/*` tendrán gate en cuanto abran PR contra `develop`, porque el workflow vive ya en la base. **Medido contra el `develop` nuevo, sin heredar la medición anterior:** las dos ramas sin mergear conflictúan y **sólo en `ESTADO-DEL-PROYECTO.md`** — `git merge-tree` exit 1 en ambas, un único archivo, adiciones en las mismas zonas | `ea026f5` |
| 2026-08-29 | `E.0.2`, `SEC-16` | **El CI corrió por primera vez, salió rojo, y el rojo era del gate.** `SEC-16` **contenida**: los **cinco PAT** devuelven HTTP 401 contra la Management API — revocados, verificado por efecto y no por el panel. **El fallo del CI** (run `33292231084`, PR #2): `Typecheck` rojo con `components/onboarding/OnboardingFlow.tsx(11,21): error TS2307: Cannot find module '@/assets/favicon.png'`, con `Lint` en verde antes. **Causa raíz, reproducida y no deducida:** `next-env.d.ts` lo genera el build, `.gitignore:69` lo excluye, y el workflow **typechequea antes de construir** — así que en un checkout limpio no existe, y es él quien declara los módulos `*.png` vía `next/image-types/global`. En local pasaba porque el archivo estaba generado desde el 2026-07-30. Apartándolo a mano salió **el mismo error, misma columna, exit 2**; devolviéndolo, exit 0. **Fix en una línea**, en el script y no en el workflow, porque es el único punto por el que pasan los dos llamadores: `typecheck` = `next typegen && tsc --noEmit`. Medido: typegen **35 s en frío, 9 s en caliente**; `verify` exit 0 desde un árbol sin `.next` y sin `next-env.d.ts`. **Lo que esto corrige del método:** «borrar `.next` antes de verify» era insuficiente — `next-env.d.ts` vive fuera de `.next`, así que el gate local nunca reprodujo un checkout limpio. **Instrumento que mintió, anotado:** `git cat-file -e "rama/con/barra:ruta"` sale con **128** en el Git Bash de Windows porque MSYS2 reescribe el argumento a `ramaconarra;ruta`; con el `2>/dev/null` de rigor se lee como «el archivo no está» en ramas donde sí está. El rodeo es `git ls-tree -r refs/heads/<rama>`. **Medido de paso:** el workflow existe **sólo** en `chore/e0-andamiaje-y-contencion`, y `on: push` cubre sólo `develop` y `main` — empujar una rama `fix/*` no dispara nada, y sus PR no mostrarán checks hasta que el workflow esté en `develop`. **Desenlace, leído en el log y no en el tick:** run `33292830744` sobre `e64b743` en **verde**, 65 s, seis pasos ejecutados — `Typecheck` imprime «✓ Types generated successfully», lint **88 problems (0 errors)**, tests **13 passed + 1 todo (14)**, humo **27/27 comprobaciones OK**; ningún paso pasó sobre cero elementos. **Lo que el rojo-y-luego-verde NO prueba:** que el paso `Lint` sepa tumbar el job — en el run rojo cortó `Typecheck` y el lint había pasado antes. El control negativo queda pendiente con blanco preciso: el techo está en **88 exacto**, así que un único aviso nuevo debe poner el job en rojo **en el paso Lint**. **Hecho el mismo día y cumplido tal cual:** run `33293288058` sobre `test/e0-control-negativo` — `✖ 89 problems (0 errors, 89 warnings)`, exit 1, **rojo en `Lint`**, `Typecheck`/`Tests`/`Build`/`Humo` sin ejecutar, y el aviso atribuible a `web/lint-canario.ts:1:7`. Medido antes en local con ida y vuelta (88 exit 0 → 89 exit 1 → 88 exit 0) para no gastar un run a ciegas, y comprobado de paso que el BOM que mete `Out-File` no altera el resultado. **`E.0.2` queda cerrada** — el gate pasa cuando debe y corta cuando debe — **pero no integrada**: sigue en el PR #2 | — |
| 2026-08-28 | `E.0.2`, `QA-1` | **CI en GitHub Actions** (`chore/e0-andamiaje-y-contencion`, `.github/workflows/ci.yml`). Ocho pasos sobre `ubuntu-latest` en el orden que pide el plan — **lo rápido primero**: `npm ci` → lint → typecheck → tests → build → humo. Antes no existía `.github/` en absoluto. **Medición que decidió la forma del workflow:** apartando `.env.local` y corriendo el gate con el entorno vacío, **build exit 0 y humo 27/27**, así que el CI **no necesita secrets** — y eso lo hace válido también en PRs desde forks, que en un repo público es el caso normal. `concurrency` con `cancel-in-progress` para no gastar minutos en commits ya superados, y `permissions: contents: read`. **Dos afirmaciones caducadas corregidas de paso:** «CI ← pendiente de decisión del usuario» aparecía en dos sitios y `DEC-7` ya lo había resuelto el 2026-08-24. **Lo que esto NO es todavía:** el workflow **nunca ha corrido**. Se validó que el YAML parsea y que la estructura es la esperada (8 pasos, `working-directory: web`), pero **un workflow que no se ha ejecutado no es un gate, es un archivo**. El control negativo del plan — PR con error de lint a propósito → rojo — sigue pendiente, y hasta entonces `E.0.2` no está cerrada. **`E.0.1` (secret scanning + push protection) y `E.0.3` (Playwright) siguen abiertas**; medido de paso: **Playwright no está instalado**, así que `E.0.3` no es «activarlo» sino escribir la suite desde cero | — |
| 2026-08-28 | `P0-7` | **Confirmación de email y recuperación de contraseña, en código** (`fix/e-a-p0-7-confirmacion-email`). Nueva ruta `/auth/confirm` que verifica el `token_hash` del correo; `signUp` pasa a mirar `data.session` y a derivar a una pantalla de espera; flujo de reset completo; el mensaje que le pedía al usuario apagar la verificación en el panel de Supabase, eliminado. **El hallazgo que ordena la tanda:** activar la casilla del panel sin este código desplegado **rompe todo registro nuevo**, porque con la confirmación activada `signUp` devuelve `session: null` y el paso siguiente crea el perfil, que sin sesión RLS rechaza. El mensaje de la línea 99 era la prueba de que ya había pasado. **Orden obligatorio: desplegar y después activar.** **Decisión con costo declarado:** las cuentas existentes se marcan como confirmadas en bloque, o sea que se da por buena una propiedad de correo que nunca se probó — se elige eso antes que dejar sin acceso a usuarios reales, y queda escrito que es un supuesto, no una verificación. **Decisión de seguridad:** «credenciales inválidas» y «correo sin confirmar» devuelven el mismo texto, para no abrir un segundo oráculo de enumeración de correos junto al de `SEC-4`. **Verificación:** `verify:full` exit 0 — techo de lint **intacto en 88** (el único aviso nuevo, `react-hooks/set-state-in-effect`, se silencia acotado al efecto con el motivo escrito, en vez de subir el techo), 18 tests + 1 todo, build con `ƒ /auth/confirm` en el manifiesto y humo 27/27. **Control negativo del test:** al mover la guardia de verificación detrás de la comprobación de `recovery`, fallan **exactamente los 2** tests que protegen esa guardia y los otros 3 siguen verdes. **Lo que nada de esto prueba:** no se envió ni un correo, `verifyOtp` nunca se llamó contra Supabase y el gate no cubre flujos autenticados — `P0-7` queda 🔵, no 🟢 | — |
| 2026-08-24 | `SEC-1`, `SEC-2` | **Tanda `E.A`: subida firmada y borrado por propiedad** (`fix/e-a-sec-1-sec-2-cloudinary`). Nueva ruta `/api/cloudinary/sign` que exige sesión y firma con `folder=users/{uid}`; `uploadToCloudinary` deja de usar el preset unsigned; `/api/cloudinary/delete` exige que el `public_id` esté dentro de `users/{uid}/` y devuelve 403 si no. **El hallazgo `SEC-1` estaba mal formulado y ejecutarlo lo demostró:** «verificar propiedad» sugería consultar la base, y eso **habría roto los cinco flujos en producción** porque los cinco destruyen la imagen anterior *después* de escribir la URL nueva —y `delete_group` borra la fila entera—, así que en el momento del borrado no queda ninguna fila que pruebe la propiedad. **Lo destapó buscar los cinco llamadores; leer la ruta con más atención no lo habría destapado, porque la información que la condena no está en ese archivo.** Consecuencia: `SEC-1` y `SEC-2` son un único arreglo y se cerraron juntos. **Decisión con costo declarado:** las imágenes previas no tienen carpeta y por tanto no tienen dueño demostrable — se rechaza borrarlas y su almacenamiento queda como fuga (avatares de 60–150 KB), en vez de aceptar `public_id` sin carpeta, que dejaría el agujero abierto para todo lo existente. **Verificación:** `verify` en verde con el techo de lint **intacto en 88** y 22 tests (9 nuevos); build correcto con `/api/cloudinary/sign` en el manifiesto; **control negativo del test** — al quitar la barra final de la comprobación de prefijo falla **1 test y solo el correcto**, los otros 21 siguen verdes; y **control positivo sobre el bundle** — `NEXT_PUBLIC_SUPABASE_URL` aparece en 6 archivos de `.next/static` (Next sí incrusta las `NEXT_PUBLIC_*`), mientras el preset aparece en **0** y `api/cloudinary/sign` en **3** | — |
| 2026-08-24 | `SEC-16` | **Tres PAT de Supabase completos encontrados en el historial público de este repo.** Hallazgo lateral: se buscó tras un aviso sobre otro repo (`UPC-Inventario`, que tenía dos más — **cinco en total entre los dos**). `.claude/settings.local.json` versionado en `beb3b69` (2026-04-26, un token) y `d130b8e` (2026-04-29, dos más), ambos ancestros de `origin/main`. **Verificado por efecto:** la API pública de GitHub devuelve el archivo con **13 898 bytes** sin autenticar. Ya se había intentado arreglar en `5ef32cd` (2026-06-02, *«untrack local Claude settings with secrets»*) — **destrackear no borra el historial, y ese mismo commit lleva los tokens en su diff**. **Dos instrumentos que mintieron y quedan anotados:** (a) `git log --all -- <ruta>` devolvió **0 commits** para un archivo que sí estaba, porque la simplificación de historial lo poda y el borrado entró por un merge — `git show --name-status` sobre el commit sí lo mostraba; (b) `gh api .../secret-scanning/alerts` respondió **404 «disabled»** en los dos repos, o sea que **el aviso no salió de GitHub** y no había alerta que consultar. La verificación buena fue pedir el blob a la API pública y contar sus bytes. **No es hallazgo** el JWT del mismo archivo: decodificado es `"role":"anon"`, público por diseño | — |
| 2026-08-24 | `DEC-1`, `DEC-5`, `DEC-6`, `DEC-7` | **Stack móvil decidido y Bloque E desbloqueado.** `DEC-1` → **camino C (Vite + Capacitor), mismo repo**, revisando la recomendación de B que estaba escrita desde el 2026-07-26. Lo que la cambió fueron cifras medidas ese día sobre el árbol real: **0 Server Components, 0 `'use server'`, sin middleware, 35 de 58 archivos `'use client'`, 21 imports de Next en total, y el tablero en 778 líneas con cero imports de Next**. Se evaluó y descartó **Dactyl** (dactyl.dev, generador de SwiftUI por prompt): no migra un repo, lo reinterpreta — incompatible con la condición de conservar el tablero tal cual. **Aviso sobre esa evaluación: `dactyl.dev` devuelve 403 al lector automático, así que sus datos vienen de fragmentos de su propio marketing y no hay reseña independiente.** `DEC-5` → Bloque A partido (`SEC-1`, `SEC-2`, `P0-7` antes; `PERF-2` después, porque su archivo se muda en `E.1`). `DEC-7` → repo sigue público, lo que **desbloquea el «CI mínimo ← pendiente de decisión»** del Bloque B por minutos gratis de Actions. `DEC-6` (Mac vs. nube) queda abierta y no bloquea hasta `E.6`. Plan de tandas en `docs/superpowers/plans/2026-08-24-bloque-e-port-movil.md` | — |
| 2026-07-28 | `SEC-14`, `SEC-15` | **Vulnerabilidades de dependencias** (`fix/sec-14-dependency-vulns`). `next` 16.1.6→16.2.12 (cierra los 28 advisories), `eslint-config-next`→^16.2.12, `@supabase/supabase-js` 2.98→2.111 (elimina `ws`, **la única vulnerable que corría en producción**: el transporte del chat en vivo), `npm audit fix` para `@babel/*` y `fast-uri`. **Advisories reales de 15 a 7**; el residual queda documentado y aceptado en `SEC-15`. Tres pasos con `verify:full` entre cada uno — `27/27` las tres veces, y el techo de avisos **no** hubo que recalibrarlo (88, idéntico). **Dos lecciones registradas:** (a) el número que reporta `npm audit` no mide riesgo — tras el `audit fix` el total *subió* de 14 a 24 mientras los advisories reales *bajaban* de 15 a 7, porque npm cuenta igual un paquete con CVE propio que uno que solo arrastra a otro (el campo `via` los distingue: objetos = reales, strings = arrastre); (b) un «fix» que retrocede una versión mayor (`next@9.3.3`, `next-pwa@8.7.1`) significa «no hay solución aguas arriba», no «aceptá el downgrade». **Descartado y revertido a propósito:** subir `@supabase/ssr` 0.9→0.12, que se había colado sin ser necesario (el peer de 0.9.0 ya aceptaba supabase-js 2.111). Está en semver `0.x`, maneja las cookies de sesión, y **el gate no cubre flujos autenticados** — habría compilado, dado 200 en todas las rutas y 27/27 con el login roto. Queda pendiente de `QA-1`/Bloque B. | — |
| 2026-07-28 | `QA-1` | **Prueba de humo sobre la app en ejecución** (`tests/smoke/smoke.mjs`, `npm run test:smoke`, incorporada a `verify:full`). Motivo: hasta acá se había verificado con typecheck, lint, tests unitarios sobre un módulo puro y compilación — nada de eso ejecuta la aplicación, y sin embargo se habían borrado 22 MB y 511 líneas apoyándose en eso. 27 comprobaciones: 12 rutas con código esperado, 49 assets verificados uno por uno en 4 páginas, y aserciones sobre el `sw.js` servido. Confirmó en ejecución real que `/sw.js` responde 200 (o sea que `QA-3` no rompe la PWA al desversionar los artefactos) y que `/data/arasaac_catalog.jsonl` y `/admin/metrics` dan 404. Validada introduciendo la regresión a propósito. **Dos defectos propios encontrados y corregidos en el proceso**, ambos específicos de Windows: zombis por `shell: true` que hacían que la suite midiera un build viejo en verde, y el manifiesto de arranque de `public/` en Next. Ambos documentados en `QA-1`. | — |
| 2026-07-28 | `PERF-1`, `QA-3`, `QA-2` parcial, `QA-4` | **22 MB fuera y artefactos de build desversionados** (`chore/qa-3-perf-1-build-artifacts`). `PERF-1`: borrados `public/data/arasaac_catalog.jsonl` (21,61 MB) y su único lector muerto; verificado sobre el `sw.js` regenerado que el manifiesto pasó de 63 a 62 entradas y que la regla `CacheFirst` de imágenes sigue viva. `QA-3`: los artefactos de next-pwa salen del índice — `sw.js` embebe el build id de Next y ensuciaba el árbol en cada compilación, bloqueando el `checkout` (pasó 3 veces en una sesión). Descubierto de paso que **Tailwind 4 escanea todo lo que no esté en `.gitignore`**: `web/docs/` inyectaba en el CSS de producción clases de código ya borrado (`accent-orange-500` del panel admin). Ignoradas las carpetas locales → CSS de 56,87 a 55,13 KB. Techo de avisos 90 → 88. `verify:full` exit 0. | — |
| 2026-07-27 | `SEC-7`, `PERF-5`, `BUG-8`, `SEC-11`, `SEC-14`, `BUG-3`, `QA-4` | **Panel administrativo eliminado** (`chore/remove-admin-metrics-panel`). Decisión del usuario: `/admin/metrics` fue un prototipo para una presentación puntual y no forma parte del producto publicable. Borrados `app/admin/` (457 L), `lib/supabase/admin.ts` y `proxy.ts` — **511 líneas**. Cierra `SEC-7`, `PERF-5` y `BUG-8`; rebaja `SEC-14` (🔴→🟠, los bypass de middleware se quedan sin blanco) y `SEC-11` (🟠→🟡, ya no hay lector de métricas que falsificar); agrava el texto de `BUG-3` (ya no existe middleware alguno); baja el techo de `QA-4` de 98 a 90. **El build vuelve a pasar** (exit 0) y se añadió `npm run verify:full` (verify + build). Las seis agregaciones del panel se conservan como SQL en `web/supabase/queries/pilot-metrics.sql`, **las seis ejecutadas y verificadas contra la BD real** vía MCP. La recolección de analítica se mantiene (ver nota en `P0-8`). | — |
| 2026-07-27 | `BUG-8`, `PERF-5` | **`npm run build` falla en local** al prerenderizar `/admin/metrics`. Causa raíz doble: (a) `BUG-8`, la página trata `data: null` como `[]` con un default de desestructuración que solo cubre `undefined`, y descarta el `error`; (b) el `SUPABASE_SERVICE_ROLE_KEY` de `.env.local` es inválido (401 «Invalid API key», formato no reconocido — 43 caracteres, ni JWT legacy ni `sb_secret_*`). El fallo del entorno local es lo que **destapó** el bug, pero el bug es real e independiente. Medido de paso el volumen real de la BD para dimensionar `PERF-5`. | — |
| 2026-07-27 | `SEC-14` | **Hallazgo nuevo por `npm audit`**, posible gracias al tooling de la rama 0: 13 vulnerabilidades preexistentes, 8 altas. `next@16.1.6` acumula 28 advisories, entre ellos tres bypass de middleware en App Router — encadenables con `SEC-7` para alcanzar `/admin/metrics`, que corre con `service_role`. Fix sin cambio mayor en `next@16.2.12`. Añadido al Bloque A. | — |
| 2026-07-27 | `QA-1`, `QA-4`, `BUG-7` | **Rama 0 de tooling** (`chore/qa-1-tooling-base`). ESLint 9 flat config con `eslint-config-next@16` nativo (sin puente `FlatCompat`), Prettier, `tsc --noEmit` y Vitest con alias `@/`. Scripts nuevos: `typecheck`, `lint`, `lint:fix`, `lint:report`, `format`, `format:check`, `test`, `test:run` y `verify`. Primera suite: 13 tests sobre `lib/pictograms/catalog.ts`. Deuda de lint congelada en 98 avisos con `--max-warnings` (`QA-4`), tras revisar los 17 errores uno por uno. Los tres gates se probaron **fallando** con violaciones introducidas a propósito, no solo pasando. Hallazgo nuevo: `BUG-7`. | — |
| 2026-07-27 | — | **Token del MCP de Supabase renovado.** Acceso a prod restaurado (proyecto `xxbvzvoglnxrgcwhkktc`, 8 tablas, RLS activo en todas). Desbloquea la verificación pendiente de `SEC-10`→`SEC-13` contra la BD real y todo el Bloque C. | — |
| 2026-07-27 | — | **Roadmap reordenado en bloques A–F.** Criterio nuevo: riesgo/costo activo primero, red de seguridad antes de los refactors, cambios de esquema agrupados en una sola migración, y **todo lo legal, comercial y de pictogramas en un único Bloque F final** — incluido el trabajo técnico que se descartaría o rehría si se hiciera antes (`PERF-3`, `PERF-4`, roles del tablero de `A11Y-1`, `BUG-5`, diferidos de `REVISION-PENDIENTES.md`). Registrado que no hay fecha límite del proyecto. Añadida la trampa de medición de latencia en §7.2 (medir el port con imágenes locales, no desde el CDN de ARASAAC). | — (solo doc) |
| 2026-07-27 | `SEC-10`→`SEC-13`, `PERF-7`→`PERF-10`, `BUG-6` | **Auditoría del esquema de BD** sobre `web/supabase/schema.sql`. 9 hallazgos nuevos, el más grave `SEC-12` (borrar la cuenta de un cuidador destruye los grupos y su historial para el resto de miembros → amplía el alcance de `P0-3`). No verificado contra prod: el token del MCP de Supabase está revocado. | — (solo doc) |
| 2026-07-27 | `P0-1`, `DEC-3` | Decisión de producto: los pictogramas ARASAAC son un mockup provisional y se reemplazan por un set propio generado con IA. `DEC-3` cerrada. `P0-1` reformulado de bloqueador legal externo (🔴) a producción + migración interna (🟠), con alcance técnico medido y condiciones para que la licencia realmente deje de aplicar (no derivar de ARASAAC, verificar términos del generador). Añadida dependencia explícita `P0-6` → `P0-1`. | — (solo doc) |
| 2026-07-26 | — | Auditoría inicial de arquitectura. Documento creado. | `057a1ed` (base) |
