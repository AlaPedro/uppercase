import {
  history,
  historyKeymap,
  insertNewline,
  standardKeymap,
} from "@codemirror/commands";
import { EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { cleanLyric, type Song } from "@/lib/song";
import { songClipboard } from "./clipboard";
import { lineSizes } from "./lineSizes";
import { openMark, songMarks } from "./marks";
import { markRendering } from "./rendering";
import { singingMode } from "./singing";
import { songInfoField } from "./songInfo";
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
  firstSong: Song,
  onChange: (view: EditorView) => void,
) {
  const stateFor = ({ text, chords, notes, id, title, createdAt }: Song) =>
    EditorState.create({
      doc: cleanLyric(text),
      extensions: [
        songInfoField.init(() => ({ id, title, createdAt })),
        songMarks({ chords, notes }),
        singingMode,
        lineSizes,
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
    });

  const view = new EditorView({ parent, state: stateFor(firstSong) });
  onChange(view);

  /** Estado novo, então o desfazer nunca traz a letra de outra música. */
  const openSong = (song: Song) => {
    view.setState(stateFor(song));
    onChange(view);
    window.scrollTo({ top: 0 });
  };

  return { view, openSong };
}
