# Tablero vertical para teléfonos (DEC-14, parte 3) — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que en un teléfono el tablero se use en vertical, con las mismas palabras y carpetas que el horizontal, sin
cambiar una línea del horizontal.

**Architecture:** una función pura lee `AAC_PAGES` y arma cada categoría (pantallas de palabras y carpetas); un
componente nuevo la dibuja reutilizando `AACButton`. El chat elige un tablero u otro según el tamaño del dispositivo, y
`AppShell` bloquea la orientación que corresponde.

**Tech Stack:** Vite 8, React 19.2.3, TypeScript, Zustand, Tailwind 4, Capacitor 8.6.0, Vitest (entorno `node`).

**Spec:** `docs/superpowers/specs/2026-12-22-tablero-vertical-telefonos-design.md` (aprobada por Alejandro el 2026-12-22)

**Fuente de verdad del estado del proyecto:** `ESTADO-DEL-PROYECTO.md`.

## Correcciones que trajo ejecutarlo (2026-12-22)

1. **Rama y commits:** el código se escribió sobre `develop` sin commitear, y la rama se crea después. Git lo opera
   Alejandro.
2. **El aviso de girar quedaba pegado.** El plan sólo escuchaba `resize`; si la orientación se informa después, el
   aviso tapaba el tablero. Ahora escucha también el cambio de orientación.
3. **`setViewportSize` de Playwright deja `screen.orientation.type` en apaisado.** Para medir el aviso hay que emular la
   orientación por CDP, y no sacar capturas en el medio, porque la reinician.
4. **La regla de orden no servía dentro de las carpetas:** las palabras repetidas de Inicio llenaban la primera
   pantalla. Ahora van al final (test nuevo; son 8 en `tablero-vertical.test.ts`).
5. **46 celdas quedaban con menos de 8 px de imagen** en 360×768. Sin el margen interno, son 3 de 4543.
6. **La revisión final encontró 4 problemas importantes**, todos corregidos: la cuarta palabra de la frase no se veía,
   no se veía con quién se habla, el botón de volver medía 36 px, y volver no llevaba a donde se estaba. El primero
   sumó `SentenceBar.tsx` a los archivos tocados.
7. **El bloqueo de orientación no funciona en la app.** El plan y la spec lo daban por hecho: el WebView de Android no
   implementa `screen.orientation.lock()` y el código descarta el error. En el navegador no se vio porque ahí sólo se
   midió el aviso de girar. Es `BUG-14`, corregido en esta rama con `@capacitor/screen-orientation` 8.0.3. Es una
   dependencia nueva, contra lo que decía este plan; la aprobó Alejandro.
8. **La prueba del HONOR se hizo contra el Supabase local y no contra producción,** para no usar la contraseña de las
   cuentas de prueba ni crear un grupo en producción. Alejandro pidió que se hiciera sin él.
9. **En el chat no hay botón para escuchar la frase armada:** cada palabra se oye al tocarla, y la frase entera, desde
   Historial. El paso «la escucha» se comprobó así.

## Global Constraints

- **0 líneas cambiadas** en `mobile/data/aac-grid-layout.ts`, `mobile/components/board/AACBoard.tsx` y
  `mobile/components/board/AACButton.tsx`.
- 4 columnas, 6 filas y una fila de flechas de 48 px. 20 palabras por pantalla con carpetas, 24 sin carpetas.
- Es teléfono si el lado menor de la pantalla mide menos de 600 px CSS.
- No se desliza. Sin dependencias nuevas (cambió: corrección 7), sin cambios en el esquema, sin ajuste para elegir tablero.
- Commits, push y PR los ejecuta Alejandro: se le entregan los comandos para PowerShell 5.1, uno por bloque.
  Mensajes sin acentos y sin autoría de Claude. Los documentos se cierran antes de pasar los comandos.
- `docs/resumen-para-sergio-2026-12-21.md` no se toca ni se agrega a ningún commit.
- Ningún APK con el vertical se reparte antes de la validación de Kallpa.
- El techo de avisos de lint de `mobile/` sigue en 86.

## Review Focus

1. **Abrir «Más carpetas» en Inicio:** la flecha del título tiene que cerrar la lista. Hoy en Inicio no hay flecha, y
   la persona quedaría atrapada ahí. → Tarea 3.
