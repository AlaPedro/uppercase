import type { EditorView } from "@codemirror/view";
import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  cancelMark,
  markAt,
  marksField,
  saveMark,
  updateDraft,
  type Editing,
} from "@/editor/marks";
import { Button } from "./Button";

const WIDTH = 300;
const MARGIN = 8;
const MAX_SUGGESTIONS = 10;

type Props = {
  view: EditorView;
  editing: Editing;
  /** Muda junto com o zoom, para o balão acompanhar a letra. */
  textSize: number;
};

/** Balão para escrever uma cifra ou anotação, logo abaixo da linha. */
export function MarkPopover({ view, editing, textSize }: Props) {
  const { kind, pos, draft } = editing;
  const isChord = kind === "chord";
  const inputId = useId();
  const popoverRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [place, setPlace] = useState({ left: 0, top: 0 });

  useLayoutEffect(() => {
    const updatePlace = () => {
      const container = popoverRef.current?.offsetParent;
      const { doc } = view.state;
      const line = doc.lineAt(pos);
      const start = view.coordsAtPos(pos, pos === line.to ? -1 : 1);
      const end = isChord ? start : view.coordsAtPos(line.to, -1);
      if (!container || !start || !end) return;
      const box = container.getBoundingClientRect();
      const maxLeft = box.width - WIDTH - MARGIN;
      setPlace({
        left: Math.max(MARGIN, Math.min(start.left - box.left, maxLeft)),
        top: end.bottom - box.top + MARGIN,
      });
    };
    updatePlace();
    window.addEventListener("resize", updatePlace);
    return () => window.removeEventListener("resize", updatePlace);
  }, [view, pos, isChord, textSize]);

  useLayoutEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.select();
  }, [pos, kind]);

  const saved = markAt(view.state, kind, pos);
  const usedChords = isChord
    ? [...new Set(view.state.field(marksField).chords.map((c) => c.text))]
        .filter((chord) => chord !== saved)
        .slice(0, MAX_SUGGESTIONS)
    : [];

  const close = (action: () => void) => {
    action();
    view.focus();
  };

  /** Na cifra, espaço salva e pula para a próxima palavra: "Am G C" cifra três. */
  const handleChange = (value: string) => {
    if (!isChord || !/\s/.test(value)) {
      updateDraft(view, value);
      return;
    }
    const words = value.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      saveMark(view, draft, { goToNextWord: true });
      return;
    }
    const unfinished = /\s$/.test(value) ? null : words.pop();
    for (const word of words) saveMark(view, word, { goToNextWord: true });
    if (unfinished) updateDraft(view, unfinished);
  };

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={isChord ? "Cifra ou nota musical" : "Anotação"}
      style={{ ...place, width: WIDTH }}
      className="absolute z-20 rounded-md border border-line bg-raised p-3 text-ink shadow-lg"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          saveMark(view, draft);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") close(() => cancelMark(view));
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          close(() => saveMark(view, draft));
        }}
      >
        <label htmlFor={inputId} className="text-sm font-medium">
          {isChord ? "Cifra ou nota musical" : "Anotação desta linha"}
        </label>
        <input
          ref={inputRef}
          id={inputId}
          value={draft}
          onChange={(event) => handleChange(event.target.value)}
          placeholder={isChord ? "Ex.: Am7" : "Ex.: respira antes de entrar"}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize={isChord ? "off" : "sentences"}
          spellCheck={false}
          enterKeyHint="done"
          className="mt-1 h-11 w-full rounded border border-line bg-sheet px-3 text-base outline-none placeholder:text-muted focus:border-accent"
        />

        {usedChords.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1" aria-label="Já usadas">
            {usedChords.map((chord) => (
              <Button
                key={chord}
                className="border border-line !text-chord"
                onClick={() => close(() => saveMark(view, chord))}
              >
                {chord}
              </Button>
            ))}
          </div>
        )}

        {isChord && (
          <p className="mt-2 text-xs text-muted">
            Espaço salva e vai para a próxima palavra.
          </p>
        )}

        <div className="mt-2 flex justify-end gap-2">
          {saved && (
            <Button onClick={() => close(() => saveMark(view, ""))}>
              Remover
            </Button>
          )}
          <Button type="submit" look="primary">
            Salvar
          </Button>
        </div>
      </form>
    </div>
  );
}
