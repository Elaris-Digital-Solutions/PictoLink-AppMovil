# Tablero vertical para teléfonos

**Fecha:** 2026-12-22
**Estado:** aprobado por Alejandro el 2026-12-22 y construido el mismo día. Probado en el HONOR ese día.
Falta la validación de Kallpa.
**Plan:** `docs/superpowers/plans/2026-12-22-tablero-vertical-telefonos.md`
**Resuelve:** la parte (3) de `DEC-14`. **Toca:** `BUG-10`.
**Fuente de verdad del estado del proyecto:** `ESTADO-DEL-PROYECTO.md`. Este documento describe el diseño; si
discrepan sobre qué está hecho, manda el `ESTADO`.

---

## 1. Por qué

La persona que no tiene tablet se comunica con su teléfono, y ahí el tablero no se puede usar: en el HONOR
apaisado la grilla mide 760×51 px para 5 filas.

El tablero horizontal está validado con la Asociación Educativa Kallpa y no se toca. Cambiarlo obligaría a
reaprenderlo. El vertical es una configuración aparte, sólo para teléfonos, con su propia validación.

Según Kallpa, todos los estudiantes tienen tablet propia (iPad con botón de inicio), así que el vertical se
usaría poco. Por eso se elige una solución chica.

## 2. Qué se busca y qué no

**Objetivos**
- Que en un teléfono en vertical se vean y se puedan tocar los pictogramas.
- Que estén las mismas palabras, imágenes, colores y carpetas que en el horizontal.
- Que cada cosa quede siempre en el mismo lugar.

**Fuera de esta tanda**
- Reorganizar carpetas y guardar presets por institución (parte 2 de `DEC-14`).
- Cambios en el esquema, y sacar el layout del bundle (`PERF-3`).
- iOS (`E.6`, `DEC-6`).
- Un ajuste para elegir entre vertical y horizontal.

**Sería un fracaso, aunque funcione**
- Que cambie algo del horizontal.
- Que en una tablet aparezca el vertical.
- Que falte una palabra que el horizontal sí muestra.

## 3. Lo medido (2026-12-22)

En el navegador, con la app de `develop` (`e3f2169`) sin acceso a producción. Control: con el área útil del HONOR
apaisado (768×323) la grilla dio 760×51, igual que en el teléfono el 2026-11-11. El área útil de cada pantalla
descuenta la barra de estado: 20 px en iPad y 37 px en el HONOR. **No se probó en ningún iPad real.**

| Pantalla | Área útil | Celda del horizontal | Etiquetas cortadas, de 4533 |
|---|---|---|---|
| iPad de 9,7" (1024×768) | 1024×748 | 109×92 px | 9 |
| iPad de 10,2" (1080×810) | 1080×790 | 116×100 px | 2 |
| Teléfono vertical (360×805) | 360×768 | 36×96 px | 3355 |

- En el teléfono vertical quedan **352×496 px** para la grilla.
- Contactos y Ajustes no se salen del ancho en vertical.
- El tablero tiene 180 páginas. Desde Inicio se llega a 179; `noticias` no tiene entrada.

## 4. Formas consideradas

1. **Partir el original en pantallas de 24 celdas, en el mismo orden.** La más barata. La mitad de las páginas
   ocuparía dos pantallas, y en Inicio casi todas las carpetas quedarían en la segunda.
2. **Palabras arriba y carpetas abajo.** Inicio se ordena a mano y el resto sale de una regla. Kallpa valida
   Inicio y la regla, no 180 páginas. **Elegida por Alejandro el 2026-12-22.**
3. **Un tablero nuevo con menos carpetas.** El más cómodo, pero obliga a decidir qué palabras se quitan y a
   validarlo entero.

No se copia la distribución de Proloquo2Go: no se encontró cómo es hoy en un teléfono en vertical, su vocabulario
es de AssistiveWare, y no se encontró permiso para reutilizarlo.

## 5. Cómo se ve

