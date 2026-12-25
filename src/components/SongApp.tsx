"use client";

import { redo, redoDepth, undo, undoDepth } from "@codemirror/commands";
import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import {
  ChevronDown,
  ChevronUp,
  FilePlus2,
  Import,
  ListMusic,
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
import { useEffect, useMemo, useRef, useState } from "react";
import { createEditor } from "@/editor/createEditor";
import {
  editingField,
  marksField,
  openMark,
  saveDraft,
} from "@/editor/marks";
import {
  currentLineField,
  hasNextLine,
  isSinging,
  nextLine,
  previousLine,
  restart,
  setSinging,
} from "@/editor/singing";
import { setTitle, songInfoField } from "@/editor/songInfo";
import { isBlank, newSong, toUppercaseLyric, type Song } from "@/lib/song";
import { clearSongs, loadCurrentSong, saveSong } from "@/lib/songStore";
import { Button } from "./Button";
import { CopyButton } from "./CopyButton";
import { ImportDialog } from "./ImportDialog";
import { MarkPopover } from "./MarkPopover";
import { SongsDialog } from "./SongsDialog";
import { Stopwatch } from "./Stopwatch";
import { useTextLayout } from "./useTextLayout";

type Editor = { view: EditorView; state: EditorState };
type Zoom = Pick<ReturnType<typeof useTextLayout>, "zoomIn" | "zoomOut">;

const readSong = (state: EditorState): Song => ({
  ...state.field(songInfoField),
  ...state.field(marksField),
  text: state.doc.toString(),
});

/** O editor é a fonte da verdade; o React só redesenha a cada mudança dele. */
function useSongEditor() {
  const hostRef = useRef<HTMLDivElement>(null);
  const openRef = useRef<((song: Song) => void) | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [isSaved, setIsSaved] = useState(true);

  useEffect(() => {
    if (!hostRef.current) return;
    const { view, openSong } = createEditor(
      hostRef.current,
      loadCurrentSong(),
      (view) => setEditor({ view, state: view.state }),
    );
    openRef.current = openSong;
    return () => view.destroy();
  }, []);

  const info = editor?.state.field(songInfoField);
  const doc = editor?.state.doc;
  const marks = editor?.state.field(marksField);
  const song = useMemo(
    () =>
      info && doc && marks ? { ...info, ...marks, text: doc.toString() } : null,
    [info, doc, marks],
  );
  useEffect(() => {
    if (song) setIsSaved(saveSong(song));
  }, [song]);

  /** Guarda a música atual, com o que estiver no balão, e abre outra. */
  const openSong = (next: Song) => {
    if (!editor) return;
    saveDraft(editor.view);
    const current = readSong(editor.view.state);
    // Sem conseguir guardar, ela fica na tela: trocar seria perder a letra.
    if (!saveSong(current) && !isBlank(current)) return;
    openRef.current?.(next);
  };

  const clearAll = () => {
    clearSongs();
    openRef.current?.(newSong());
  };

  return { hostRef, editor, song, isSaved, openSong, clearAll };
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
  const { hostRef, editor, song, isSaved, openSong, clearAll } =
    useSongEditor();
  const { layout, className, style, ...zoom } = useTextLayout(hostRef, editor);
  const { isDark, toggle: toggleTheme } = useTheme();
  const [dialog, setDialog] = useState<"import" | "songs" | null>(null);
  const closeDialog = () => setDialog(null);

  const singing = editor !== null && isSinging(editor.state);
  const editing = editor?.state.field(editingField);

  return (
    <div
      data-theme={isDark ? "dark" : "light"}
      className={`min-h-screen bg-[#2A1B4A] bg-bg-ck bg-cover bg-fixed pb-24 ${
        // Cantando, a folha usa a tela toda para a letra poder crescer.
        singing ? "" : "px-2 sm:px-4"
      }`}
    >
      <div className={singing ? "" : "mx-auto max-w-[60rem]"}>
        <header
          className={`flex flex-wrap items-center gap-x-4 py-3 text-white ${singing ? "px-3" : ""}`}
        >
          <h1 className="mr-auto text-lg font-semibold sm:text-2xl">
            Uppercase cante karaokê
          </h1>
          {!singing && (
            <div className="order-last flex w-full sm:order-none sm:w-auto">
              <Button
                look="onBackground"
                icon={<ListMusic size={18} className={iconOnWideScreens} />}
                onClick={() => setDialog("songs")}
              >
                Músicas
              </Button>
              <Button
                look="onBackground"
                icon={<FilePlus2 size={18} className={iconOnWideScreens} />}
                label="Começar outra música (a atual fica em Músicas)"
                disabled={!song || isBlank(song)}
                onClick={() => {
                  openSong(newSong());
                  editor?.view.focus();
                }}
              >
                Nova
              </Button>
              <Button
                look="onBackground"
                icon={<Import size={18} className={iconOnWideScreens} />}
                onClick={() => setDialog("import")}
              >
                Importar
              </Button>
              <CopyButton
                look="onBackground"
                iconClassName={iconOnWideScreens}
                disabled={!song?.text.trim()}
                getText={() => toUppercaseLyric(song?.text ?? "")}
              >
                Copiar letra
              </CopyButton>
            </div>
          )}
          <Button
            look="onBackground"
            icon={isDark ? <Sun size={20} /> : <Moon size={20} />}
            label={isDark ? "Usar tema claro" : "Usar tema escuro"}
            onClick={toggleTheme}
          />
        </header>

        {!isSaved && (
          <p role="alert" className="mb-3 rounded-md bg-red-700 p-3 text-white">
            O navegador não deixou guardar esta música, então ela só existe
            aqui na tela. Copie a letra antes de fechar a página.
          </p>
        )}

        <main
          className={`bg-sheet text-ink shadow-lg ${singing ? "" : "rounded-md"}`}
        >
          <div className="sticky top-0 z-30 flex min-h-16 items-center gap-1 rounded-t-md border-b border-line bg-sheet p-2">
            {editor &&
              (singing ? (
                <SingingTools {...editor} {...zoom} />
              ) : (
                <EditingTools {...editor} {...zoom} />
              ))}
          </div>

          <div
            className={`relative pb-8 pt-4 ${singing ? "px-3" : "px-4 sm:px-10"}`}
          >
            {editor && (
              <SongTitle
                {...editor}
                singing={singing}
                indent={layout.notesColumn}
              />
            )}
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

      {dialog === "import" && song && (
        <ImportDialog
          onClose={closeDialog}
          onImport={(content) =>
            openSong({ ...(song.text.trim() ? newSong() : song), ...content })
          }
        />
      )}
      {dialog === "songs" && song && (
        <SongsDialog
          currentId={song.id}
          onClose={closeDialog}
          onOpen={openSong}
          onClear={clearAll}
        />
      )}
    </div>
  );
}

function SongTitle({
  view,
  state,
  singing,
  indent,
}: Editor & { singing: boolean; indent: number }) {
  const { title } = state.field(songInfoField);
  const look = "mb-2 block text-xl font-semibold";
  const style = { marginLeft: indent, width: `calc(100% - ${indent}px)` };

  if (singing) {
    return title.trim() ? (
      <h2 style={style} className={look}>
        {title}
      </h2>
    ) : null;
  }
  return (
    <input
      value={title}
      onChange={(event) => setTitle(view, event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        view.focus();
      }}
      aria-label="Título da música"
      placeholder="Título da música"
      autoComplete="off"
      spellCheck={false}
      style={style}
      className={`${look} h-11 bg-transparent outline-none placeholder:font-normal placeholder:text-muted focus:shadow-[0_1px_0_var(--accent)]`}
    />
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
            : "A letra já está no maior tamanho que cabe na tela"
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
