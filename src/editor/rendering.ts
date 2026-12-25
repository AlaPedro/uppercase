import {
  findClusterBreak,
  type EditorState,
  type Extension,
  type Line,
  type Range,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  layer,
  WidgetType,
  type LayerMarker,
} from "@codemirror/view";
import type { Mark } from "@/lib/song";
import {
  editingField,
  marksField,
  moveChord,
  openMark,
  visibleMarks,
} from "./marks";
import { lineSizesField } from "./lineSizes";
import { CHORD_SIZE, chordWidth } from "./measureText";

/* ---------- Espaço para a cifra e anotações ao lado da linha ---------- */

/** Abre espaço só acima da fileira onde este trecho está. Não mexe na horizontal. */
const chordSpace = Decoration.mark({ class: "cm-chordSpace" });
const chordSpaceOnBlankLine = Decoration.line({ class: "cm-chordBlankLine" });
const chordTarget = Decoration.mark({ class: "cm-chordTarget" });

class NoteWidget extends WidgetType {
  constructor(readonly text: string) {
    super();
  }

  eq(other: NoteWidget) {
    return other.text === this.text;
  }

  toDOM(view: EditorView) {
    const slot = document.createElement("span");
    slot.className = "cm-noteSlot";
    const note = slot.appendChild(document.createElement("span"));
    note.className = "cm-note";
    note.textContent = this.text;
    note.addEventListener("click", () =>
      openMark(view, "note", view.posAtDOM(slot)),
    );
    return slot;
  }
}

/** O caractere embaixo da cifra (no fim da linha, o último). */
function anchorRange(line: Line, pos: number): [number, number] {
  const offset = pos - line.from;
  return pos < line.to
    ? [pos, line.from + findClusterBreak(line.text, offset)]
    : [line.from + findClusterBreak(line.text, offset, false), pos];
}

function buildDecorations(state: EditorState) {
  const { doc } = state;
  const { chords, notes } = visibleMarks(state);
  const editing = state.field(editingField);
  const ranges: Range<Decoration>[] = [];

  const chordPositions = new Set(chords.map((chord) => chord.pos));
  if (editing?.kind === "chord") {
    chordPositions.add(editing.pos);
    const line = doc.lineAt(editing.pos);
    if (line.length > 0) {
      ranges.push(chordTarget.range(...anchorRange(line, editing.pos)));
    }
  }

  const spaced = new Set<number>();
  for (const pos of chordPositions) {
    const line = doc.lineAt(pos);
    const [from, to] = line.length > 0 ? anchorRange(line, pos) : [pos, pos];
    if (spaced.has(from)) continue;
    spaced.add(from);
    ranges.push(
      from === to
        ? chordSpaceOnBlankLine.range(from)
        : chordSpace.range(from, to),
    );
  }

  for (const { pos, text } of notes) {
    const widget = new NoteWidget(text);
    ranges.push(
      Decoration.widget({ widget, side: -1 }).range(doc.lineAt(pos).from),
    );
  }

  return Decoration.set(ranges, true);
}

const markDecorations = EditorView.decorations.compute(
  ["doc", marksField, editingField],
  buildDecorations,
);

/* ---------- As cifras, desenhadas numa camada por cima da letra ---------- */

const CHORD_GAP = 6;
const DRAG_THRESHOLD = 4;

class ChordLabel implements LayerMarker {
  constructor(
    readonly view: EditorView,
    readonly chord: Mark,
    readonly left: number,
    /** Topo da letra: a cifra fica apoiada aqui. */
    readonly top: number,
    readonly fontSize: number,
  ) {}

  eq(other: ChordLabel) {
    return (
      other.chord.pos === this.chord.pos &&
      other.chord.text === this.chord.text &&
      other.left === this.left &&
      other.top === this.top &&
      other.fontSize === this.fontSize
    );
  }

  draw() {
    const label = document.createElement("span");
    label.className = "cm-chord";
    label.title = "Clique para editar, arraste para mover";
    label.addEventListener("pointerdown", (event) => this.grab(label, event));
    this.place(label);
    return label;
  }

  /** Reaproveita o elemento, para não perder um clique que está no meio. */
  update(label: HTMLElement, old: ChordLabel) {
    if (old.chord.pos !== this.chord.pos) return false;
    this.place(label);
    return true;
  }

