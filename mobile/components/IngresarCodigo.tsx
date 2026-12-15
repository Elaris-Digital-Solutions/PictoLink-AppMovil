'use client';

/**
 * DEC-18: ingresar un código de vínculo (contacto o grupo). Para toda cuenta; en la de la persona
 * lo usa quien la acompaña, desde su dispositivo. Vive en Ajustes, fuera del tablero.
 */

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useProfileStore } from '@/lib/store/useProfileStore';
import { useContactStore } from '@/lib/store/useContactStore';
import { useGroupStore } from '@/lib/store/useGroupStore';
import { canjearCodigo, mensajeDeVinculo, normalizarCodigo } from '@/lib/vinculos';

export function IngresarCodigo() {
    const profile = useProfileStore((s) => s.profile);
    const loadContacts = useContactStore((s) => s.loadContacts);
    const loadGroups = useGroupStore((s) => s.loadGroups);
    const [codigo, setCodigo] = useState('');
    const [ocupado, setOcupado] = useState(false);
    const [resultado, setResultado] = useState('');
    const [error, setError] = useState('');

    async function canjear() {
        setOcupado(true); setError(''); setResultado('');
        try {
            const v = await canjearCodigo(codigo);
            setResultado(v.kind === 'contact' ? `Quedaste vinculado con ${v.display_name}.` : `Te uniste a ${v.name}.`);
            setCodigo('');
            if (profile?.id) await Promise.all([loadContacts(profile.id), loadGroups(profile.id)]);
        } catch (e) {
            const code = (e as { code?: unknown } | null)?.code;
            // Un código inválido es esperado; lo demás es una falla real.
            if (code !== 'P0002') console.error('[vinculos] canjear:', code);
            setError(mensajeDeVinculo(e));
        } finally {
            setOcupado(false);
        }
    }

    const listo = normalizarCodigo(codigo).length === 10;

    return (
        <div className="px-5 py-4 flex flex-col gap-3">
            <p className="text-xs text-gray-500">
                Escribe el código que te dio un familiar, un profesional o una institución.
            </p>
            <input
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && listo && !ocupado) canjear(); }}
                placeholder="ABCDE-FGHJK"
                autoCapitalize="characters"
                autoComplete="off"
                maxLength={14}
                className="h-12 px-4 border-2 border-[#FFD5BF] rounded-2xl text-lg font-mono tracking-widest uppercase outline-none focus:border-[#FF8844]"
            />
            <button
                onClick={canjear}
                disabled={!listo || ocupado}
                className="h-11 rounded-2xl text-white text-sm font-black bg-[#FF8844] disabled:bg-[#FFD5BF] flex items-center justify-center"
            >
                {ocupado ? <Loader2 size={18} className="animate-spin" /> : 'Vincular'}
            </button>
            {resultado && <p className="text-sm font-bold text-green-700">{resultado}</p>}
            {error && <p className="text-sm font-bold text-red-500">{error}</p>}
        </div>
    );
}
