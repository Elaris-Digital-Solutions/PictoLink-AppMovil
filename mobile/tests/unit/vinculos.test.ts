import { describe, expect, it } from 'vitest';
import { formatearCodigo, mensajeDeVinculo, normalizarCodigo, puedeGenerar } from '@/lib/vinculos';

// DEC-18: el código se escribe a mano en el teléfono de la persona, y el error nunca es el crudo.
describe('códigos de vínculo', () => {
    const crudo = 'new row violates row-level security policy for table "invite_codes"';

    it('normaliza minúsculas, espacios y guiones', () => {
        expect(normalizarCodigo(' abcde-fghjk ')).toBe('ABCDEFGHJK');
    });

    it('formatea en dos bloques de cinco', () => {
        expect(formatearCodigo('ABCDEFGHJK')).toBe('ABCDE-FGHJK');
    });

    it('código inválido, usado o vencido: un solo mensaje que no dice cuál', () => {
        expect(mensajeDeVinculo({ code: 'P0002', message: 'codigo invalido' }))
            .toBe('Ese código no sirve: puede estar mal escrito, vencido o ya usado.');
    });

    it('sin permiso: lo dice sin filtrar el error', () => {
        expect(mensajeDeVinculo({ code: '42501', message: crudo })).toBe('Esta cuenta no puede generar códigos.');
    });

    it('cualquier otra falla da el genérico, nunca e.message', () => {
        for (const e of [{ code: '08006', message: crudo }, new Error(crudo), null]) {
            expect(mensajeDeVinculo(e)).toBe('No se pudo completar. Inténtalo de nuevo.');
        }
    });

    // Revisión final: los adultos también canjean (unirse a la familia o a la clase), así que
    // «Agregar contacto» les muestra generar Y ingresar; la persona sólo ingresa.
    it('generan códigos sólo cuidador e institución', () => {
        expect(puedeGenerar('companion')).toBe(true);
        expect(puedeGenerar('institution')).toBe(true);
        expect(puedeGenerar('communicator')).toBe(false);
        expect(puedeGenerar(undefined)).toBe(false);
    });
});
