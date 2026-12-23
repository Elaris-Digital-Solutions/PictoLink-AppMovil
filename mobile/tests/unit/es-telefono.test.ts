import { describe, expect, it } from 'vitest';

import { esTelefono, hayQueGirar } from '@/lib/esTelefono';

describe('esTelefono', () => {
    it.each([
        [360, 805, true], [805, 360, true], [412, 915, true], [599, 960, true],
        [600, 960, false], [768, 1024, false], [1024, 768, false], [810, 1080, false],
    ])('%i×%i → teléfono: %s', (width, height, esperado) => {
        expect(esTelefono({ width, height })).toBe(esperado);
    });
});

describe('hayQueGirar', () => {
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
});
