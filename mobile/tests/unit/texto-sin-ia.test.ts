import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Único doble de la base: el resultado del insert, que cada test decide.
const base = vi.hoisted(() => ({ resultado: { data: null, error: null } as { data: unknown; error: unknown } }));
vi.mock('@/lib/supabase/client', () => ({
    getSupabase: () => ({
        from: () => ({ insert: () => ({ select: () => ({ single: async () => base.resultado }) }) }),
    }),
}));

import { pictosDeTexto } from '@/lib/ai/pictos-de-texto';
import { useGroupStore } from '@/lib/store/useGroupStore';

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const responde = (status: number, cuerpo: unknown) =>
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(cuerpo), { status })));

// BUG-12: con el HF Space caído, ningún adulto podía mandar texto.
describe('pictosDeTexto', () => {
    it('convierte la respuesta del Space en pictogramas del chat', async () => {
        responde(200, { pictograms: [{ id: 6456, labels: { es: 'comer' }, image_urls: {} }, { id: 7, labels: {}, image_urls: {} }] });
        expect(await pictosDeTexto('comer')).toEqual([
            { id: '6456', label: 'comer', arasaacId: 6456, color: '#FFF0E8' },
            { id: '7', label: '?', arasaacId: 7, color: '#FFF0E8' },
        ]);
    });

    it('con el Space en 503 devuelve una lista vacía, para que el texto salga igual', async () => {
        responde(503, { detail: 'Your space is in error' });
        expect(await pictosDeTexto('hola')).toEqual([]);
    });

    it('sin red devuelve una lista vacía', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
        expect(await pictosDeTexto('hola')).toEqual([]);
    });
});

// Si el store se traga el error, la pantalla borra lo escrito como si se hubiera enviado.
describe('sendGroupMessage', () => {
    it('si el guardado falla, rechaza con el texto genérico y no con el error de la base', async () => {
        base.resultado = { data: null, error: { code: '42501', message: 'violates row-level security policy for table "group_messages"' } };
        await expect(useGroupStore.getState().sendGroupMessage([], 'hola', 'p1', 'Ana', 'g1'))
            .rejects.toThrow(/^No se pudo enviar el mensaje\. Inténtalo de nuevo\.$/);
    });

    it('un mensaje sin pictogramas se guarda y queda en el hilo', async () => {
        responde(200, {});
        base.resultado = { data: { id: 'm1', group_id: 'g1', sender_id: 'p1', content: 'hola', pictograms: [], created_at: 'x' }, error: null };
        await useGroupStore.getState().sendGroupMessage([], 'hola', 'p1', 'Ana', 'g1');
        expect(useGroupStore.getState().groupMessages.map(m => m.content)).toEqual(['hola']);
    });
});