2. **Entrar en una carpeta estando en la pantalla 2:** la nueva categoría empieza en la 1, no en una pantalla que
   quizá no existe. → Tarea 3.
3. **Escribir un código en Ajustes con el teclado abierto:** en un teléfono bajo, el teclado deja la ventana más ancha
   que alta. El aviso de girar no debe aparecer. → Tarea 2.
4. **Tocar los números del 0 al 8:** tienen tipo `folder` pero no abren nada. Son palabras y tienen que hablar.
   → Tarea 1.
5. **Categorías sin palabras** (`actividades_de_ejemplo`, `cosas_2`): muestran las carpetas, no una pantalla vacía.
   → Tareas 1 y 3.

---

### Tarea 0: Rama

- [x] **Paso 1: Entregar a Alejandro los comandos y esperar a que los ejecute**

```powershell
git switch -c feature/tablero-vertical-telefonos origin/develop
```

```powershell
git branch --unset-upstream
```

- [x] **Paso 2: Comprobar.** `git status --short --branch` → `## feature/tablero-vertical-telefonos`, sin
  `...origin/develop`, y sin versionar: la spec, este plan y el resumen para Sergio.

---

### Tarea 1: La regla que arma cada categoría

**Files:**
- Create: `mobile/data/tablero-vertical.ts`
- Test: `mobile/tests/unit/tablero-vertical.test.ts`

**Interfaces:**
- Consumes: `AAC_PAGES`, `GridCell` de `@/data/aac-grid-layout`.
- Produces:

```ts
export const INICIO: { palabras: string[]; carpetasALaVista: string[] }; // ids del original
export interface CategoriaVertical {
    palabras: GridCell[][];     // pantallas de 20 o 24; [] si no hay palabras
    carpetasALaVista: GridCell[]; // 0 a 4; con más de 4 carpetas, exactamente 3
    carpetas: GridCell[][];     // todas, en pantallas de 24; [] si no hay
}
export function categoriaVertical(pageId: string): CategoriaVertical;
```

Las celdas devueltas son **los mismos objetos** de `AAC_PAGES`, no copias: el test compara por identidad.

- [x] **Paso 1: Escribir los tests.** El test calcula lo esperado desde `AAC_PAGES` por su cuenta, sin importar los
  ayudantes del código.

```ts
const P = AAC_PAGES as Record<string, GridCell[]>;
const conTexto = (id: string) => P[id].filter((c) => c.label);
const esMas = (c: GridCell) => c.type === 'navigation' && c.action === 'navigate' && c.label.startsWith('Más');
const paginasDe = (id: string) => [id, ...conTexto(id).filter(esMas).map((c) => c.folderTarget!)];
const esperadas = (id: string) => paginasDe(id).flatMap(conTexto).filter((c) => !esMas(c) && c.action !== 'back');
const todas = (c: CategoriaVertical) => [...c.palabras.flat(), ...c.carpetas.flat()];

// Recorre desde Inicio entrando sólo por las carpetas que el vertical muestra.
const alcanzables = () => {
    const vistas = new Set(['root']);
    for (const id of vistas) for (const c of categoriaVertical(id).carpetas.flat()) vistas.add(c.folderTarget!);
    return [...vistas];
};

it('desde Inicio se llega a 124 categorías, que cubren las 179 páginas', () => {
    const ids = alcanzables();
    expect(ids).toHaveLength(124);
    const cubiertas = new Set(ids.flatMap(paginasDe));
    expect(Object.keys(P).filter((id) => !cubiertas.has(id))).toEqual(['noticias']);
});

it('cada celda del original aparece exactamente una vez en su categoría', () => {
    for (const id of alcanzables()) {
        const salida = todas(categoriaVertical(id));
        expect(salida).toHaveLength(esperadas(id).length);
        expect(new Set(salida)).toEqual(new Set(esperadas(id)));
    }
});

it('respeta los tamaños de pantalla', () => {
    for (const id of alcanzables()) {
        const { palabras, carpetas, carpetasALaVista } = categoriaVertical(id);
        const total = carpetas.flat().length;
        for (const p of palabras) expect(p.length).toBeLessThanOrEqual(total ? 20 : 24);
        for (const p of carpetas) expect(p.length).toBeLessThanOrEqual(24);
        expect(carpetasALaVista).toHaveLength(total > 4 ? 3 : total);
    }
});

it('Inicio: 31 palabras en el orden escrito a mano y 24 carpetas en una pantalla', () => {
    const { palabras, carpetas, carpetasALaVista } = categoriaVertical('root');
    expect(palabras.map((p) => p.length)).toEqual([20, 11]);
    expect(palabras[0].slice(0, 4).map((c) => c.label)).toEqual(['yo', 'querer', 'ir', 'no']);
    expect(carpetas.map((p) => p.length)).toEqual([24]);
    expect(carpetasALaVista.map((c) => c.label)).toEqual(['Personas', 'Comida', 'Ayuda']);
});

it('la lista a mano de Inicio no olvida ni repite palabras', () => {
    const original = esperadas('root').filter((c) => !c.folderTarget).map((c) => c.id);
    expect([...INICIO.palabras].sort()).toEqual([...original].sort());
});

it('los números del 0 al 8 son palabras, y del 55 al 99 aparecen', () => {
    const etiquetas = categoriaVertical('numeros').palabras.flat().map((c) => c.label);
    expect(etiquetas).toEqual(expect.arrayContaining(['0', '8', '55', '99']));
});

it('una categoría sin palabras trae sólo carpetas', () => {
    expect(categoriaVertical('actividades_de_ejemplo').palabras).toEqual([]);
    expect(categoriaVertical('cosas_2').carpetas.map((p) => p.length)).toEqual([22]);
});
```

