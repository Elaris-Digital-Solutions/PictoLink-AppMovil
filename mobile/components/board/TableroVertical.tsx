'use client';

import { memo, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Folder } from 'lucide-react';
import { useSpeech } from '@/lib/hooks/useSpeech';
import { AACButton } from './AACButton';
import { useBoardStore } from '@/lib/store/useBoardStore';
import type { GridCell } from '@/data/aac-grid-layout';
import { categoriaVertical } from '@/data/tablero-vertical';
import type { PictoNode } from '@/types';
import { trackEvent } from '@/lib/analytics';

// Tablero para teléfonos (DEC-14). El horizontal, validado con Kallpa, es AACBoard y no se toca.
//
// ponytail: el título, los colores de la frase y lo que pasa al tocar una celda están copiados de
// AACBoard.tsx para no cambiarle ni una línea. Si se corrige uno, corregir el otro. Se unifican
// cuando se pueda tocar AACBoard.

const COLUMNAS = 4;
const FILAS_DE_PALABRAS = 5;
const CELDAS = 24;

const formatPageLabel = (pageId: string): string =>
    pageId.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const TYPE_HEX_COLORS: Record<string, string> = {
    pronoun:     '#F97316',
    verb:        '#EC4899',
    noun:        '#EAB308',
    adjective:   '#3B82F6',
    adverb:      '#3B82F6',
    preposition: '#22C55E',
    folder:      '#6B7280',
    navigation:  '#9CA3AF',
    phrase:      '#6B7280',
};

interface Posicion {
    pantalla: number;
    listaAbierta: boolean;
}

const PRINCIPIO: Posicion = { pantalla: 0, listaAbierta: false };

interface TableroVerticalProps {
    onWordAdd?: (node: PictoNode) => void;
    onNavigate?: (target: string) => void;
}

