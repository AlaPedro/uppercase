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

const NOTE_GAP = 16;
const NOTE_PADDING = 16;
const EDITING_NOTES_COLUMN = 240;
/** Largura mínima da folha para as anotações caberem ao lado da letra. */
const MIN_WIDTH_FOR_COLUMN = { editing: 760, singing: 560 };

export type TextLayout = {
  size: number;
  lineHeight: number;
  chordSpace: number;
  noteSize: number;
  /** 0 = sem coluna: a anotação fica em cima da linha. */
  notesColumn: number;
  notesBeside: boolean;
  zoomIn: number | null;
  zoomOut: number | null;
};

/** O que a letra ocupa, em "em", para caber em qualquer tamanho de fonte. */
export function measureSong(doc: Text, marks: Marks, fontFamily: string) {
  let longestLine = 0;
  for (const line of doc.iterLines()) {
    const width = textWidth(line.trimEnd().toUpperCase(), fontFamily);
    longestLine = Math.max(longestLine, width);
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
    longestLine = Math.max(longestLine, right);
    previousEnd = right + 0.35;
  }

  const longestNote = Math.max(
    0,
    ...marks.notes.map((note) => textWidth(note.text, fontFamily)),
  );
  return { longestLine, longestNote };
}

export type SongMeasures = ReturnType<typeof measureSong>;

/**
 * Escolhe o tamanho da letra. O zoom só cresce até a linha mais comprida ocupar
 * a largura toda, então aumentar nunca quebra nem esconde um pedaço da letra.
 */
export function layoutText({
  measures: { longestLine, longestNote },
  width,
  zoom,
  singing,
}: {
  measures: SongMeasures;
  width: number;
  zoom: number;
  singing: boolean;
}): TextLayout {
  const base = singing ? SINGING_SIZE : EDITING_SIZE;
  const wanted = base * zoom;
  const notesBeside =
    width >= MIN_WIDTH_FOR_COLUMN[singing ? "singing" : "editing"];

  const noteSizeFor = (size: number) =>
    singing ? Math.max(14, Math.round(size * 0.5)) : 14;
  const columnFor = (size: number) => {
    if (!notesBeside) return 0;
    if (!singing) return EDITING_NOTES_COLUMN;
    if (longestNote === 0) return 0;
    const natural = longestNote * noteSizeFor(size) + NOTE_PADDING + NOTE_GAP;
    return Math.ceil(Math.min(natural * 1.02, width * 0.22));
  };
  const largestFor = (column: number) =>
    longestLine > 0 ? ((width - column) / longestLine) * SAFETY : MAX_SIZE;

  // A coluna depende do tamanho e vice-versa: parte da maior coluna possível.
  const roughSize = Math.min(wanted, largestFor(0));
  const fit = Math.min(MAX_SIZE, largestFor(columnFor(roughSize)));

  // Editando, o tamanho normal não encolhe sozinho enquanto se digita.
  const smallest = singing ? MIN_FIT_SIZE : Math.min(EDITING_SIZE, wanted);
  const size = Math.floor(Math.max(smallest, Math.min(wanted, fit)));

  const bigger = Math.floor(Math.min(size * ZOOM_STEP, fit));
  const smaller = Math.max(MIN_SIZE, size / ZOOM_STEP);
  return {
    size,
    // Pixels inteiros (e o espaço da cifra, par): com frações, as letras
    // embaixo de uma cifra podem ser desenhadas 1px fora do alinhamento.
    lineHeight: Math.round(size * 1.6),
    chordSpace: 2 * Math.round(size * 0.55),
    noteSize: noteSizeFor(size),
    notesColumn: columnFor(size),
    notesBeside,
    zoomIn: bigger > size ? (size * ZOOM_STEP) / base : null,
    zoomOut: size > MIN_SIZE ? smaller / base : null,
  };
}
