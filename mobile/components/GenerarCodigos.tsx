'use client';

/**
 * DEC-18: generar códigos de vínculo. Sin groupId, código de contacto (cuidador o institución);
 * con groupId, códigos para entrar a ese grupo (sólo su creador). Una institución pide varios de
 * una vez (conCantidad), uno por alumno. Cada código sirve una vez y vence a los 7 días.
 */

import { useEffect, useState } from 'react';
import { Loader2, Trash2, X } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { useProfileStore } from '@/lib/store/useProfileStore';
import { IngresarCodigo } from '@/components/IngresarCodigo';
import { anularCodigo, formatearCodigo, generarCodigos, mensajeDeVinculo, puedeGenerar } from '@/lib/vinculos';

type Codigo = { code: string; expires_at: string };

export function GenerarCodigos({ groupId, conCantidad }: { groupId?: string; conCantidad: boolean }) {
    const [codigos, setCodigos] = useState<Codigo[]>([]);
    const [cantidad, setCantidad] = useState(1);
    const [ocupado, setOcupado] = useState(false);
    const [error, setError] = useState('');
    const [version, setVersion] = useState(0);

    // Los códigos vivos propios; la RLS de invite_codes sólo deja ver los que uno creó.
    useEffect(() => {
        let q = getSupabase().from('invite_codes').select('code, expires_at')
            .is('used_at', null).gt('expires_at', new Date().toISOString())
            .order('created_at', { ascending: false });
        q = groupId ? q.eq('group_id', groupId) : q.is('group_id', null);
        q.then(({ data, error: e }) => {
            if (e) { console.error('[vinculos] listar:', e.code); setError(mensajeDeVinculo(e)); return; }
            setCodigos((data ?? []) as Codigo[]);
        });
    }, [groupId, version]);

    async function accion(fn: () => Promise<unknown>) {
        setOcupado(true); setError('');
        try {
            await fn();
            setVersion((v) => v + 1);
        } catch (e) {
            console.error('[vinculos] generar/anular:', (e as { code?: unknown } | null)?.code);
            setError(mensajeDeVinculo(e));
        } finally {
            setOcupado(false);
        }
    }

    return (
        <div className="flex flex-col gap-3">
            <p className="text-xs text-gray-500">
                {groupId
                    ? 'Cada código deja entrar a una persona a este grupo. Se usa una sola vez y vence en 7 días.'
                    : 'Dale este código a quien quieras agregar como contacto. Se usa una sola vez y vence en 7 días.'}
            </p>
            <div className="flex gap-2">
                {conCantidad && (
                    <input
                        type="number" min={1} max={50} value={cantidad}
                        onChange={(e) => setCantidad(Math.min(50, Math.max(1, Number(e.target.value) || 1)))}
                        aria-label="Cantidad de códigos"
                        className="w-20 h-11 border border-[#FFD5BF] rounded-xl px-3 text-sm outline-none focus:border-[#FF8844]"
                    />
                )}
                <button
                    onClick={() => accion(() => generarCodigos(groupId, conCantidad ? cantidad : 1))}
                    disabled={ocupado}
                    className="flex-1 h-11 rounded-xl text-white text-sm font-bold bg-[#FF8844] disabled:opacity-50 flex items-center justify-center"
                >
                    {ocupado ? <Loader2 size={16} className="animate-spin" /> : 'Generar código'}
                </button>
            </div>
            {error && <p className="text-sm text-red-500 font-medium">{error}</p>}
            {codigos.length > 0 && (
                <ul className="flex flex-col divide-y divide-[#FFF0E8] border border-[#FFE2D0] rounded-xl">
                    {codigos.map((c) => (
                        <li key={c.code} className="flex items-center gap-3 px-3 py-2">
                            <span className="flex-1 font-mono text-base font-bold tracking-widest select-all">{formatearCodigo(c.code)}</span>
                            <span className="text-[10px] text-gray-400">
                                vence {new Date(c.expires_at).toLocaleDateString('es')}
                            </span>
                            <button
                                onClick={() => accion(() => anularCodigo(c.code))}
                                disabled={ocupado}
                                title="Anular"
                                className="w-8 h-8 flex items-center justify-center rounded-full text-gray-300 hover:text-red-400"
                            >
                                <Trash2 size={14} />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

/**
 * «Agregar contacto» (DEC-18). Cuidador e institución dan un código Y pueden ingresar uno: es su
 * único lugar para canjear, porque AppShell los saca de /settings. La persona sólo ingresa.
 */
export function AgregarContactoModal({ onClose }: { onClose: () => void }) {
    const userType = useProfileStore((s) => s.profile?.user_type);
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-3xl p-6 w-full max-w-[420px] flex flex-col gap-4 shadow-2xl">
                <div className="flex items-center justify-between">
                    <h2 className="text-xl font-black text-[#C85F27]">Agregar contacto</h2>
                    <button onClick={onClose} aria-label="Cerrar"
                        className="w-8 h-8 flex items-center justify-center rounded-full text-gray-400 hover:bg-gray-100">
                        <X size={18} />
                    </button>
                </div>
                {puedeGenerar(userType) && (
                    <>
                        <h3 className="text-sm font-bold text-gray-700">Dar un código</h3>
                        <GenerarCodigos conCantidad={false} />
                        <h3 className="text-sm font-bold text-gray-700 pt-2 border-t border-[#FFE2D0]">Tengo un código</h3>
                    </>
                )}
                <div className="-mx-5"><IngresarCodigo /></div>
            </div>
        </div>
    );
}
