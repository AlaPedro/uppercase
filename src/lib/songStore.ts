import { isBlank, newSong, type Mark, type Song } from "./song";

/**
 * Cada música tem sua própria chave: com uma lista única, duas abas abertas
 * apagariam as músicas uma da outra ao salvar.
 */
const SONG_PREFIX = "uppercase:song:";
const CURRENT_KEY = "uppercase:current";
/** Onde ficava a música única, antes de existir o histórico. */
const LEGACY_KEY = "uppercase:song";

function parseSong(json: string | null): Omit<Song, "id"> | null {
  try {
    const saved = JSON.parse(json ?? "null");
    if (typeof saved?.text !== "string") return null;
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
      title: typeof saved.title === "string" ? saved.title : "",
      createdAt: Number(saved.createdAt) || Date.now(),
      text: saved.text,
      chords: validMarks(saved.chords),
      notes: validMarks(saved.notes),
    };
  } catch {
    return null;
  }
}

const songKeys = () =>
  Object.keys(localStorage).filter((key) => key.startsWith(SONG_PREFIX));

/** Devolve false se o navegador não deixou salvar (cota cheia, aba restrita). */
export function saveSong(song: Song): boolean {
  try {
    const key = SONG_PREFIX + song.id;
    if (isBlank(song)) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(song));
    localStorage.setItem(CURRENT_KEY, song.id);
    return true;
  } catch {
    return false;
  }
}

/** As músicas guardadas, da mais nova para a mais antiga. */
export function listSongs(): Song[] {
  try {
    return songKeys()
      .flatMap((key) => {
        const song = parseSong(localStorage.getItem(key));
        return song ? [{ ...song, id: key.slice(SONG_PREFIX.length) }] : [];
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export function clearSongs() {
  try {
    for (const key of songKeys()) localStorage.removeItem(key);
  } catch {
    // Sem armazenamento também não há músicas guardadas.
  }
}

/** Traz para o histórico a música salva pela versão antiga do app. */
function adoptLegacySong() {
  const legacy = parseSong(localStorage.getItem(LEGACY_KEY));
  // Só apaga a cópia antiga depois que a nova estiver gravada.
  if (!legacy || saveSong({ ...newSong(), ...legacy })) {
    localStorage.removeItem(LEGACY_KEY);
  }
}

/** A música que estava aberta da última vez, ou uma em branco. */
export function loadCurrentSong(): Song {
  try {
    adoptLegacySong();
    const currentId = localStorage.getItem(CURRENT_KEY);
    return listSongs().find(({ id }) => id === currentId) ?? newSong();
  } catch {
    return newSong();
  }
}
