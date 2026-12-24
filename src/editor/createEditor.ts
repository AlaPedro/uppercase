import {
  history,
  historyKeymap,
  insertNewline,
  isolateHistory,
  standardKeymap,
} from "@codemirror/commands";
import { EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { cleanLyric, type Song } from "@/lib/song";
import { songClipboard } from "./clipboard";
import { openMark, replaceMarks, songMarks } from "./marks";
import { markRendering } from "./rendering";
import { singingMode } from "./singing";
import { songTheme } from "./theme";

/** Hífen digitado ou colado vira espaço, na mesma operação. */
const hyphensToSpaces: Extension = EditorState.transactionFilter.of((tr) => {
  if (!tr.docChanged) return tr;
  const changes: { from: number; to: number; insert: string }[] = [];
  tr.changes.iterChanges((_fromA, _toA, fromB, _toB, inserted) => {
    for (const { index } of inserted.toString().matchAll(/-/g)) {
      changes.push({ from: fromB + index, to: fromB + index + 1, insert: " " });
    }
  });
  return changes.length ? [tr, { changes, sequential: true }] : tr;
});

const songKeymap = keymap.of([
  { key: "Mod-k", run: (view) => openMark(view, "chord") },
  { key: "Mod-Enter", run: (view) => openMark(view, "note") },
  { key: "Enter", run: insertNewline },
  ...historyKeymap,
  ...standardKeymap,
]);

export function createEditor(
  parent: HTMLElement,
  song: Song,
  onChange: (view: EditorView) => void,
) {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: song.text,
      extensions: [
        songMarks({ chords: song.chords, notes: song.notes }),
        singingMode,
        history(),
        songKeymap,
        songClipboard,
        hyphensToSpaces,
        markRendering,
        songTheme,
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({
          "aria-label": "Letra da música",
          autocapitalize: "off",
          autocorrect: "off",
          spellcheck: "false",
        }),
        placeholder("Cole ou digite a letra aqui"),
        EditorView.updateListener.of((update) => onChange(update.view)),
      ],
    }),
  });
  onChange(view);
  return view;
}

/** Troca a música inteira. É uma operação só, então dá para desfazer. */
export function replaceSong(view: EditorView, song: Song) {
  view.dispatch({
    changes: {
      from: 0,
      to: view.state.doc.length,
      insert: cleanLyric(song.text),
    },
    selection: { anchor: 0 },
    effects: replaceMarks.of({ chords: song.chords, notes: song.notes }),
    annotations: isolateHistory.of("full"),
  });
  window.scrollTo({ top: 0 });
}