- [x] **Paso 2: Verlos fallar.** En `mobile/`: `npm run test:run -- tests/unit/tablero-vertical.test.ts` → falla
  porque no existe `@/data/tablero-vertical`.

- [x] **Paso 3: Implementar `categoriaVertical`.** Une la página con su «Más», ordena cada una por `pos`, quita «Más» y
  las de volver, y separa por `folderTarget` (con destino es carpeta; sin destino es palabra, sea cual sea su `type`).
  Sólo en `root` las palabras van en el orden de `INICIO.palabras`; una que no esté en la lista va al final, nunca se
  pierde. En las demás, las carpetas a la vista son las primeras del original. Valores de `INICIO`:

```ts
export const INICIO = {
    palabras: [
        // Pantalla 1: pronombre, verbo, verbo, resto
        'r1-0', 'r1-3', 'r1-21', 'r1-7',    // yo, querer, ir, no
        'r1-9', 'r1-12', 'r1-29', 'r1-8',   // tú, tener, comer, más
        'r1-10', 'r1-4', 'r1-23', 'r1-16',  // eso, gustar, tomar, bien
        'r1-19', 'r1-13', 'r1-30', 'r1-25', // esto, hacer, ayudar, mal
        'r1-26', 'r1-11', 'r1-20', 'r1-17', // algo, poder, parar, ya terminé
        // Pantalla 2
        'r1-1', 'r1-2', 'r1-5', 'r1-15',    // estar, ser, qué, a
        'r1-14', 'r1-22', 'r1-6', 'r1-24',  // dar, venir, dónde, en
        'r1-31', 'r1-32', 'r1-33',          // mirar, con, de
    ],
    carpetasALaVista: ['r1-18', 'r1-36', 'r1-42'], // Personas, Comida, Ayuda
};
```

- [x] **Paso 4: Verlos pasar.** El mismo comando → 7 tests en verde. **Control negativo:** quitar `'r1-33'` de la
  lista → falla «no olvida ni repite» y ninguno más. Restaurarlo.

- [x] **Paso 5: Entregar los comandos del commit** (incluye la spec y este plan).

```powershell
git add mobile/data/tablero-vertical.ts mobile/tests/unit/tablero-vertical.test.ts docs/superpowers/specs/2026-12-22-tablero-vertical-telefonos-design.md docs/superpowers/plans/2026-12-22-tablero-vertical-telefonos.md
```

```powershell
git commit -m 'feat(dec-14): regla que arma el tablero vertical desde el original'
```

---

### Tarea 2: Saber si es teléfono y cuándo pedir que lo giren

**Files:**
- Create: `mobile/lib/esTelefono.ts`
- Test: `mobile/tests/unit/es-telefono.test.ts`

**Interfaces:**
- Produces:

