/** Uma marca presa a um ponto do texto (posição = índice do caractere). */
export type Mark = { pos: number; text: string };

export type Song = {
  text: string;
  /** Cifras ou notas musicais: ficam em cima do caractere em `pos`. */
  chords: readonly Mark[];
  /** Anotações: ficam ao lado da linha; `pos` é o começo dela. */
  notes: readonly Mark[];
};

export const EMPTY_SONG: Song = { text: "", chords: [], notes: [] };

const STORAGE_KEY = "uppercase:song";

/**
 * Hífen vira espaço (mesmo tamanho, então as posições não mudam). As maiúsculas
 * são só visuais no editor; o texto é convertido de fato em `toUppercaseLyric`.
 */
export function cleanLyric(raw: string) {
  return raw.replace(/\r\n?/g, "\n").replace(/-/g, " ");
}

/** A letra pronta para sair do app: maiúscula e sem espaços sobrando no fim. */
export function toUppercaseLyric(text: string) {
  return cleanLyric(text)
    .toUpperCase()
    .replace(/[ \t]+$/gm, "");
}

export function saveSong(song: Song) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(song));
  } catch {
    // Sem armazenamento (aba anônima, cota cheia): o app segue funcionando.
  }
}

export function loadSavedSong(): Song {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (typeof saved?.text !== "string") return EMPTY_SONG;
    const validMarks = (marks: unknown): Mark[] =>
      Array.isArray(marks)
        ? marks.filter(
            (m) =>
              typeof m?.text === "string" &&
              Number.isInteger(m.pos) &&
              m.pos >= 0 &&
              m.pos <= saved.text.length,
          )
        : [];
    return {
      text: saved.text,
      chords: validMarks(saved.chords),
      notes: validMarks(saved.notes),
    };
  } catch {
    return EMPTY_SONG;
  }
}
