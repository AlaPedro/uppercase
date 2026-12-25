import { StateEffect, StateField } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { SongInfo } from "@/lib/song";

const setTitleEffect = StateEffect.define<string>();

/**
 * Qual música está aberta. Fica dentro do editor, junto do texto, para nunca
 * salvar a letra de uma música no lugar de outra.
 */
export const songInfoField = StateField.define<SongInfo>({
  create: () => ({ id: "", title: "", createdAt: 0 }),
  update(info, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setTitleEffect)) info = { ...info, title: effect.value };
    }
    return info;
  },
});

export const setTitle = (view: EditorView, title: string) =>
  view.dispatch({ effects: setTitleEffect.of(title) });