```ts
export function esTelefono(pantalla?: { width: number; height: number }): boolean; // por defecto, window.screen
export function hayQueGirar(telefono: boolean, ventana: { ancho: number; alto: number }, orientacion?: string): boolean;
```

- [x] **Paso 1: Escribir los tests**

```ts
it.each([[360, 805, true], [805, 360, true], [412, 915, true], [599, 960, true],
         [600, 960, false], [768, 1024, false], [1024, 768, false], [810, 1080, false]])(
    '%i×%i → teléfono: %s', (width, height, esperado) => {
        expect(esTelefono({ width, height })).toBe(esperado);
    });

it('teléfono: pide girar sólo si está apaisado', () => {
    expect(hayQueGirar(true, { ancho: 805, alto: 360 }, 'landscape-primary')).toBe(true);
    expect(hayQueGirar(true, { ancho: 360, alto: 768 }, 'portrait-primary')).toBe(false);
});

it('teléfono en vertical con el teclado abierto: no pide girar', () => {
    expect(hayQueGirar(true, { ancho: 360, alto: 316 }, 'portrait-primary')).toBe(false);
});

it('tablet: igual que hoy, pide girar si la ventana es más alta que ancha', () => {
    expect(hayQueGirar(false, { ancho: 768, alto: 1004 }, 'portrait-primary')).toBe(true);
    expect(hayQueGirar(false, { ancho: 1024, alto: 748 }, 'landscape-primary')).toBe(false);
});
```

- [x] **Paso 2: Verlos fallar.** `npm run test:run -- tests/unit/es-telefono.test.ts` → no existe `@/lib/esTelefono`.
- [x] **Paso 3: Implementar las dos funciones.** En teléfono manda `orientacion`; si el navegador no la da, se compara
  ancho con alto. En tablet se ignora `orientacion`, para no cambiar lo que hace hoy.
- [x] **Paso 4: Verlos pasar.** El mismo comando → 11 tests en verde.
- [x] **Paso 5: Entregar los comandos del commit**

```powershell
git add mobile/lib/esTelefono.ts mobile/tests/unit/es-telefono.test.ts
```

```powershell
git commit -m 'feat(dec-14): distinguir telefono de tablet y cuando pedir girar'
```

---

### Tarea 3: El tablero vertical en la app

**Files:**
- Create: `mobile/components/board/TableroVertical.tsx`
- Modify: `mobile/app/chat/page.tsx` (import en la línea 35; usos en las líneas 850 y 938)
- Modify: `mobile/components/layout/AppShell.tsx` (bloqueo en las líneas 187-201; `LandscapeGuard` en 273-284 y 298-330)

**Interfaces:**
- Consumes: `categoriaVertical` (Tarea 1); `esTelefono` y `hayQueGirar` (Tarea 2); `AACButton`, `useBoardStore`,
  `useSpeech` y `trackEvent`, que ya existen.
- Produces: `TableroVertical`, con las mismas props que `AACBoard`:
  `{ onWordAdd?: (node: PictoNode) => void; onNavigate?: (target: string) => void }`.

- [x] **Paso 1: Avisar a Alejandro** que se van a modificar `chat/page.tsx` y `AppShell.tsx`, y esperar su OK.

- [x] **Paso 2: Crear `TableroVertical.tsx`**
  - **Tocar una celda:** mismo comportamiento que `handleCellClick` de `AACBoard.tsx`, con los mismos eventos
    (`aacboard_opened`, `aacboard_pictogram_used`) y los mismos colores para la frase. Va con un comentario
    `ponytail:` que diga que está copiado de `AACBoard.tsx` para no tocar el tablero validado.
  - **Estado:** `pantalla` (empieza en 0) y `viendoCarpetas` (empieza en `true` sólo si no hay palabras). Viven en un
    componente interno con `key={pageId}`, para que se reinicien al cambiar de categoría.
  - **Barra del título:** la misma de `AACBoard` (negra, 36 px). La flecha se muestra si hay adónde volver **o** si se
    está en «Más carpetas»; en ese caso cierra la lista y vuelve a la pantalla de palabras. Título de la lista:
    «Carpetas».
  - **Grilla:** `grid-cols-4` con 6 filas iguales y una de 48 px al final. Con carpetas, las palabras usan las filas 1
    a 5 y las carpetas la 6. Las celdas vacías llevan el mismo recuadro punteado que en `AACBoard`.
  - **«Más carpetas»:** un `<button>` propio en la cuarta celda de la fila 6, sólo si `carpetas` tiene más de 4 en
    total. No usa `AACButton`, porque sin `pictogramId` buscaría una imagen en ARASAAC.
  - **Flechas:** botones de 48 px de alto con `aria-label` «Pantalla anterior» y «Pantalla siguiente», y «1 / 2» en el
    medio. Desactivada la que no lleva a ningún lado. Con una sola pantalla, la fila queda vacía.

