import { afterEach, describe, expect, it, vi } from 'vitest';

// 103 mensajes, del 1 al 103, en una base de mentira que respeta `order` y `limit`.
const filas = vi.hoisted(() => Array.from({ length: 103 }, (_, i) => ({
    id: `m${i + 1}`, content: String(i + 1), pictograms: [], sender_id: 'otro', receiver_id: 'yo', group_id: 'g1',
    created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
})));
vi.mock('@/lib/supabase/client', () => {
    const consulta = () => {
        const r = [...filas];
        const q = {
            select: () => q, or: () => q, eq: () => q,
            order: (_: string, { ascending }: { ascending: boolean }) => {
                r.sort((a, b) => a.created_at.localeCompare(b.created_at) * (ascending ? 1 : -1));
                return q;
            },
            limit: async (n: number) => ({ data: r.slice(0, n), error: null }),
        };
        return q;
    };
    const canal = { on: () => canal, subscribe: () => canal };
    return { getSupabase: () => ({ from: consulta, channel: () => canal, removeChannel: () => {} }) };
});

import { useChatStore } from '@/lib/store/useChatStore';
import { useGroupStore } from '@/lib/store/useGroupStore';

afterEach(() => { vi.useRealTimers(); });

// BUG-18: con más de 100 mensajes se traían los 100 más viejos y los nuevos no se veían.
const esperado = Array.from({ length: 100 }, (_, i) => String(i + 4));

describe('una conversación con más de 100 mensajes muestra los últimos, de viejo a nuevo', () => {
    it('en el chat 1 a 1', async () => {
        await useChatStore.getState().loadMessages('otro', 'yo');
        expect(useChatStore.getState().messages.map((m) => m.content)).toEqual(esperado);
    });

    it('al abrir un grupo', async () => {
        await useGroupStore.getState().loadGroupMessages('g1');
        expect(useGroupStore.getState().groupMessages.map((m) => m.content)).toEqual(esperado);
    });

    it('en la recarga periódica del grupo', async () => {
        vi.useFakeTimers();
        useGroupStore.setState({ currentGroupId: 'g1', groupMessages: [] });
        useGroupStore.getState().subscribeToGroup('g1', 'yo');
        await vi.advanceTimersByTimeAsync(5000);
        expect(useGroupStore.getState().groupMessages.map((m) => m.content)).toEqual(esperado);
        useGroupStore.getState().unsubscribeFromGroup();
    });
});
