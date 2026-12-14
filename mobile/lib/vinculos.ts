/**
 * lib/vinculos.ts — DEC-18: contactos y grupos nacen de un código de un solo uso.
 *
 * Una cuenta (cuidador o institución) genera el código; otra lo ingresa. La base hace todo el
 * control (supabase/migrations/20261214120000_dec18_vinculos_por_codigo.sql): aquí sólo se llama
 * y se traduce el error a un texto fijo. Las funciones relanzan el error tal cual; el texto que ve
 * el usuario lo pone mensajeDeVinculo, nunca e.message.
 */

import { getSupabase } from '@/lib/supabase/client';

export type Vinculo =
    | { kind: 'contact'; contact_id: string; display_name: string }
    | { kind: 'group'; group_id: string; name: string };

export function normalizarCodigo(input: string): string {
    return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function formatearCodigo(code: string): string {
    return `${code.slice(0, 5)}-${code.slice(5)}`;
}

/** Igual que la base (create_invite_codes, create_group): sólo cuidador e institución. */
export function puedeGenerar(userType: string | null | undefined): boolean {
    return userType === 'companion' || userType === 'institution';
}

export function mensajeDeVinculo(e: unknown): string {
    const code = (e as { code?: unknown } | null)?.code;
    if (code === 'P0002') return 'Ese código no sirve: puede estar mal escrito, vencido o ya usado.';
    if (code === '42501') return 'Esta cuenta no puede generar códigos.';
    return 'No se pudo completar. Inténtalo de nuevo.';
}

export async function generarCodigos(groupId?: string, cantidad = 1): Promise<{ code: string; expires_at: string }[]> {
    const { data, error } = await getSupabase().rpc('create_invite_codes', { p_group_id: groupId ?? null, p_count: cantidad });
    if (error) throw error;
    return data as { code: string; expires_at: string }[];
}

export async function canjearCodigo(input: string): Promise<Vinculo> {
    const { data, error } = await getSupabase().rpc('redeem_invite_code', { p_code: normalizarCodigo(input) });
    if (error) throw error;
    return data as Vinculo;
}

export async function anularCodigo(code: string): Promise<void> {
    const { error } = await getSupabase().rpc('revoke_invite_code', { p_code: code });
    if (error) throw error;
}