- [x] **Paso 3: Elegir el tablero en `chat/page.tsx`.** Una constante de módulo,
  `const Tablero = esTelefono() ? TableroVertical : AACBoard;`, y `<Tablero …>` en los dos usos.

- [x] **Paso 4: Orientación en `AppShell.tsx`.** `lock('portrait')` en teléfono y `lock('landscape')` en tablet, en las
  mismas rutas y sólo para la persona, como hoy. `LandscapeGuard` pasa a `AvisoGirar`: decide con `hayQueGirar`, y el
  texto y el dibujo dicen «modo vertical» en teléfono y «modo horizontal» en tablet.

- [x] **Paso 5: Medir en el navegador, sin producción.** Desde Bash, en `mobile/`:

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:59999 NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy npx vite --port 5199 --strictPort --host 127.0.0.1
```

  Fijar el tamaño **antes** de cargar `/onboarding`, porque el tablero se elige al cargar. Esperar 2 segundos, para que
  termine la comprobación de sesión, y entrar al chat sin cuenta:

```js
const { useProfileStore } = await import('/lib/store/useProfileStore.ts');
const { useContactStore } = await import('/lib/store/useContactStore.ts');
const { useChatNavStore } = await import('/lib/store/useChatNavStore.ts');
useProfileStore.setState({ isOnboarded: true, profile: { id: 'medicion', display_name: 'M', mode: 'communicator',
    color_theme: 'blue', grid_columns: 4, tts_enabled: false, tts_rate: 1, created_at: new Date().toISOString() } });
