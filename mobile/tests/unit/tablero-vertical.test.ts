import { describe, expect, it } from 'vitest';

import { AAC_PAGES, type GridCell } from '@/data/aac-grid-layout';
import { categoriaVertical, INICIO, type CategoriaVertical } from '@/data/tablero-vertical';

// Lo esperado se calcula acá desde el tablero original, sin usar los ayudantes del código:
// si la regla pierde o repite una palabra, tiene que notarse.
const P = AAC_PAGES as Record<string, GridCell[]>;
const conTexto = (id: string) => P[id].filter((c) => c.label);
const esMas = (c: GridCell) => c.type === 'navigation' && c.action === 'navigate' && c.label.startsWith('Más');
const paginasDe = (id: string) => [id, ...conTexto(id).filter(esMas).map((c) => c.folderTarget!)];
const esperadas = (id: string) =>
    paginasDe(id)
        .flatMap(conTexto)
        .filter((c) => !esMas(c) && c.action !== 'back');
const todas = (c: CategoriaVertical) => [...c.palabras.flat(), ...c.carpetas.flat()];

// Recorre desde Inicio entrando sólo por las carpetas que el vertical muestra.
const alcanzables = () => {
    const vistas = new Set(['root']);
    for (const id of vistas) for (const c of categoriaVertical(id).carpetas.flat()) vistas.add(c.folderTarget!);
    return [...vistas];
};

describe('tablero vertical (DEC-14)', () => {
    it('desde Inicio se llega a 124 categorías, que cubren las 179 páginas', () => {
        const ids = alcanzables();
        expect(ids).toHaveLength(124);
        const cubiertas = new Set(ids.flatMap(paginasDe));
        expect(Object.keys(P).filter((id) => !cubiertas.has(id))).toEqual(['noticias']);
    });

    it('cada celda del original aparece exactamente una vez en su categoría', () => {
        for (const id of alcanzables()) {
            const salida = todas(categoriaVertical(id));
            expect(salida, id).toHaveLength(esperadas(id).length);
            expect(new Set(salida), id).toEqual(new Set(esperadas(id)));
        }
    });

    it('respeta los tamaños de pantalla', () => {
        for (const id of alcanzables()) {
            const { palabras, carpetas, carpetasALaVista } = categoriaVertical(id);
            const total = carpetas.flat().length;
            for (const p of palabras) expect(p.length, id).toBeLessThanOrEqual(total ? 20 : 24);
            for (const p of carpetas) expect(p.length, id).toBeLessThanOrEqual(24);
            expect(carpetasALaVista, id).toHaveLength(total > 4 ? 3 : total);
        }
    });

    it('Inicio: 31 palabras en el orden escrito a mano y 24 carpetas en una pantalla', () => {
        const { palabras, carpetas, carpetasALaVista } = categoriaVertical('root');
        expect(palabras.map((p) => p.length)).toEqual([20, 11]);
        expect(palabras[0].slice(0, 4).map((c) => c.label)).toEqual(['yo', 'querer', 'ir', 'no']);
        expect(carpetas.map((p) => p.length)).toEqual([24]);
        expect(carpetasALaVista.map((c) => c.label)).toEqual(['Personas', 'Comida', 'Ayuda']);
    });

    it('en cada carpeta van primero sus palabras propias y al final las repetidas de Inicio', () => {
        const deInicio = new Set(conTexto('root').filter((c) => !c.folderTarget).map((c) => c.label.toLowerCase()));
        for (const id of alcanzables().filter((x) => x !== 'root')) {
            const repetida = categoriaVertical(id).palabras.flat().map((c) => deInicio.has(c.label.toLowerCase()));
            expect(repetida, id).toEqual([...repetida].sort((a, b) => Number(a) - Number(b)));
        }
        // Frutas: antes, 5 propias de 24 en la primera pantalla.
        const frutas = categoriaVertical('frutas').palabras[0];
        expect(frutas.filter((c) => !deInicio.has(c.label.toLowerCase()))).toHaveLength(24);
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
});
