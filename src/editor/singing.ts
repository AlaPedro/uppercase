import {
  Compartment,
  EditorState,
  StateEffect,
  StateField,
  type Extension,
} from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";
import { saveDraft } from "./marks";

const setCurrentLine = StateEffect.define<number>();

/** Número da linha que está sendo cantada (0 = ainda não começou). */
export const currentLineField = StateField.define<number>({
  create: () => 0,
  update(current, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setCurrentLine)) current = effect.value;
    }
    return current;
  },
});

const sungLine = Decoration.line({ class: "cm-sungLine" });
const currentLine = Decoration.line({ class: "cm-currentLine" });

const highlight = EditorView.decorations.compute(
  ["doc", currentLineField],
  (state) => {
    const current = state.field(currentLineField);
    return Decoration.set(
      Array.from({ length: current }, (_, i) =>
        (i + 1 === current ? currentLine : sungLine).range(
          state.doc.line(i + 1).from,
        ),
      ),
    );
  },
);

/** Próxima linha com letra na direção dada; pula as vazias. */
function findLyricLine(state: EditorState, from: number, direction: 1 | -1) {
  for (let n = from + direction; n >= 1 && n <= state.doc.lines; n += direction) {
    if (state.doc.line(n).text.trim()) return n;
  }
  return null;
}

/** Traz a linha atual para o terço de cima, para dar tempo de ler as próximas. */
export function showCurrentLine(view: EditorView, behavior: ScrollBehavior) {
  view.requestMeasure({
    read() {
      const current = view.state.field(currentLineField);
      if (current === 0) return 0;
      const block = view.lineBlockAt(view.state.doc.line(current).from);
      const lineTop = view.documentTop + block.top + window.scrollY;
      return lineTop - window.innerHeight / 3;
    },
    write: (top) => window.scrollTo({ top, behavior }),
  });
}

function goToLine(view: EditorView, lineNumber: number) {
  view.dispatch({ effects: setCurrentLine.of(lineNumber) });
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  showCurrentLine(view, reduceMotion ? "auto" : "smooth");
}

export function nextLine(view: EditorView) {
  const next = findLyricLine(view.state, view.state.field(currentLineField), 1);
  if (next !== null) goToLine(view, next);
}

export function previousLine(view: EditorView) {
  const current = view.state.field(currentLineField);
  if (current > 0) goToLine(view, findLyricLine(view.state, current, -1) ?? 0);
}

export const restart = (view: EditorView) => goToLine(view, 0);

export const hasNextLine = (state: EditorState) =>
  findLyricLine(state, state.field(currentLineField), 1) !== null;

const clickToJump = EditorView.domEventHandlers({
  click(event, view) {
    const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
    if (pos === null || !view.state.selection.main.empty) return false;
    const line = view.state.doc.lineAt(pos);
    if (line.text.trim()) goToLine(view, line.number);
    return true;
  },
});

const singingExtensions: Extension = [
  EditorState.readOnly.of(true),
  EditorView.editable.of(false),
  EditorView.editorAttributes.of({ class: "cm-singing" }),
  highlight,
  clickToJump,
];

const mode = new Compartment();

export const singingMode: Extension = [currentLineField, mode.of([])];

export const isSinging = (state: EditorState) => state.readOnly;

export function setSinging(view: EditorView, singing: boolean) {
  saveDraft(view);
  view.dispatch({
    selection: { anchor: view.state.selection.main.head },
    effects: [
      mode.reconfigure(singing ? singingExtensions : []),
      setCurrentLine.of(0),
    ],
  });
  window.scrollTo({ top: 0 });
}