await new Promise((r) => setTimeout(r, 1500));
useContactStore.setState({ contacts: [{ id: 'c1', contact_id: 'c1', name: 'Prueba', role: 'Familia' }] });
useChatNavStore.getState().setSelectedContactId('c1');
```

  Etiqueta cortada: `span.scrollWidth > span.clientWidth` en los `button > span` de la grilla, recorriendo las páginas
  con `useBoardStore.setState({ categoryPath: [id] })`.

| Área útil | Qué tiene que dar |
|---|---|
| 1024×748 | Horizontal: grilla 1016×476, 4533 celdas, 9 cortadas. **Igual que antes del cambio** |
| 1080×790 | Horizontal: grilla 1072×518, 4533 celdas, 2 cortadas. **Igual que antes del cambio** |
| 360×768 | Vertical: 4 columnas, celda de unos 85×70. Anotar celda y etiquetas cortadas |
| 360×616 y 412×878 | Vertical: anotar celda y etiquetas cortadas |

  Ninguna llamada de red sale a `supabase.co`.

- [x] **Paso 6: Recorrer a mano en 360×768**, con una captura de Inicio, de «Más carpetas» y de una categoría sin
  carpetas:
  - En Inicio, «Más carpetas» muestra 24 carpetas y la flecha del título vuelve a las palabras.
  - En Personas, pantalla 2, entrar en una carpeta: abre en la pantalla 1.
  - `actividades_de_ejemplo` y `cosas_2` abren mostrando carpetas.
  - En Números, tocar «0» lo agrega a la frase.
  - En un grupo también aparece el vertical.

- [x] **Paso 7: Comprobar que el horizontal no cambió.**
  `git diff --stat origin/develop -- mobile/data/aac-grid-layout.ts mobile/components/board/AACBoard.tsx mobile/components/board/AACButton.tsx`
  → vacío. **Control:** el mismo comando con `mobile/app/chat/page.tsx` → no vacío.

- [x] **Paso 8: Apagar el `vite` propio y entregar los comandos del commit**

```powershell
git add mobile/components/board/TableroVertical.tsx mobile/components/board/SentenceBar.tsx mobile/app/chat/page.tsx mobile/components/layout/AppShell.tsx
```

```powershell
git commit -m 'feat(dec-14): tablero vertical en telefonos y orientacion por dispositivo'
```

---

### Tarea 4: Probarlo en el HONOR

**Files:** ninguno.

- [x] **Paso 1: Pedir OK a Alejandro**, con tres avisos: compilar puede borrar los APK de `mobile/android/app/build/`
  (que copie antes el firmado, si está ahí); el APK de debug no se instala encima del de release y hay que
  desinstalarlo, con lo que se pierde la sesión del teléfono; y la app apunta a producción, así que los mensajes de la
  prueba quedan ahí.
- [x] **Paso 2: Compilar el APK de debug** en `mobile/`: `npm run build`, `npx cap sync android`, y en
  `mobile/android/`, `gradlew.bat assembleDebug` con `ANDROID_HOME` definido en línea → `BUILD SUCCESSFUL`. Comprobar
  que `git status --short` no muestra archivos de Android cambiados.
- [x] **Paso 3: Medir por CDP** (`mobile/scripts/cdp/README.md`): tamaño de la ventana, de la grilla y de una celda en
  Inicio.
- [x] **Paso 4: Alejandro prueba** y se anota cada resultado *(se hizo por `adb` el 2026-12-22; detalle en el
  registro del `ESTADO`)*:
  - Abre en vertical y no gira al apaisar el teléfono. **La primera vez giraba (`BUG-14`); corregido, pasa.**
  - Arma una frase, la escucha y la envía, en chat 1 a 1 y en grupo. **Pasa.**
  - Las flechas se ven enteras y la barra del sistema no las tapa. **Se ven enteras; con la barra del sistema a la
    vista no se probó, porque este teléfono la tiene oculta.**
  - En Ajustes, escribir un código con el teclado abierto no muestra el aviso de girar. **Pasa.**
  - Al cerrar sesión, la entrada se ve en vertical. Si no, se anota y se trata aparte. **Pasa con el teléfono derecho.**

---

### Tarea 5: Documentos, CI en local y entrega

**Files:**
- Modify: `ESTADO-DEL-PROYECTO.md` (filas `DEC-14`, `BUG-10`, `DEC-6`; un `BUG` nuevo; registro de cambios)
- Modify: la spec (estado, y la celda calculada por la medida) y este plan (correcciones que trajo ejecutarlo)

- [x] **Paso 1: Actualizar el `ESTADO`** con lo que lista la sección 12 de la spec y las cifras de las tareas 3 y 4,
  cada una con su unidad, su denominador y qué quedó fuera. El `BUG` nuevo toma el primer número libre (hoy `BUG-13`).
  Queda pendiente y a la vista: el orden de Inicio, la validación de Kallpa, y que no se probó en ningún iPad real.
- [x] **Paso 2: Correr todos los pasos de `.github/workflows/ci.yml`.** Los dos trabajos son independientes y pueden ir
  a la vez. En `web/`: `npm audit --omit=dev --audit-level=moderate`, `npm run lint`, `npm run typecheck`,
  `npm run test:run`, `npm run build`, `npm run test:smoke`, con las dos variables de relleno del workflow. En
  `mobile/`: los cuatro `cmp` de copias compartidas, `npm audit`, `npm run lint`, `npm run test:run`, `npm run build`.
  → todos con código 0. `npm ci` se omite porque no cambian dependencias, y se dice en el reporte. *(Al final entró una: se corrió
  `npm ci --dry-run` en `mobile/`. Los de `web/` pasaron antes y `web/` no cambió desde entonces.)*
- [ ] **Paso 3: Entregar el commit de documentos**

```powershell
git add ESTADO-DEL-PROYECTO.md docs/superpowers/specs/2026-12-22-tablero-vertical-telefonos-design.md docs/superpowers/plans/2026-12-22-tablero-vertical-telefonos.md
```

```powershell
git commit -m 'docs(dec-14): cierre del tablero vertical en telefonos'
```

- [ ] **Paso 4: Entregar los comandos de push y PR** hacia `develop`. El cuerpo del PR dice que falta la validación de
  Kallpa y no lleva atribución. Mergear a `develop` no reparte nada: el APK de release se hace aparte.
