"use client";

import { redo, redoDepth, undo, undoDepth } from "@codemirror/commands";
import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FilePlus2,
  Import,
  Mic,
  Moon,
  Music2,
  Pencil,
  Redo2,
  RotateCcw,
  StickyNote,
  Sun,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createEditor, replaceSong } from "@/editor/createEditor";
import { editingField, marksField, openMark } from "@/editor/marks";
import {
  currentLineField,
  hasNextLine,
  isSinging,
  nextLine,
  previousLine,
  restart,
  setSinging,
} from "@/editor/singing";
import {
  EMPTY_SONG,
  loadSavedSong,
  saveSong,
  toUppercaseLyric,
} from "@/lib/song";
import { Button } from "./Button";
import { ImportDialog } from "./ImportDialog";
import { MarkPopover } from "./MarkPopover";
import { Stopwatch } from "./Stopwatch";
import { useTextLayout } from "./useTextLayout";

type Editor = { view: EditorView; state: EditorState };
type Zoom = Pick<ReturnType<typeof useTextLayout>, "zoomIn" | "zoomOut">;

/** O editor é a fonte da verdade; o React só redesenha a cada mudança dele. */
function useSongEditor() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<Editor | null>(null);

  useEffect(() => {
    if (!hostRef.current) return;
    const view = createEditor(hostRef.current, loadSavedSong(), (view) =>
      setEditor({ view, state: view.state }),
    );
    return () => view.destroy();
  }, []);

  const doc = editor?.state.doc;
  const marks = editor?.state.field(marksField);
  useEffect(() => {
    if (doc && marks) saveSong({ ...marks, text: doc.toString() });
  }, [doc, marks]);

  return { hostRef, editor };
}

const THEME_KEY = "uppercase:theme";

function useTheme() {
  const [isDark, setIsDark] = useState(true);
  useEffect(() => setIsDark(localStorage.getItem(THEME_KEY) !== "light"), []);
  const toggle = () => {
    localStorage.setItem(THEME_KEY, isDark ? "light" : "dark");
    setIsDark(!isDark);
  };
  return { isDark, toggle };
}

export function SongApp() {
  const { hostRef, editor } = useSongEditor();
  const { layout, className, style, ...zoom } = useTextLayout(hostRef, editor);
  const { isDark, toggle: toggleTheme } = useTheme();
  const [importing, setImporting] = useState(false);

  const singing = editor !== null && isSinging(editor.state);
  const editing = editor?.state.field(editingField);
  const isEmpty = !editor?.state.doc.length;

  return (
    <div
      data-theme={isDark ? "dark" : "light"}
      className="min-h-screen bg-[#2A1B4A] bg-bg-ck bg-cover bg-fixed px-2 pb-24 sm:px-4"
    >
      {/* Cantando, a folha usa a tela toda para a letra poder crescer. */}
      <div className={singing ? "" : "mx-auto max-w-[60rem]"}>
        <header className="flex flex-wrap items-center gap-x-4 py-3 text-white">
          <h1 className="mr-auto text-lg font-semibold sm:text-2xl">
            Uppercase cante karaokê
          </h1>
          {!singing && (
            <div className="order-last flex w-full sm:order-none sm:w-auto">
              <Button
                look="onBackground"
                icon={<Import size={18} />}
                onClick={() => setImporting(true)}
              >
                Importar
              </Button>
              <CopyButton
                disabled={isEmpty}
                getText={() => editor?.state.doc.toString() ?? ""}
              />
              <Button
                look="onBackground"
                icon={<FilePlus2 size={18} />}
                disabled={isEmpty}
                onClick={() => editor && replaceSong(editor.view, EMPTY_SONG)}
              >
                Nova
              </Button>
            </div>
          )}
          <Button
            look="onBackground"
            icon={isDark ? <Sun size={20} /> : <Moon size={20} />}
            label={isDark ? "Usar tema claro" : "Usar tema escuro"}
            onClick={toggleTheme}
          />
        </header>

        <main className="rounded-md bg-sheet text-ink shadow-lg">
          <div className="sticky top-0 z-30 flex min-h-16 items-center gap-1 rounded-t-md border-b border-line bg-sheet p-2">
            {editor &&
              (singing ? (
                <SingingTools {...editor} {...zoom} />
              ) : (
                <EditingTools {...editor} {...zoom} />
              ))}
          </div>

          <div
            className={`relative px-4 py-8 ${singing ? "sm:px-6" : "sm:px-10"}`}
          >
            <div
              ref={hostRef}
              style={style}
              className={`${className} ${singing ? "" : "column-guide"}`}
            />
            {editor && editing && (
              <MarkPopover
                view={editor.view}
                editing={editing}
                textSize={layout.size}
              />
            )}
          </div>
        </main>
      </div>

      {importing && editor && (
        <ImportDialog
          onClose={() => setImporting(false)}
          onImport={(song) => {
            replaceSong(editor.view, song);
            setImporting(false);
          }}
        />
      )}
    </div>
  );
}

