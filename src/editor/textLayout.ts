import type { Text } from "@codemirror/state";
import type { Marks } from "./marks";
import { chordWidth, textWidth } from "./measureText";

const EDITING_SIZE = 18;
const SINGING_SIZE = 26;
/** O menor tamanho que o botão de diminuir oferece. */
const MIN_SIZE = 14;
/**
 * Cantando, a letra encolhe até aqui para a linha não quebrar. É pequeno de
 * propósito: com o zoom do navegador em 300%, 9px aparecem como 27px.
 */
const MIN_FIT_SIZE = 9;
const MAX_SIZE = 200;
const ZOOM_STEP = 1.2;
/** Folga para arredondamentos entre a medida e o desenho. */
const SAFETY = 0.985;
/** O zoom para quando só esta fração das linhas (as mais curtas) ainda cresce. */
const STILL_GROWING = 0.25;

const NOTE_GAP = 16;
const NOTE_PADDING = 16;
const EDITING_NOTES_COLUMN = 240;
/** Largura mínima da folha para as anotações caberem ao lado da letra. */
const MIN_WIDTH_FOR_COLUMN = { editing: 760, singing: 560 };

/** Tamanho em pixels das linhas que não acompanham o resto, pelo número delas. */
export type LineSizes = ReadonlyMap<number, number>;
export const NO_LINE_SIZES: LineSizes = new Map();

export type TextLayout = {
  size: number;
  /** Linhas compridas demais para `size`: cada uma no maior tamanho que cabe. */
  lineSizes: LineSizes;
  noteSize: number;
  /** 0 = sem coluna: a anotação fica em cima da linha. */
  notesColumn: number;
  notesBeside: boolean;
  zoomIn: number | null;
  zoomOut: number | null;
};

/**
 * Pixels inteiros (e o espaço da cifra, par): com frações, as letras embaixo de
 * uma cifra podem ser desenhadas 1px fora do alinhamento.
 */
export const textSizeVariables = (size: number) => ({
  "--text-size": `${size}px`,
  "--line-height": `${Math.round(size * 1.6)}px`,
  "--chord-space": `${2 * Math.round(size * 0.55)}px`,
});

/** O que a letra ocupa, em "em", para calcular qualquer tamanho de fonte. */
export function measureSong(doc: Text, marks: Marks, fontFamily: string) {
  const lineWidths: number[] = [];
  for (const line of doc.iterLines()) {
    lineWidths.push(textWidth(line.trimEnd().toUpperCase(), fontFamily));
  }

  // Uma cifra no fim da linha pode passar da letra; vizinhas se empurram.
  let lineStart = -1;
  let previousEnd = 0;
  for (const { pos, text } of marks.chords) {
    const line = doc.lineAt(pos);
    if (line.from !== lineStart) previousEnd = 0;
    lineStart = line.from;
    const before = line.text.slice(0, pos - line.from).toUpperCase();
    const left = Math.max(textWidth(before, fontFamily), previousEnd);
    const right = left + chordWidth(text, fontFamily);
    lineWidths[line.number - 1] = Math.max(lineWidths[line.number - 1], right);
    previousEnd = right + 0.35;
  }

  const longestNote = Math.max(
    0,
    ...marks.notes.map((note) => textWidth(note.text, fontFamily)),
  );
  return { lineWidths, longestNote };
}

export type SongMeasures = ReturnType<typeof measureSong>;

/**
 * Escolhe o tamanho da letra. Nenhuma linha quebra por causa do zoom: ele cresce
 * por igual até a linha mais comprida ocupar a largura toda. Cantando, dá para
 * passar daí: as compridas param no limite delas e as outras seguem crescendo.
 */
export function layoutText({
  measures: { lineWidths, longestNote },
  width,
  zoom,
  singing,
}: {
  measures: SongMeasures;
  width: number;
  zoom: number;
  singing: boolean;
}): TextLayout {
  const notesBeside =
    width >= MIN_WIDTH_FOR_COLUMN[singing ? "singing" : "editing"];
  const noteSizeFor = (size: number) =>
    singing ? Math.min(32, Math.max(14, Math.round(size * 0.5))) : 14;
  const columnFor = (size: number) => {
    if (!notesBeside) return 0;
    if (!singing) return EDITING_NOTES_COLUMN;
    if (longestNote === 0) return 0;
    const natural = longestNote * noteSizeFor(size) + NOTE_PADDING + NOTE_GAP;
    return Math.ceil(Math.min(natural * 1.02, width * 0.2));
  };

  const sorted = lineWidths.filter((w) => w > 0).sort((a, b) => a - b);
  const longest = sorted.at(-1) ?? 0;
  const short = sorted[Math.floor((sorted.length - 1) * STILL_GROWING)] ?? 0;
  /** Maior tamanho em que uma linha dessa largura cabe inteira. */
  const fitFor = (lineWidth: number, column: number) =>
    lineWidth > 0
      ? Math.min(MAX_SIZE, ((width - column) / lineWidth) * SAFETY)
      : MAX_SIZE;

  // Zoom 1 é o tamanho normal ou, se não couber, o maior em que tudo cabe.
  const base = singing ? SINGING_SIZE : EDITING_SIZE;
  const normal = singing
    ? Math.max(MIN_FIT_SIZE, Math.min(base, fitFor(longest, columnFor(base))))
    : base;
  const wanted = normal * zoom;

  // A coluna depende do tamanho e vice-versa: parte da maior coluna possível.
  const widest = singing ? short : longest;
  const column = columnFor(Math.min(wanted, fitFor(widest, 0)));
  const uniformLimit = fitFor(longest, column);
  const limit = Math.max(normal, fitFor(widest, column));
  const size = Math.floor(Math.min(wanted, limit));

  const lineSizes = new Map<number, number>();
  if (singing) {
    lineWidths.forEach((lineWidth, index) => {
      const fit = Math.floor(fitFor(lineWidth, column));
      if (fit < size) lineSizes.set(index + 1, Math.max(MIN_FIT_SIZE, fit));
    });
  }

  // Os dois sentidos param no limite em que a letra ainda está toda igual.
  const stopAtUniform = (from: number, to: number) => {
    const uniform = Math.floor(uniformLimit);
    const passes = Math.min(from, to) < uniform && uniform < Math.max(from, to);
    return passes ? uniform : to;
  };
  const bigger = Math.min(stopAtUniform(size, size * ZOOM_STEP), limit);
  const smaller = Math.max(MIN_SIZE, stopAtUniform(size, size / ZOOM_STEP));
  // Meio pixel a mais, para o arredondamento para baixo não perder o tamanho.
  const zoomFor = (target: number) => (Math.floor(target) + 0.5) / normal;

  return {
    size,
    // Sempre o mesmo Map vazio, para digitar não contar como troca de tamanho.
    lineSizes: lineSizes.size ? lineSizes : NO_LINE_SIZES,
    noteSize: noteSizeFor(size),
    notesColumn: column,
    notesBeside,
    zoomIn: Math.floor(bigger) > size ? zoomFor(bigger) : null,
    zoomOut: size > MIN_SIZE ? zoomFor(smaller) : null,
  };
}
