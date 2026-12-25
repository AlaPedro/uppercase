import { cleanLyric, type Mark, type SongContent } from "./song";

/** Am, F#m7, C7M(9), D9/F#, A7(13-), Bb7+, Cº, E7/4… Diferencia maiúsculas de propósito. */
const CHORD =
  /^[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|[º°ø+-]|[#b]?\d+|\([^\s)]*\))*(?:\/(?:[A-G][#b]?|[#b]?\d+[+\-M]?))*$/;

/** O que pode aparecer no meio de uma linha de cifras sem ser cifra. */
const FILLER = /^(?:[|()%/.\-]+|N\.?C\.?|\(?\d+x\)?|\(?x\d+\)?)$/i;

/** Linha de tablatura: `E|---0---2---|` */
const TABLATURE = /^\s*[A-Ga-g][#b]?\s*\|.*-/;

/** `[Intro]` ou `Refrão:` antes das cifras. */
const SECTION_LABEL = /^\s*(?:\[[^\]]+\]|[^\s:]+:)(?=\s)/;

type ChordRow = { label: string; chords: Mark[] };

const withoutOuterParens = (token: string) =>
  CHORD.test(token) ? token : token.replace(/^\(|\)$/g, "");

/** Lê uma linha só de cifras; `pos` é a coluna. Devolve null se for letra. */
function readChordRow(line: string): ChordRow | null {
  const label = SECTION_LABEL.exec(line)?.[0] ?? "";
  const chords: Mark[] = [];
  let found = false;
  for (const match of line.slice(label.length).matchAll(/\S+/g)) {
    const token = withoutOuterParens(match[0]);
    const isChord = CHORD.test(token);
    if (!isChord && !FILLER.test(match[0])) return null;
    found ||= isChord;
    if (/[A-Za-z\d]/.test(token)) {
      chords.push({ pos: label.length + match.index, text: token });
    }
  }
  return found ? { label, chords } : null;
}

const toLines = (sheet: string) =>
  sheet
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/\t/g, "    ")
    .split("\n");

/** O texto é uma cifra (linhas de acordes sobre a letra) e não só uma letra? */
export function looksLikeChordSheet(text: string) {
  const total = toLines(text).reduce(
    (sum, line) => sum + (readChordRow(line)?.chords.length ?? 0),
    0,
  );
  return total >= 2;
}

/** Converte "linha de cifras em cima da linha de letra" em letra + marcas. */
export function parseChordSheet(sheet: string): SongContent {
  const source = toLines(sheet).filter((line) => !TABLATURE.test(line));
  const lyric: string[] = [];
  const chords: Mark[] = [];
  let offset = 0;
  let afterBlank = true;

  const push = (text: string, row: Mark[] = []) => {
    const lastColumn = row.at(-1)?.pos ?? 0;
    const line = cleanLyric(text).trimEnd().padEnd(lastColumn);
    const isBlank = !line && !row.length;
    if (isBlank && afterBlank) return;
    afterBlank = isBlank;
    for (const chord of row) {
      chords.push({ pos: offset + chord.pos, text: chord.text });
    }
    lyric.push(line);
    offset += line.length + 1;
  };

  for (let i = 0; i < source.length; i++) {
    const row = readChordRow(source[i]);
    if (!row) {
      push(source[i]);
      continue;
    }
    const next = source[i + 1] ?? "";
    const hasLyricBelow = !row.label && next.trim() && !readChordRow(next);
    if (hasLyricBelow) i++;
    push(hasLyricBelow ? next : row.label, row.chords);
  }

  return { text: lyric.join("\n"), chords, notes: [] };
}

/** "am" → "Am", "c/g" → "C/G", "dó" → "Dó" */
export function formatChord(raw: string) {
  return raw
    .trim()
    .replace(/^\p{L}/u, (letter) => letter.toUpperCase())
    .replace(/\/([a-g])(?=[#b]?$)/, (_, bass) => `/${bass.toUpperCase()}`);
}
