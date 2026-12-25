import { invertedEffects } from "@codemirror/commands";
import {
  StateEffect,
  StateField,
  type EditorState,
  type Extension,
  type Transaction,
} from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { formatChord } from "@/lib/chordSheet";
import type { Mark, SongContent } from "@/lib/song";

export type MarkKind = "chord" | "note";
export type Marks = Pick<SongContent, "chords" | "notes">;
/** Marca aberta no balão de edição; `draft` aparece na folha enquanto se digita. */
export type Editing = { kind: MarkKind; pos: number; draft: string };

const NO_MARKS: Marks = { chords: [], notes: [] };

export const replaceMarks = StateEffect.define<Marks>();
export const addMarks = StateEffect.define<Marks>();
const setMark = StateEffect.define<{ kind: MarkKind } & Mark>();
const setEditing = StateEffect.define<Editing | null>();

/* ---------- As marcas acompanham o texto quando ele muda ---------- */

const WORD_CHARS = /^[\p{L}\p{N}]+$/u;

/**
 * A cifra pertence ao caractere embaixo dela: anda junto com ele e some quando a
 * palavra é apagada. Correções (trocar letras) não derrubam a cifra.
 */
function mapChord(pos: number, tr: Transaction): number | null {
  const doc = tr.startState.doc;
  const line = doc.lineAt(pos);
  const atLineEnd = pos === line.to;
  let moved: number | null | undefined;

  tr.changes.iterChanges((fromA, toA, fromB, toB, inserted) => {
    // No fim da linha não há caractere embaixo: vale o último antes da cifra.
    const touched = atLineEnd
      ? toA >= pos && (fromA < pos || (line.length === 0 && toA > pos))
      : fromA <= pos && toA > pos;
    if (!touched) return;

    const insideLine =
      fromA >= line.from && toA <= line.to && inserted.lines === 1;
    if (!insideLine) {
      moved = null;
    } else if (atLineEnd) {
      moved = inserted.length > 0 || fromA > line.from ? toB : null;
    } else if (inserted.length > 0) {
      const offset = pos - fromA;
      moved = offset < inserted.length ? fromB + offset : null;
    } else {
      const wordContinues =
        toA < line.to && WORD_CHARS.test(doc.sliceString(pos, toA + 1));
      moved = wordContinues ? fromB : null;
    }
  });

  return moved === undefined
    ? tr.changes.mapPos(pos, atLineEnd ? -1 : 1)
    : moved;
}

/** A anotação pertence à linha: anda com ela e some quando a linha é apagada. */
function mapNote(pos: number, tr: Transaction): number | null {
  const line = tr.startState.doc.lineAt(pos);
  let lineRemoved = false;
  tr.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
    const coversLine = toA > fromA && fromA <= line.from && toA >= line.to;
    const onlySwapsText = toA - fromA === line.length && inserted.length > 0;
    if (coversLine && !onlySwapsText) lineRemoved = true;
  });
  if (lineRemoved) return null;
  const mapped = tr.changes.mapPos(line.from, line.length > 0 ? 1 : -1);
  return tr.newDoc.lineAt(mapped).from;
}

function normalize(
  marks: readonly Mark[],
  join: (first: string, second: string) => string,
): Mark[] {
  const byPos = new Map<number, string>();
  for (const { pos, text } of marks) {
    const current = byPos.get(pos);
    byPos.set(pos, current === undefined ? text : join(current, text));
  }
  return [...byPos]
    .map(([pos, text]) => ({ pos, text }))
    .sort((a, b) => a.pos - b.pos);
}

const normalizeChords = (marks: readonly Mark[]) =>
  normalize(marks, (_first, last) => last);
const normalizeNotes = (marks: readonly Mark[]) =>
  normalize(marks, (first, last) => `${first} · ${last}`);

const mapAll = (
  marks: readonly Mark[],
  tr: Transaction,
  map: (pos: number, tr: Transaction) => number | null,
) =>
  marks.flatMap(({ pos, text }) => {
    const mapped = map(pos, tr);
    return mapped === null ? [] : [{ pos: mapped, text }];
  });

function withMark(marks: Marks, { kind, pos, text }: { kind: MarkKind } & Mark) {
  const key = kind === "chord" ? "chords" : "notes";
  const others = marks[key].filter((mark) => mark.pos !== pos);
  const next = text ? [...others, { pos, text }] : others;
  return { ...marks, [key]: next.sort((a, b) => a.pos - b.pos) };
}