```
┌───────────────────────────┐
│ ←  Ana          Historial │
│ [yo] [querer]       ➤  ⌫  │
│ ‹         INICIO          │
├──────┬──────┬──────┬──────┤
│  yo  │querer│  ir  │  no  │
│  tú  │tener │comer │ más  │
│ eso  │gustar│tomar │ bien │
│ esto │hacer │ayudar│ mal  │
│ algo │poder │parar │ya ter│
├──────┼──────┼──────┼──────┤
│Perso-│Comida│Ayuda │ Más  │
│ nas  │      │      │carpe.│
├──────┴──────┴──────┴──────┤
│  ◀          1 / 2       ▶ │
├───────────────────────────┤
│ Mensajes Contactos Ajustes│
└───────────────────────────┘
```

- 4 columnas y 6 filas, más una fila de 48 px para las flechas. En 360×805, cada celda mide 85×69 px (medido).
- **Cambio respecto del boceto conversado:** las flechas van debajo de las carpetas, no entre palabras y carpetas.
  Así quedan en el mismo lugar en todas las páginas, y las que no tienen carpetas usan la sexta fila para palabras.
- Con una sola pantalla, la fila de flechas queda vacía, para que nada se mueva.
- No se desliza.
- **Cambios que trajo la revisión (2026-12-22):** la barra del título mide 48 px y no 36, porque es la única salida
  de una carpeta. La foto del contacto o del grupo se ve también en el teléfono. La barra de la frase muestra
  siempre la última palabra: entran 3 fichas y la cuarta se oía pero no se veía.

## 6. La regla para todas las páginas

1. **Una página y su continuación («Más») se unen en una sola categoría.** Se recorre con las flechas. Las 179
   páginas quedan en 124 categorías.
2. **Palabras:** las celdas con texto que no abren otra página. **Primero las propias de la carpeta y al final las
   repetidas de Inicio**, cada grupo en el orden del original. Decidido por Alejandro el 2026-12-22: con el orden
   original, 78 de las 121 carpetas con palabras abrían con mayoría de repetidas (Frutas, 5 propias de 24).
3. **Carpetas:** las celdas que abren otra página, salvo «Más» y las de volver. Volver sigue en la barra del título.
4. **Sin carpetas** (91 categorías): 24 palabras por pantalla.
5. **De 1 a 4 carpetas** (23): 20 palabras por pantalla y las carpetas en la sexta fila.
6. **Más de 4 carpetas** (10): las tres primeras y un botón «Más carpetas», que abre todas en pantallas de 24.
   En Inicio son 24, así que entran en una.
7. **Sin palabras** (2 de esas 10): se muestran directamente las carpetas.
8. Al entrar en una categoría se empieza por la primera pantalla. Al volver, se queda donde estaba, también en «Más
   carpetas». Tocar una palabra no cambia de pantalla.

Pantallas de palabras por categoría: 48 tienen una, 38 tienen dos, 28 tienen tres, 9 tienen cuatro y una
(Números) tiene seis.

**Diferencia con el horizontal:** `numeros_2` define 90 celdas y el horizontal muestra 45, así que del 55 al 99 no
aparecen. En el vertical sí aparecerían. El horizontal queda como está.

## 7. Inicio, ordenado a mano

**Borrador para que Alejandro lo corrija con Kallpa.** Criterio: pronombres en la primera columna, verbos en el
medio, lo demás a la derecha. No sale de datos de uso.

| Pantalla 1 | | | |
|---|---|---|---|
| yo | querer | ir | no |
| tú | tener | comer | más |
| eso | gustar | tomar | bien |
| esto | hacer | ayudar | mal |
| algo | poder | parar | ya terminé |

| Pantalla 2 | | | |
|---|---|---|---|
| estar | ser | qué | a |
| dar | venir | dónde | en |
| mirar | con | de | |

**Carpetas a la vista:** Personas, Comida, Ayuda. En «Más carpetas» están las 24, en el orden del original.

Cambiar este orden es editar una lista, sin tocar el resto del código.

## 8. Cómo se construye