  private place(label: HTMLElement) {
    label.textContent = this.chord.text;
    label.style.left = `${this.left}px`;
    label.style.top = `${this.top}px`;
    label.style.fontSize = `${this.fontSize}px`;
  }

  private grab(label: HTMLElement, start: PointerEvent) {
    if (start.button !== 0 || this.view.state.readOnly) return;
    start.preventDefault();
    label.setPointerCapture(start.pointerId);
    let dragging = false;

    const onMove = (event: PointerEvent) => {
      const dx = event.clientX - start.clientX;
      const dy = event.clientY - start.clientY;
      dragging ||= Math.hypot(dx, dy) > DRAG_THRESHOLD;
      if (dragging) label.style.translate = `${dx}px ${dy}px`;
    };

    const finish = (event: PointerEvent) => {
      label.removeEventListener("pointermove", onMove);
      label.removeEventListener("pointerup", finish);
      label.removeEventListener("pointercancel", finish);
      const box = label.getBoundingClientRect();
      label.style.translate = "";
      if (event.type === "pointercancel") return;
      if (!dragging) {
        openMark(this.view, "chord", this.chord.pos);
        return;
      }
      const letterBelow = { x: box.left, y: box.bottom + box.height / 2 };
      moveChord(
        this.view,
        this.chord.pos,
        this.view.posAtCoords(letterBelow, false),
      );
    };

    label.addEventListener("pointermove", onMove);
    label.addEventListener("pointerup", finish);
    label.addEventListener("pointercancel", finish);
  }
}

type Placed = { chord: Mark; left: number; width: number; fontSize: number };

/** Cifras vizinhas não se encostam: a cifra cede, a letra nunca se mexe. */
function spreadRow(row: Placed[], rightEdge: number) {
  const total = row.reduce((sum, { width }) => sum + width, 0);
  const gap = Math.min(CHORD_GAP, (rightEdge - total) / (row.length - 1 || 1));
  for (let i = 1; i < row.length; i++) {
    const previous = row[i - 1];
    row[i].left = Math.max(row[i].left, previous.left + previous.width + gap);
  }
  let limit = rightEdge;
  for (let i = row.length - 1; i >= 0 && row[i].left + row[i].width > limit; i--) {
    row[i].left = limit - row[i].width;
    limit = row[i].left - gap;
  }
}

function placeChords(view: EditorView): ChordLabel[] {
  const { doc } = view.state;
  const { from, to } = view.viewport;
  const base = view.scrollDOM.getBoundingClientRect();
  const { fontFamily, fontSize } = getComputedStyle(view.contentDOM);
  const sizes = view.state.field(lineSizesField);
  const rows = new Map<number, Placed[]>();

  for (const chord of visibleMarks(view.state).chords) {
    if (chord.pos < from || chord.pos > to) continue;
    const line = doc.lineAt(chord.pos);
    const atLineEnd = chord.pos === line.to;
    const letter = view.coordsAtPos(chord.pos, atLineEnd ? -1 : 1);
    if (!letter) continue;
    const top = Math.round(letter.top - base.top);
    const lineSize = sizes.get(line.number) ?? parseFloat(fontSize);
    const row = rows.get(top) ?? [];
    row.push({
      chord,
      left: letter.left - base.left,
      width: chordWidth(chord.text, fontFamily) * lineSize,
      fontSize: lineSize * CHORD_SIZE,
    });
    rows.set(top, row);
  }

  return [...rows].flatMap(([top, row]) => {
    spreadRow(row, base.width);
    return row.map(
      ({ chord, left, fontSize }) =>
        new ChordLabel(view, chord, left, top, fontSize),
    );
  });
}

const chordLayer = layer({
  above: true,
  class: "cm-chordLayer",
  markers: placeChords,
  update: (update) =>
    update.docChanged ||
    update.viewportChanged ||
    layoutChanged(update.startState, update.state),
});

const layoutChanged = (before: EditorState, after: EditorState) =>
  before.field(lineSizesField) !== after.field(lineSizesField) ||
  before.field(marksField) !== after.field(marksField) ||
  before.field(editingField) !== after.field(editingField);

export const markRendering: Extension = [markDecorations, chordLayer];