export const marksField = StateField.define<Marks>({
  create: () => NO_MARKS,
  update(marks, tr) {
    if (tr.docChanged && (marks.chords.length || marks.notes.length)) {
      marks = {
        chords: normalizeChords(mapAll(marks.chords, tr, mapChord)),
        notes: normalizeNotes(mapAll(marks.notes, tr, mapNote)),
      };
    }
    for (const effect of tr.effects) {
      if (effect.is(replaceMarks)) {
        marks = effect.value;
      } else if (effect.is(addMarks)) {
        marks = {
          chords: normalizeChords([...marks.chords, ...effect.value.chords]),
          notes: normalizeNotes([
            ...marks.notes,
            ...effect.value.notes.map((note) => ({
              ...note,
              pos: tr.newDoc.lineAt(note.pos).from,
            })),
          ]),
        };
      } else if (effect.is(setMark)) {
        marks = withMark(marks, effect.value);
      }
    }
    return marks;
  },
});

/** Desfazer/refazer devolve as marcas exatamente como estavam. */
const undoableMarks = invertedEffects.of((tr) => {
  const before = tr.startState.field(marksField);
  const hadMarks = before.chords.length > 0 || before.notes.length > 0;
  const changesMarks = tr.effects.some(
    (e) => e.is(replaceMarks) || e.is(addMarks) || e.is(setMark),
  );
  return changesMarks || (tr.docChanged && hadMarks)
    ? [replaceMarks.of(before)]
    : [];
});

export const editingField = StateField.define<Editing | null>({
  create: () => null,
  update(editing, tr) {
    if (tr.docChanged) editing = null;
    for (const effect of tr.effects) {
      if (effect.is(setEditing)) editing = effect.value;
    }
    return editing;
  },
});

export const songMarks = (initial: Marks): Extension => [
  marksField.init(() => initial),
  undoableMarks,
  editingField,
];

/* ---------- Leitura ---------- */

/** Marcas salvas mais o rascunho que está sendo digitado. */
export function visibleMarks(state: EditorState): Marks {
  const marks = state.field(marksField);
  const editing = state.field(editingField);
  if (!editing) return marks;
  const text =
    editing.kind === "chord" ? formatChord(editing.draft) : editing.draft.trim();
  return withMark(marks, { ...editing, text });
}

export function markAt(state: EditorState, kind: MarkKind, pos: number) {
  const { chords, notes } = state.field(marksField);
  const marks = kind === "chord" ? chords : notes;
  return marks.find((mark) => mark.pos === pos)?.text ?? "";
}

function nextWordStart(state: EditorState, pos: number): number | null {
  const rest = state.doc.sliceString(pos);
  for (const word of rest.matchAll(/[\p{L}\p{N}'’]+/gu)) {
    // O primeiro resultado pode ser o resto da palavra atual.
    if (word.index > 0) return pos + word.index;
  }
  return null;
}

/* ---------- Ações ---------- */

const openAt = (state: EditorState, kind: MarkKind, pos: number) => [
  setEditing.of({ kind, pos, draft: markAt(state, kind, pos) }),
  EditorView.scrollIntoView(pos, { y: "nearest", yMargin: 200 }),
];

/** Guarda o que está no balão aberto, se houver, e fecha. */
export function saveDraft(view: EditorView) {
  const editing = view.state.field(editingField);
  if (editing) saveMark(view, editing.draft);
}

export function openMark(view: EditorView, kind: MarkKind, at?: number) {
  if (view.state.readOnly) return false;
  saveDraft(view);
  const { state } = view;
  const pos = at ?? state.selection.main.from;
  view.dispatch({
    effects: openAt(state, kind, kind === "note" ? state.doc.lineAt(pos).from : pos),
  });
  return true;
}

export function updateDraft(view: EditorView, draft: string) {
  const editing = view.state.field(editingField);
  if (editing) view.dispatch({ effects: setEditing.of({ ...editing, draft }) });
}

export function cancelMark(view: EditorView) {
  view.dispatch({ effects: setEditing.of(null) });
}

/** Salva a marca aberta. Texto vazio remove. */
export function saveMark(
  view: EditorView,
  raw: string,
  { goToNextWord = false } = {},
) {
  const { state } = view;
  const editing = state.field(editingField);
  if (!editing) return;
  const { kind, pos } = editing;
  const text = kind === "chord" ? formatChord(raw) : raw.trim();
  const next = goToNextWord ? nextWordStart(state, pos) : null;
  view.dispatch({
    effects: [
      ...(text === markAt(state, kind, pos)
        ? []
        : [setMark.of({ kind, pos, text })]),
      ...(next === null ? [setEditing.of(null)] : openAt(state, kind, next)),
    ],
  });
}

export function moveChord(view: EditorView, from: number, to: number) {
  saveDraft(view);
  const text = markAt(view.state, "chord", from);
  if (!text || from === to) return;
  view.dispatch({
    effects: [
      setMark.of({ kind: "chord", pos: from, text: "" }),
      setMark.of({ kind: "chord", pos: to, text }),
    ],
  });
}
