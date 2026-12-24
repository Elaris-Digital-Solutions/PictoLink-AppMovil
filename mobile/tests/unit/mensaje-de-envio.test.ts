import { describe, expect, it } from 'vitest';
import { mensajeDeEnvio } from '@/lib/store/useChatStore';

// SEC-18: el usuario nunca ve el error crudo de PostgREST, y el rechazo por RLS (sin vínculo,
// DEC-18) se explica distinto de una falla real.
describe('mensajeDeEnvio', () => {
    const crudo = 'new row violates row-level security policy for table "messages"';

    it('42501 (sin vínculo) explica qué hacer y no filtra el error', () => {
        const m = mensajeDeEnvio({ code: '42501', message: crudo });
        expect(m).toBe('No están vinculados o la cuenta ya no existe. Para vincularse, pídele un código a esta persona o a su familia.');
    });

    it('cualquier otra falla da el genérico, nunca e.message', () => {
        for (const e of [{ code: '08006', message: crudo }, new Error(crudo), null, undefined, 'x']) {
            const m = mensajeDeEnvio(e);
            expect(m).toBe('No se pudo enviar el mensaje. Inténtalo de nuevo.');
        }
    });
});
