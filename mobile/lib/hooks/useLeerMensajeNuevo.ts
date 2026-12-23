import { useEffect, useRef } from 'react';

/** Último mensaje ya visto. `undefined`: todavía no se sabe qué había; `null`: no había ninguno. */
export type Marca = string | null | undefined;

export function decidirLectura(marca: Marca, historialListo: boolean, ultimoId: string | null): { marca: Marca; leer: boolean } {
    if (!historialListo) return { marca: undefined, leer: false };
    return { marca: ultimoId, leer: marca !== undefined && ultimoId !== null && ultimoId !== marca };
}

/**
 * Lee en voz alta los mensajes que llegan con la conversación abierta, y no el historial.
 * Hace falta saber si el historial ya cargó: sin eso, el primer mensaje de una conversación nueva
 * se confunde con historial y no se oye (BUG-15).
 */
export function useLeerMensajeNuevo(
    ultimo: { id: string; content: string } | null,
    historialListo: boolean,
    speak: (texto: string) => void,
) {
    const marcaRef = useRef<Marca>(undefined);
    useEffect(() => {
        const { marca, leer } = decidirLectura(marcaRef.current, historialListo, ultimo?.id ?? null);
        marcaRef.current = marca;
        if (leer && ultimo) speak(ultimo.content);
    }, [ultimo, historialListo, speak]);
}
