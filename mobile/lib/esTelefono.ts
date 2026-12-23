/**
 * DEC-14: en teléfonos el tablero va en vertical; en tablets, el horizontal validado con Kallpa.
 * Se mide la pantalla y no la ventana, para que no cambie al girar ni al abrir el teclado.
 * 600 px es el corte habitual de Android entre teléfono y tablet (sw600dp).
 */
export function esTelefono(pantalla: { width: number; height: number } = window.screen): boolean {
    return Math.min(pantalla.width, pantalla.height) < 600;
}

/**
 * ¿Hay que mostrar «Gira tu dispositivo»? En teléfono manda la orientación que informa el sistema:
 * con el teclado abierto, un teléfono bajo tiene la ventana más ancha que alta sin estar apaisado.
 */
export function hayQueGirar(
    telefono: boolean,
    ventana: { ancho: number; alto: number },
    orientacion?: string,
): boolean {
    if (!telefono) return ventana.alto > ventana.ancho;
    return orientacion ? orientacion.startsWith('landscape') : ventana.ancho > ventana.alto;
}