function CopyButton({
  disabled,
  getText,
}: {
  disabled: boolean;
  getText: () => string;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <Button
      look="onBackground"
      icon={copied ? <Check size={18} /> : <Copy size={18} />}
      disabled={disabled}
      onClick={async () => {
        await navigator.clipboard.writeText(toUppercaseLyric(getText()));
        setCopied(true);
      }}
    >
      <span aria-live="polite">{copied ? "Copiada" : "Copiar letra"}</span>
    </Button>
  );
}

const iconOnWideScreens = "hidden sm:block";

function ZoomButtons({ zoomIn, zoomOut }: Zoom) {
  return (
    <>
      <Button
        icon={<ZoomOut size={20} />}
        label="Diminuir a letra"
        disabled={!zoomOut}
        onClick={() => zoomOut?.()}
      />
      <Button
        icon={<ZoomIn size={20} />}
        label={
          zoomIn
            ? "Aumentar a letra"
            : "A linha mais comprida já ocupa a tela toda"
        }
        disabled={!zoomIn}
        onClick={() => zoomIn?.()}
      />
    </>
  );
}

function EditingTools({ view, state, ...zoom }: Editor & Zoom) {
  return (
    <>
      <Button
        icon={<Music2 size={18} className={`text-chord ${iconOnWideScreens}`} />}
        label="Pôr cifra ou nota musical onde está o cursor (Ctrl+K)"
        onClick={() => openMark(view, "chord")}
      >
        Cifra
      </Button>
      <Button
        icon={
          <StickyNote
            size={18}
            className={`text-note-icon ${iconOnWideScreens}`}
          />
        }
        label="Anotar ao lado da linha do cursor (Ctrl+Enter)"
        onClick={() => openMark(view, "note")}
      >
        Anotação
      </Button>
      <Button
        icon={<Undo2 size={18} />}
        label="Desfazer (Ctrl+Z)"
        disabled={undoDepth(state) === 0}
        onClick={() => undo(view)}
      />
      <Button
        icon={<Redo2 size={18} />}
        label="Refazer (Ctrl+Y)"
        disabled={redoDepth(state) === 0}
        onClick={() => redo(view)}
      />
      <span className="hidden sm:flex">
        <ZoomButtons {...zoom} />
      </span>
      <Button
        look="primary"
        className="ml-auto"
        icon={<Mic size={18} className={iconOnWideScreens} />}
        disabled={!state.doc.toString().trim()}
        onClick={() => setSinging(view, true)}
      >
        Cantar
      </Button>
    </>
  );
}

function SingingTools({ view, state, zoomIn, zoomOut }: Editor & Zoom) {
  const [round, setRound] = useState(0);

  // Espaço tem que avançar a letra, não apertar de novo o botão "Cantar".
  useEffect(() => (document.activeElement as HTMLElement | null)?.blur(), []);

  useEffect(() => {
    const actions: Record<string, (() => void) | null> = {
      " ": () => nextLine(view),
      ArrowDown: () => nextLine(view),
      Backspace: () => previousLine(view),
      ArrowUp: () => previousLine(view),
      "+": zoomIn,
      "=": zoomIn,
      "-": zoomOut,
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === " " && event.target instanceof HTMLButtonElement) return;
      if (!(event.key in actions)) return;
      event.preventDefault();
      actions[event.key]?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [view, zoomIn, zoomOut]);

  const bigOnPhones = "!h-14 !w-14 shadow-lg sm:!h-11 sm:!w-11 sm:shadow-none";

  return (
    <>
      <span className="px-2">
        <Stopwatch key={round} />
      </span>
      <Button
        icon={<RotateCcw size={18} />}
        label="Voltar ao começo e zerar o tempo"
        onClick={() => {
          restart(view);
          setRound(round + 1);
        }}
      />
      <ZoomButtons zoomIn={zoomIn} zoomOut={zoomOut} />

      {/* No celular ficam embaixo, perto do dedo. */}
      <div className="fixed bottom-4 right-4 z-30 flex gap-2 sm:static sm:ml-auto">
        <Button
          look="primary"
          className={bigOnPhones}
          icon={<ChevronUp size={24} />}
          label="Linha anterior (Backspace ou ↑)"
          disabled={state.field(currentLineField) === 0}
          onClick={() => previousLine(view)}
        />
        <Button
          look="primary"
          className={bigOnPhones}
          icon={<ChevronDown size={24} />}
          label="Próxima linha (Espaço ou ↓)"
          disabled={!hasNextLine(state)}
          onClick={() => nextLine(view)}
        />
      </div>
      <Button
        className="ml-auto sm:ml-0"
        icon={<Pencil size={18} className={iconOnWideScreens} />}
        onClick={() => setSinging(view, false)}
      >
        Editar
      </Button>
    </>
  );
}
