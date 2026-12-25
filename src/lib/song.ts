/** Uma marca presa a um ponto do texto (posição = índice do caractere). */
export type Mark = { pos: number; text: string };

export type SongContent = {
  text: string;
  /** Cifras ou notas musicais: ficam em cima do caractere em `pos`. */
  chords: readonly Mark[];
  /** Anotações: ficam ao lado da linha; `pos` é o começo dela. */
  notes: readonly Mark[];
};

export type SongInfo = { id: string; title: string; createdAt: number };

export type Song = SongInfo & SongContent;

export function newSong(content?: SongContent): Song {
  const createdAt = Date.now();
  // Sem crypto.randomUUID: ele não existe fora de https.
  const id = `${createdAt.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return { id, createdAt, title: "", text: "", chords: [], notes: [], ...content };
}

export const isBlank = (song: Pick<Song, "title" | "text">) =>
  !song.title.trim() && !song.text.trim();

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

/** O título ou, sem ele, o primeiro verso (pulando marcações como "[Intro]"). */
export function songLabel({ title, text }: Pick<Song, "title" | "text">) {
  const lines = toUppercaseLyric(text).split("\n").filter(Boolean);
  const firstVerse = lines.find((line) => !/^\s*\[[^\]]*\]$/.test(line));
  return title.trim() || firstVerse?.trim() || lines[0] || "Música sem título";
}

/** Várias músicas num texto só, para colar em outro lugar. */
export function songsToText(songs: readonly Song[]) {
  return songs
    .map(({ title, text }) =>
      [title.trim(), toUppercaseLyric(text).trim()].filter(Boolean).join("\n\n"),
    )
    .join("\n\n\n");
}
