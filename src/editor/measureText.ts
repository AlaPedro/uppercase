/** Tamanho da cifra em relação à letra. */
export const CHORD_SIZE = 0.82;

const REFERENCE_SIZE = 100;
let context: CanvasRenderingContext2D | null = null;

/**
 * Largura do texto em "em" (vezes o tamanho da fonte), sem precisar desenhar.
 * Multiplique pelo tamanho em pixels para ter a largura na tela.
 */
export function textWidth(text: string, fontFamily: string, weight = 400) {
  context ??= document.createElement("canvas").getContext("2d");
  if (!context) return 0;
  context.font = `${weight} ${REFERENCE_SIZE}px ${fontFamily}`;
  return context.measureText(text).width / REFERENCE_SIZE;
}

export const chordWidth = (chord: string, fontFamily: string) =>
  textWidth(chord, fontFamily, 600) * CHORD_SIZE;
