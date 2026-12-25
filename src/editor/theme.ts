import { EditorView } from "@codemirror/view";

/**
 * As variáveis `--text-size`, `--line-height`, `--chord-space`, `--note-size` e
 * `--notes-column` vêm de textLayout.ts; as cores, de globals.css.
 */
export const songTheme = EditorView.theme({
  "&": { fontSize: "var(--text-size)", color: "var(--ink)" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": {
    fontFamily: "inherit",
    lineHeight: "var(--line-height)",
    overflow: "visible",
  },
  ".cm-content": {
    padding: "0",
    minHeight: "60vh",
    caretColor: "var(--accent)",
    textTransform: "uppercase",
  },
  // Uma linha pode ter tamanho próprio (lineSizes.ts), que redefine as variáveis.
  ".cm-line": {
    padding: "0 0 0 var(--notes-column)",
    fontSize: "var(--text-size)",
    lineHeight: "var(--line-height)",
  },
  ".cm-placeholder": { color: "var(--muted)", textTransform: "none" },

  // Uma caixa vazia, mais alta e deslocada para cima: a fileira cresce só na
  // parte de cima e a letra continua exatamente no mesmo lugar na horizontal.
  ".cm-chordSpace::before": {
    content: "'\\2060'",
    lineHeight: "calc(var(--line-height) + var(--chord-space))",
    verticalAlign: "calc(var(--chord-space) / 2)",
  },
  ".cm-chordBlankLine": { paddingTop: "var(--chord-space)" },
  ".cm-chordTarget": {
    backgroundColor: "var(--target)",
    borderRadius: "2px",
  },

  ".cm-chord": {
    color: "var(--chord)",
    fontWeight: "600",
    lineHeight: "1.15",
    whiteSpace: "nowrap",
    transform: "translateY(-100%)",
    cursor: "grab",
    touchAction: "none",
  },
  // Área de toque maior que o texto da cifra.
  ".cm-chord::after": { content: "''", position: "absolute", inset: "-6px -4px" },
  ".cm-chord:active": { cursor: "grabbing" },
  "&.cm-singing .cm-chord": { pointerEvents: "none" },

  // Tela estreita: a anotação fica em cima da linha, encostada à esquerda.
  ".cm-noteSlot": {
    display: "block",
    padding: "4px 0 2px",
    fontSize: "var(--note-size)",
    lineHeight: "0",
  },
  ".cm-note": {
    display: "inline-block",
    maxWidth: "100%",
    padding: "0 8px",
    borderRadius: "3px",
    backgroundColor: "var(--note)",
    color: "var(--note-ink)",
    lineHeight: "1.5",
    textAlign: "left",
    textTransform: "none",
    overflowWrap: "anywhere",
    cursor: "pointer",
  },
  "&.cm-singing .cm-note": { cursor: "inherit" },

  // Com espaço, ela ganha uma coluna à esquerda da letra. A margem negativa faz
  // a coluna ocupar largura zero dentro da linha, e o `clear` empilha anotações
  // compridas ali mesmo: a letra nunca se mexe.
  ".notes-beside & .cm-noteSlot": {
    float: "left",
    clear: "left",
    width: "calc(var(--notes-column) - 16px)",
    margin:
      "calc((var(--line-height) - 1.5 * var(--note-size)) / 2) 0 0 calc(-1 * var(--notes-column))",
    padding: "0 0 2px",
    textAlign: "right",
  },
  ".notes-beside & .cm-line:has(.cm-chordSpace) .cm-noteSlot": {
    marginTop:
      "calc(var(--chord-space) + (var(--line-height) - 1.5 * var(--note-size)) / 2)",
  },

  "&.cm-singing .cm-line": { cursor: "pointer" },
  ".cm-sungLine": { color: "var(--sung)" },
  ".cm-currentLine": { color: "var(--accent)" },
});
