import type { PictoNode } from '@/types';
import { textToPictos } from './picto-nlp';

/**
 * Pictogramas para un mensaje de texto del chat. Si la conversión falla devuelve `[]`: el mensaje
 * sale igual, sólo con texto (BUG-12). Antes, con el Space caído, no se podía mandar nada.
 *
 * Va aparte de picto-nlp.ts porque el CI exige que ese archivo sea idéntico al de web/.
 */
export async function pictosDeTexto(text: string): Promise<PictoNode[]> {
    try {
        const { pictograms } = await textToPictos(text);
        return pictograms.map((p) => ({ id: p.id.toString(), label: p.labels?.es || '?', arasaacId: p.id, color: '#FFF0E8' }));
    } catch (e) {
        console.error('[pictosDeTexto] se envía sólo el texto:', e);
        return [];
    }
}
