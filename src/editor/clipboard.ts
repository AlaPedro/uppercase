import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { looksLikeChordSheet, parseChordSheet } from "@/lib/chordSheet";
import { toUppercaseLyric, type Mark, type SongContent } from "@/lib/song";
import { addMarks, marksField } from "./marks";

/**
 * O último trecho copiado daqui, com as marcas. A área de transferência só leva
 * o texto; se ele voltar igual, as cifras e anotações voltam junto.
 */
let lastCopy: { clipboardText: string; song: SongContent } | null = null;

const shift = (marks: readonly Mark[], by: number) =>
  marks.map((mark) => ({ ...mark, pos: mark.pos + by }));

function rememberCopy(view: EditorView) {
  const { state } = view;
  const { from, to } = state.selection.main;
  const { chords, notes } = state.field(marksField);
  const text = state.sliceDoc(from, to);
  const copied = (pos: number) =>
    pos >= from && (pos < to || (pos === to && pos === state.doc.lineAt(pos).to));
  lastCopy = text
    ? {
        clipboardText: toUppercaseLyric(text),
        song: {
          text,
          chords: shift(chords.filter((c) => copied(c.pos)), -from),
          notes: shift(
            notes.filter((n) => n.pos >= from && state.doc.lineAt(n.pos).to <= to),
            -from,
          ),
        },
      }
    : null;
}

function insertSong(view: EditorView, song: SongContent) {
  const { from, to } = view.state.selection.main;
  view.dispatch({
    changes: { from, to, insert: song.text },
    selection: { anchor: from + song.text.length },
    effects: addMarks.of({
      chords: shift(song.chords, from),
      notes: shift(song.notes, from),
    }),
    scrollIntoView: true,
    userEvent: "input.paste",
  });
}

export const songClipboard: Extension = [
  EditorView.clipboardOutputFilter.of(toUppercaseLyric),
  EditorView.domEventHandlers({
    copy: (_event, view) => rememberCopy(view),
    cut: (_event, view) => rememberCopy(view),
    paste(event, view) {
      const text = event.clipboardData
        ?.getData("text/plain")
        .replace(/\r\n?/g, "\n");
      if (!text || view.state.readOnly) return false;
      const song =
        text === lastCopy?.clipboardText
          ? lastCopy.song
          : looksLikeChordSheet(text)
            ? parseChordSheet(text)
            : null;
      if (!song) return false;
      event.preventDefault();
      insertSong(view, song);
      return true;
    },
  }),
];