export const TableroVertical = memo(function TableroVertical({ onWordAdd, onNavigate }: TableroVerticalProps) {
    const categoryPath = useBoardStore((s) => s.categoryPath);

    useEffect(() => {
        trackEvent('aacboard_opened');
    }, []);

    const { speak } = useSpeech();
    const enterFolder = useBoardStore((s) => s.enterFolder);
    const goBack = useBoardStore((s) => s.goBack);

    const enInicio = categoryPath.length === 0;
    const pageId = enInicio ? 'root' : categoryPath[categoryPath.length - 1];
    const { palabras, carpetas, carpetasALaVista } = categoriaVertical(pageId);
    const soloCarpetas = palabras.length === 0;

    // Una posición por categoría abierta: entrar en una carpeta empieza en la primera pantalla, y
    // volver deja a la persona donde estaba, incluida la lista «Más carpetas». Al salir se olvida.
    const [posiciones, setPosiciones] = useState<Record<string, Posicion>>({});
    const clave = categoryPath.join('/');
    const { pantalla, listaAbierta } = posiciones[clave] ?? PRINCIPIO;
    const mover = (posicion: Posicion) => setPosiciones((p) => ({ ...p, [clave]: posicion }));
    const setPantalla = (n: number) => mover({ pantalla: n, listaAbierta });
    const viendoCarpetas = listaAbierta || soloCarpetas;

    const salir = () => {
        mover(PRINCIPIO);
        goBack();
    };

    // En Inicio no hay adónde volver, pero la lista de carpetas igual tiene que poder cerrarse.
    const volver = listaAbierta ? () => mover(PRINCIPIO) : enInicio ? null : salir;

    const tocar = (cell: GridCell) => {
        if (cell.folderTarget) {
            enterFolder(cell.folderTarget);
            onNavigate?.(cell.folderTarget);
            return;
        }
        speak(cell.label);
        trackEvent('aacboard_pictogram_used', { pictogram_id: cell.pictogramId ?? cell.id });
        onWordAdd?.({
            id: cell.id,
            label: cell.label,
            arasaacId: cell.pictogramId,
            color: TYPE_HEX_COLORS[cell.type] ?? '#6B7280',
        });
    };

    const pantallas = viendoCarpetas ? carpetas : palabras;
    const celdas = pantallas[pantalla] ?? [];
    const conFilaDeCarpetas = !viendoCarpetas && carpetasALaVista.length > 0;
    const inicioFilaDeCarpetas = COLUMNAS * FILAS_DE_PALABRAS;
    const hayMasCarpetas = carpetas.flat().length > carpetasALaVista.length;

    // Las 24 posiciones se dibujan siempre, llenas o vacías, para que nada cambie de lugar.
    const celdaEn = (i: number): GridCell | undefined =>
        conFilaDeCarpetas && i >= inicioFilaDeCarpetas ? carpetasALaVista[i - inicioFilaDeCarpetas] : celdas[i];

    return (
        <div className="w-full h-full flex flex-col select-none overflow-hidden">
            {/* 48 px y no los 36 de AACBoard: acá es la única salida, sin celda «Atrás» en la grilla. */}
            <div className="flex-shrink-0 flex items-center h-12 bg-black">
                {volver ? (
                    <button
                        onClick={volver}
                        className="flex items-center justify-center w-16 h-12 text-white active:opacity-60 flex-shrink-0"
                        aria-label="Volver"
                    >
                        <ChevronLeft size={30} strokeWidth={3} />
                    </button>
                ) : (
                    <div className="w-16 flex-shrink-0" />
                )}
                <span className="flex-1 text-center text-white text-sm font-bold tracking-wide uppercase truncate pr-16">
                    {listaAbierta ? 'Carpetas' : enInicio ? 'Inicio' : formatPageLabel(pageId)}
                </span>
            </div>

            <div className="flex-1 min-h-0 p-1 bg-black/5">
                <div
                    className="grid grid-cols-4 gap-1 w-full h-full"
                    style={{ gridTemplateRows: 'repeat(6, minmax(0, 1fr)) 48px' }}
                >
                    {Array.from({ length: CELDAS }, (_, i) => {
                        const cell = celdaEn(i);
                        const key = `${clave}|${viendoCarpetas ? 'c' : 'p'}${pantalla}-${i}`;
                        if (cell) {
                            return (
                                <AACButton
                                    key={key}
                                    cell={cell}
                                    onClick={tocar}
                                    className="min-w-0 min-h-0 transition-transform active:scale-95 [&_button>div]:p-0"
                                />
                            );
                        }
                        if (conFilaDeCarpetas && hayMasCarpetas && i === CELDAS - 1) {
                            return (
                                <button
                                    key={key}
                                    onClick={() => mover({ pantalla: 0, listaAbierta: true })}
                                    className="flex flex-col items-center justify-center gap-0.5 min-w-0 min-h-0 bg-gray-100 border-2 border-gray-800 rounded-lg active:scale-95 transition-transform"
                                >
                                    <Folder size={24} className="text-gray-700" aria-hidden="true" />
                                    <span className="text-[10px] font-black uppercase tracking-tight leading-tight text-gray-800">
                                        Más carpetas
                                    </span>
                                </button>
                            );
                        }
                        return <div key={key} className="bg-white/30 rounded-xl border border-dashed border-black/10" />;
                    })}

                    {/* La fila existe siempre; con una sola pantalla queda vacía. */}
                    <div className="col-span-4 flex items-stretch gap-1">
                        {pantallas.length > 1 && (
                            <>
                                <Flecha
                                    etiqueta="Pantalla anterior"
                                    desactivada={pantalla === 0}
                                    onClick={() => setPantalla(pantalla - 1)}
                                >
                                    <ChevronLeft size={30} strokeWidth={3} />
                                </Flecha>
                                <span className="flex-1 flex items-center justify-center text-base font-black text-gray-800">
                                    {pantalla + 1} / {pantallas.length}
                                </span>
                                <Flecha
                                    etiqueta="Pantalla siguiente"
                                    desactivada={pantalla === pantallas.length - 1}
                                    onClick={() => setPantalla(pantalla + 1)}
                                >
                                    <ChevronRight size={30} strokeWidth={3} />
                                </Flecha>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
});

function Flecha({ etiqueta, desactivada, onClick, children }: {
    etiqueta: string;
    desactivada: boolean;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (
        <button
            onClick={onClick}
            disabled={desactivada}
            aria-label={etiqueta}
            className="flex-1 flex items-center justify-center rounded-xl bg-[#FF8844] text-white active:bg-[#E56F2C] disabled:opacity-30"
        >
            {children}
        </button>
    );
}
