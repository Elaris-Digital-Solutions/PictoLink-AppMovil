/**
 * Tablero vertical para teléfonos (DEC-14, parte 3).
 *
 * Lee el tablero horizontal, que está validado con Kallpa, y nunca lo modifica: devuelve las mismas
 * celdas, repartidas en pantallas de 4 columnas. Sólo Inicio se ordena a mano.
 * Diseño: docs/superpowers/specs/2026-12-22-tablero-vertical-telefonos-design.md
 */
import { AAC_PAGES, type GridCell } from '@/data/aac-grid-layout';

const POR_PANTALLA = 24; // 4 columnas × 6 filas
const PALABRAS_CON_CARPETAS = 20; // la sexta fila queda para las carpetas
const CARPETAS_EN_LA_FILA = 4;

/** Orden de Inicio. Para cambiarlo alcanza con mover ids; el test avisa si falta o se repite uno. */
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

export interface CategoriaVertical {
    /** Pantallas de palabras; vacío si la categoría sólo tiene carpetas. */
    palabras: GridCell[][];
    /** Las que se ven debajo de las palabras: todas si son 4 o menos; si no, 3 y «Más carpetas». */
    carpetasALaVista: GridCell[];
    /** Todas las carpetas, en pantallas. */
    carpetas: GridCell[][];
}

const PAGINAS = AAC_PAGES as Record<string, GridCell[] | undefined>;

const celdasDe = (pageId: string): GridCell[] =>
    (PAGINAS[pageId] ?? []).filter((c) => c.label).sort((a, b) => a.pos - b.pos);

/** «Más», «Más...», «Másd»: la celda que lleva a la continuación de la misma página. */
const esMas = (c: GridCell): boolean =>
    c.type === 'navigation' && c.action === 'navigate' && c.label.startsWith('Más');

const enPantallas = (celdas: GridCell[], tamano: number): GridCell[][] => {
    const pantallas: GridCell[][] = [];
    for (let i = 0; i < celdas.length; i += tamano) pantallas.push(celdas.slice(i, i + tamano));
    return pantallas;
};

/** Las que no están en `orden` van al final: una palabra nueva se ve mal ubicada, nunca se pierde. */
const segun = (orden: string[], celdas: GridCell[]): GridCell[] => {
    const lugar = (c: GridCell) => {
        const i = orden.indexOf(c.id);
        return i === -1 ? orden.length : i;
    };
    return [...celdas].sort((a, b) => lugar(a) - lugar(b));
};

const etiqueta = (c: GridCell): string => c.label.toLowerCase();

const DE_INICIO = new Set(celdasDe('root').filter((c) => !c.folderTarget).map(etiqueta));

/**
 * El original repite las palabras de Inicio (yo, querer, no…) dentro de muchas carpetas. Acá
 * llenarían la primera pantalla, así que van al final. Decidido por Alejandro el 2026-12-22.
 */
const propiasPrimero = (palabras: GridCell[]): GridCell[] => [
    ...palabras.filter((c) => !DE_INICIO.has(etiqueta(c))),
    ...palabras.filter((c) => DE_INICIO.has(etiqueta(c))),
];

export function categoriaVertical(pageId: string): CategoriaVertical {
    const pagina = celdasDe(pageId);
    const mas = pagina.find(esMas)?.folderTarget;
    const celdas = [...pagina, ...(mas ? celdasDe(mas) : [])].filter((c) => !esMas(c) && c.action !== 'back');

    // Decide el destino y no el tipo: los números del 0 al 8 son `folder` pero no abren nada.
    const carpetas = celdas.filter((c) => c.folderTarget);
    const palabras = celdas.filter((c) => !c.folderTarget);
    const enInicio = pageId === 'root';

    return {
        palabras: enPantallas(
            enInicio ? segun(INICIO.palabras, palabras) : propiasPrimero(palabras),
            carpetas.length > 0 ? PALABRAS_CON_CARPETAS : POR_PANTALLA,
        ),
        carpetasALaVista: (enInicio ? segun(INICIO.carpetasALaVista, carpetas) : carpetas).slice(
            0,
            carpetas.length > CARPETAS_EN_LA_FILA ? CARPETAS_EN_LA_FILA - 1 : CARPETAS_EN_LA_FILA,
        ),
        carpetas: enPantallas(carpetas, POR_PANTALLA),
    };
}
