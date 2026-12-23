import { describe, expect, it } from 'vitest';

import { decidirLectura, type Marca } from '@/lib/hooks/useLeerMensajeNuevo';

// BUG-15: el primer mensaje de una conversación nueva se veía y no se oía.
/** Pasa una secuencia de estados [historial listo, id del último recibido] y devuelve lo que se lee. */
const leidos = (estados: [boolean, string | null][]) => {
    let marca: Marca = undefined;
    const salida: string[] = [];
    for (const [listo, id] of estados) {
        const r = decidirLectura(marca, listo, id);
        marca = r.marca;
        if (r.leer && id) salida.push(id);
    }
    return salida;
};

describe('decidirLectura', () => {
    it('lee el primer mensaje de una conversación sin historial', () => {
        expect(leidos([[false, null], [true, null], [true, 'a']])).toEqual(['a']);
    });

    it('no lee el historial al abrir, y sí lo que llega después', () => {
        expect(leidos([[false, null], [true, 'viejo'], [true, 'nuevo']])).toEqual(['nuevo']);
    });

    it('no repite el mismo mensaje cuando la lista se vuelve a cargar', () => {
        expect(leidos([[true, null], [true, 'a'], [true, 'a'], [true, 'b'], [true, 'b']])).toEqual(['a', 'b']);
    });

    it('al reabrir la conversación, lo que llegó mientras estaba cerrada es historial', () => {
        expect(leidos([[true, 'a'], [false, null], [true, 'b'], [true, 'c']])).toEqual(['c']);
    });
});
