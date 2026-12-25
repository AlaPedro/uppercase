import { StateEffect, StateField, type Extension } from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";
import {
  NO_LINE_SIZES,
  textSizeVariables,
  type LineSizes,
} from "./textLayout";

export const setLineSizes = StateEffect.define<LineSizes>();

export const lineSizesField = StateField.define<LineSizes>({
  create: () => NO_LINE_SIZES,
  update(sizes, tr) {
    if (tr.docChanged) sizes = NO_LINE_SIZES;
    for (const effect of tr.effects) {
      if (effect.is(setLineSizes)) sizes = effect.value;
    }
    return sizes;
  },
});

const sizeLine = (size: number) =>
  Decoration.line({
    attributes: {
      style: Object.entries(textSizeVariables(size))
        .map(([name, value]) => `${name}: ${value}`)
        .join("; "),
    },
  });

export const lineSizes: Extension = [
  lineSizesField,
  EditorView.decorations.compute(["doc", lineSizesField], (state) =>
    Decoration.set(
      [...state.field(lineSizesField)].map(([lineNumber, size]) =>
        sizeLine(size).range(state.doc.line(lineNumber).from),
      ),
      true,
    ),
  ),
];