| Archivo | Cambio |
|---|---|
| `mobile/data/tablero-vertical.ts` | Nuevo. El orden de Inicio (ids del original) y la función que aplica la regla |
| `mobile/components/board/TableroVertical.tsx` | Nuevo. Dibuja la pantalla y reutiliza `AACButton` |
| `mobile/lib/esTelefono.ts` | Nuevo. Lado menor de la pantalla por debajo de 600 px CSS |
| `mobile/app/chat/page.tsx` | Elige el tablero en el chat 1 a 1 y en el de grupo; foto visible en teléfonos |
| `mobile/components/board/SentenceBar.tsx` | Se desplaza sola a la última palabra. También la usa el horizontal |
| `mobile/components/layout/AppShell.tsx` | Bloquea en vertical en teléfonos y en horizontal en tablets; el aviso de girar pide la orientación que corresponda |

- **No cambian ni una línea:** `aac-grid-layout.ts`, `AACBoard.tsx` y `AACButton.tsx`. Se comprueba con `git diff`.
- **Costo de no tocarlos:** la lógica de tocar una celda (hablar, agregar a la frase, abrir carpeta) queda copiada
  en el vertical, unas 30 líneas. Si se corrige en uno, hay que corregirla en el otro.
- El vertical lee las palabras del original y nunca lo escribe. Una palabra nueva en el original aparece sola en
  el vertical, salvo en Inicio, donde el test avisa que falta ubicarla.
- El límite de 600 px separa el HONOR (360) de los iPad (768 o más).

## 9. Cómo se comprueba

**Tests unitarios**
- Cada palabra y carpeta de las 124 categorías aparece exactamente una vez, comparada con el original.
- Desde Inicio se llega a las mismas 179 páginas.
- La lista de Inicio tiene las 31 palabras y las 24 carpetas, sin faltantes ni repetidas.
- 360×805 es teléfono en las dos orientaciones; 768×1024 no lo es.

**En el navegador**
- Tablet (1024×748): el horizontal da las mismas medidas de la sección 3.
- Teléfono en 360×805, 360×640 y 412×915: tamaño de celda y etiquetas cortadas en todas las pantallas. Las cifras
  van a `BUG-10`.

**En el HONOR, con un APK**
- Abre en vertical y no gira (lo hace el plugin de orientación, `BUG-14`). Se arma una frase, se escucha y se envía, en chat 1 a 1 y en grupo.
- La zona segura y la barra del sistema no tapan las flechas.
- Al cerrar sesión, la pantalla de entrada se ve en vertical. Antes quedaba en horizontal: la
  pantalla seguía al teléfono, porque el bloqueo no funcionaba (`BUG-14`). En la entrada sigue siendo libre a propósito.

## 10. Límites conocidos

- Con menos de unos 644 px de alto útil, las celdas bajan de 48 px (calculado). En 360×640 quedan cerca de 45 px y la
  imagen, en 12 px de mediana (medido antes de agrandar la barra del título). No se adapta en esta tanda.
- 12 categorías repiten 19 palabras entre la página y su «Más» («mango», en Frutas). Vienen así del original.
- El tablero se elige al abrir la app: en un plegable no se adapta hasta reiniciarla.
- Un lector de pantalla no anuncia el cambio de pantalla.
- No hay ninguna tablet Android medida. Las que tengan un lado menor de 600 px verían el vertical.
- Las imágenes nuevas a la vista en «Más carpetas» no están precargadas: sin red, algunas no se ven, igual que hoy
  al abrir la segunda página de Inicio.

## 11. Lo que decide Alejandro

1. **El orden de Inicio y las tres carpetas a la vista** (sección 7). Se puede construir con el borrador.
2. **Quién lo valida en Kallpa.** No frena la construcción. Propuesta: no repartir un APK con el vertical hasta
   tener esa validación.

## 12. Qué se anota en el `ESTADO`

- `DEC-14`: la forma elegida, y que el vertical es para quien no tiene tablet.
- `BUG-10`: midió 95 páginas y 2939 celdas; el tablero tiene 180 páginas. Se agregan las cifras de la sección 3.
- Un `BUG` nuevo: del 55 al 99 no aparecen en el horizontal. También el rótulo «Másd» de Inicio. Corregirlos
  toca el tablero validado, así que lo decide Alejandro.
- `DEC-6`: los estudiantes de Kallpa usan iPad y hoy no tienen cómo abrir PictoLink ahí. El APK es para Android,
  no hay proyecto de iOS y la web en `main` es sólo la página de presentación.
