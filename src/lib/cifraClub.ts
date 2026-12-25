import { parseChordSheet } from "./chordSheet";
import type { SongContent } from "./song";

const ENTITIES: Record<string, string> = {
  nbsp: " ",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  amp: "&",
};

/** `&ecirc;` = e + circunflexo */
const ACCENTS: Record<string, string> = {
  acute: "\u0301",
  grave: "\u0300",
  circ: "\u0302",
  tilde: "\u0303",
  uml: "\u0308",
  cedil: "\u0327",
};

const decodeEntities = (html: string) =>
  html
    .replace(
      /&([a-z])(acute|grave|circ|tilde|uml|cedil);/gi,
      (_, letter, accent) => (letter + ACCENTS[accent]).normalize("NFC"),
    )
    .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (entity, dec, hex, name) => {
      if (dec) return String.fromCodePoint(Number(dec));
      if (hex) return String.fromCodePoint(parseInt(hex, 16));
      return ENTITIES[name] ?? entity;
    });

/** Tira os `<span class="tablatura">…</span>`, que têm outros spans dentro. */
function withoutTablature(html: string) {
  let result = "";
  let keptUntil = 0;
  let depth = 0;
  for (const tag of html.matchAll(/<(\/?)span\b[^>]*>/gi)) {
    const closes = tag[1] === "/";
    if (depth === 0) {
      if (closes || !/\btablatura\b/i.test(tag[0])) continue;
      result += html.slice(keptUntil, tag.index);
      depth = 1;
    } else {
      depth += closes ? -1 : 1;
      if (depth === 0) keptUntil = tag.index + tag[0].length;
    }
  }
  return depth === 0 ? result + html.slice(keptUntil) : result;
}

/** A cifra é o maior bloco `<pre>` da página. */
export function cifraClubPageToSong(html: string): SongContent | null {
  const blocks = [...html.matchAll(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi)];
  const largest = blocks
    .map((block) => block[1])
    .sort((a, b) => b.length - a.length)[0];
  if (!largest) return null;
  const sheet = decodeEntities(
    withoutTablature(largest)
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  );
  const song = parseChordSheet(sheet);
  return song.text.trim() ? song : null;
}
